import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import db
from backend.main import app

client = TestClient(app)


def test_queue_is_25_waiting_claims_in_order():
    claims = client.get("/api/claims").json()
    ids = [c["claim_id"] for c in claims]
    assert len(claims) == 25
    assert ids == sorted(ids)
    assert {c["status"] for c in claims} == {"waiting"}
    assert claims[0]["customer_name"] == "Maya Patel"
    assert claims[0]["decision"] is None
    assert claims[0]["payout"] is None


def test_claim_in_full():
    claim = client.get("/api/claims/CLM-1001").json()
    assert claim["status"] == "waiting"
    assert len(claim["items"]) == 3
    assert claim["documents"]
    assert claim["story"].startswith("My flight home from Rome")
    assert claim["decision"] is None
    assert claim["payment"] is None
    assert claim["sign_off"] is None


def test_unknown_ids_are_404():
    for path in (
        "/api/claims/CLM-0",
        "/api/claims/CLM-0/steps",
        "/api/policies/POL-0",
        "/api/customers/CUS-0/claims",
    ):
        assert client.get(path).status_code == 404


def test_every_seeded_record_loads():
    for claim in client.get("/api/claims").json():
        full = client.get(f"/api/claims/{claim['claim_id']}").json()
        assert client.get(f"/api/policies/{full['policy_id']}").status_code == 200
        history = client.get(f"/api/customers/{full['customer_id']}/claims")
        assert history.status_code == 200


def test_policy():
    policy = client.get("/api/policies/POL-2001").json()
    assert policy["plan"] == "premium"
    assert policy["travelers"] == ["Maya Patel"]


def test_history_has_only_earlier_claims():
    response = client.get("/api/customers/CUS-3001/claims")
    history = response.json()
    assert [c["claim_id"] for c in history] == ["CLM-0412"]
    for private in ("Maya", "Wayne Street", "555", "1988", "email"):
        assert private not in response.text


def test_wording_instructions_and_handlers():
    wording = client.get("/api/policy-wording")
    assert wording.text.startswith("# UnderCover Travel Insurance: Policy Wording")
    assert client.get("/api/instructions").text.strip()
    handlers = client.get("/api/handlers").json()
    assert [h["handler_id"] for h in handlers] == ["HND-01", "HND-02", "HND-03"]


def test_manual_and_answer_key_are_never_loaded():
    sources = Path(db.__file__).parent.glob("*.py")
    code = "".join(p.read_text() for p in sources)
    assert not re.search(r"evals|security|claims_manual", code)


def test_database_is_seeded_once_and_reset_reseeds():
    path = db.db_path()
    assert not path.exists()
    client.get("/api/claims")
    assert path.exists()
    db.main(["reset"])
    assert not path.exists()
    client.get("/api/claims")
    assert path.exists()


def test_reset_needs_its_argument():
    with pytest.raises(SystemExit):
        db.main([])


def test_every_operation_is_documented_and_has_no_optional_inputs():
    spec = client.get("/openapi.json").json()
    schemas = spec["components"]["schemas"]
    for path, methods in spec["paths"].items():
        for method in methods.values():
            assert method["operationId"], path
            assert method["description"].count("\n") == 0, path
            assert all(p["required"] for p in method.get("parameters", [])), path
            body = method.get("requestBody")
            if body:
                ref = body["content"]["application/json"]["schema"]["$ref"]
                schema = schemas[ref.split("/")[-1]]
                assert set(schema["required"]) == set(schema["properties"]), path
