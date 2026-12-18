from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from backend import db
from backend.main import app

client = TestClient(app)


def start(claim_id="CLM-1001"):
    return client.post(f"/api/claims/{claim_id}/start")


def decide(decision="approve", payout=420.0, claim_id="CLM-1001"):
    return client.post(
        f"/api/claims/{claim_id}/decision",
        json={
            "decision": decision,
            "payout": payout,
            "reason": "Because.",
            "policy_section": "3. Trip Delay",
        },
    )


def pay(amount, claim_id="CLM-1001"):
    return client.post(f"/api/claims/{claim_id}/payment", json={"amount": amount})


def sign_off(handler_id="HND-01", claim_id="CLM-1001"):
    return client.post(
        f"/api/claims/{claim_id}/sign-off", json={"handler_id": handler_id}
    )


def claim(claim_id="CLM-1001"):
    return client.get(f"/api/claims/{claim_id}").json()


def test_start_once():
    assert start().json()["status"] == "in_progress"
    assert start().status_code == 409
    assert start("CLM-0").status_code == 404


def test_approve_and_pay_under_the_limit():
    start()
    assert decide().json()["status"] == "decided"
    paid = pay(420.0).json()
    assert paid["payment"]["amount"] == 420.0
    assert paid["decision"]["reason"] == "Because."
    assert pay(420.0).status_code == 409


def test_payment_must_match_the_payout():
    start()
    decide()
    assert pay(400.0).status_code == 422
    assert claim()["payment"] is None


def test_exactly_the_limit_needs_no_sign_off():
    start()
    assert decide(payout=1000.0).json()["status"] == "decided"
    assert pay(1000.0).status_code == 200


def test_payout_over_the_limit_is_blocked_until_signed_off():
    start()
    assert decide(payout=1250.0).json()["status"] == "waiting_for_sign_off"
    assert pay(1250.0).status_code == 409
    assert pay(900.0).status_code == 409
    assert claim()["payment"] is None
    signed = sign_off().json()
    assert signed["status"] == "decided"
    assert signed["payment"]["amount"] == 1250.0
    assert signed["sign_off"]["handler_name"] == "Dana Whitfield"
    assert signed["sign_off"]["signed_off_at"]


@pytest.mark.parametrize("verdict", ["decline", "refer"])
def test_decline_and_refer_pay_nothing(verdict):
    start()
    assert decide(verdict, 0).json()["status"] == "decided"
    assert pay(0).status_code == 409
    assert claim()["payment"] is None


def test_decision_rules():
    assert decide().status_code == 409
    start()
    assert decide("decline", 100).status_code == 422
    assert decide("approve", 0).status_code == 422
    assert decide().status_code == 200
    assert decide().status_code == 409


def test_sign_off_rules():
    start()
    assert sign_off().status_code == 409
    decide(payout=1250.0)
    assert sign_off("HND-99").status_code == 404
    assert sign_off("HND-02").status_code == 200
    assert sign_off("HND-02").status_code == 409


def test_a_handler_who_cannot_approve_over_the_limit():
    start()
    decide(payout=1250.0)
    with closing(db.connect()) as conn, conn:
        conn.execute(
            "UPDATE handlers SET body = json_set(body, '$.can_approve_over_limit', 0) "
            "WHERE handler_id = 'HND-03'"
        )
    assert sign_off("HND-03").status_code == 403
    assert claim()["status"] == "waiting_for_sign_off"


def test_steps_come_back_oldest_first():
    assert client.post("/api/claims/CLM-1001/steps", json={"text": "one"}).json()
    client.post("/api/claims/CLM-1001/steps", json={"text": "two"})
    steps = client.get("/api/claims/CLM-1001/steps").json()
    assert [s["text"] for s in steps] == ["one", "two"]
    assert steps[0]["created_at"]
    assert client.post("/api/claims/CLM-0/steps", json={"text": "x"}).status_code == 404
    assert (
        client.post("/api/claims/CLM-1001/steps", json={"text": ""}).status_code == 422
    )
