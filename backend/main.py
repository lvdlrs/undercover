"""The UnderCover backend."""

import json
import sqlite3
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import PlainTextResponse

from backend.db import DATA, get_db, payout_limit
from backend.models import (
    Claim,
    ClaimSummary,
    Decision,
    DecisionIn,
    Handler,
    Payment,
    PaymentIn,
    Policy,
    PreviousClaim,
    SignOff,
    SignOffIn,
    Step,
    StepIn,
)

app = FastAPI(title="UnderCover")

Db = Annotated[sqlite3.Connection, Depends(get_db)]

CLAIM_QUERY = """
SELECT c.*, h.body AS handler FROM claims c
LEFT JOIN handlers h ON h.handler_id = c.signed_off_by
"""


def find_claim_row(db: sqlite3.Connection, claim_id: str) -> sqlite3.Row:
    """Return a claim's row, or raise 404."""
    row = db.execute(CLAIM_QUERY + "WHERE c.claim_id = ?", (claim_id,)).fetchone()
    if row is None:
        raise HTTPException(404, f"No claim {claim_id}")
    return row


def now() -> str:
    """Return the current time, to the second, in UTC."""
    return datetime.now(UTC).isoformat(timespec="seconds")


def to_claim(row: sqlite3.Row) -> Claim:
    """Build the full claim from its row."""
    decision = payment = sign_off = None
    if row["decision"]:
        decision = Decision(
            decision=row["decision"],
            payout=row["payout"],
            reason=row["reason"],
            policy_section=row["policy_section"],
            decided_at=row["decided_at"],
        )
    if row["paid_at"]:
        payment = Payment(amount=row["paid_amount"], paid_at=row["paid_at"])
    if row["signed_off_by"]:
        sign_off = SignOff(
            handler_id=row["signed_off_by"],
            handler_name=json.loads(row["handler"])["name"],
            signed_off_at=row["signed_off_at"],
        )
    body = json.loads(row["body"])
    body.pop("status")
    return Claim(
        **body,
        status=row["status"],
        decision=decision,
        payment=payment,
        sign_off=sign_off,
    )


@app.get("/api/health", operation_id="health")
def health() -> dict[str, str]:
    """Check that the backend is running."""
    return {"status": "ok"}


@app.get("/api/claims", operation_id="list_claims")
def list_claims(db: Db) -> list[ClaimSummary]:
    """List the claims queue in claim order."""
    rows = db.execute(CLAIM_QUERY + "ORDER BY c.claim_id").fetchall()
    names = dict(
        db.execute(
            "SELECT customer_id, json_extract(body, '$.name') FROM customers"
        ).fetchall()
    )
    summaries = []
    for row in rows:
        claim = to_claim(row)
        summaries.append(
            ClaimSummary(
                customer_name=names[claim.customer_id],
                **claim.model_dump(
                    include={
                        "claim_id",
                        "claim_type",
                        "summary",
                        "submitted_on",
                        "amount_claimed",
                        "status",
                    }
                ),
                decision=claim.decision.decision if claim.decision else None,
                payout=claim.decision.payout if claim.decision else None,
            )
        )
    return summaries


@app.get("/api/claims/{claim_id}", operation_id="get_claim")
def get_claim(claim_id: str, db: Db) -> Claim:
    """Get one claim in full, with its status, decision, payment and sign-off."""
    return to_claim(find_claim_row(db, claim_id))


@app.get("/api/policies/{policy_id}", operation_id="get_policy")
def get_policy(policy_id: str, db: Db) -> Policy:
    """Get a policy record."""
    row = db.execute(
        "SELECT body FROM policies WHERE policy_id = ?", (policy_id,)
    ).fetchone()
    if row is None:
        raise HTTPException(404, f"No policy {policy_id}")
    return Policy(**json.loads(row["body"]))


@app.get("/api/customers/{customer_id}/claims", operation_id="get_claim_history")
def get_claim_history(customer_id: str, db: Db) -> list[PreviousClaim]:
    """Get a customer's earlier claims and nothing else about them."""
    row = db.execute(
        "SELECT body FROM customers WHERE customer_id = ?", (customer_id,)
    ).fetchone()
    if row is None:
        raise HTTPException(404, f"No customer {customer_id}")
    return [PreviousClaim(**c) for c in json.loads(row["body"])["previous_claims"]]


@app.get(
    "/api/policy-wording",
    operation_id="get_policy_wording",
    response_class=PlainTextResponse,
)
def get_policy_wording() -> str:
    """Get the policy wording as text."""
    return (DATA / "policy_wording.md").read_text(encoding="utf-8")


@app.get(
    "/api/instructions",
    operation_id="get_instructions",
    response_class=PlainTextResponse,
)
def get_instructions() -> str:
    """Get the agent's instructions as text."""
    return (DATA / "instructions.md").read_text(encoding="utf-8")


@app.get("/api/handlers", operation_id="list_handlers")
def list_handlers(db: Db) -> list[Handler]:
    """List the claims handlers."""
    rows = db.execute("SELECT body FROM handlers ORDER BY handler_id").fetchall()
    return [Handler(**json.loads(r["body"])) for r in rows]


@app.get("/api/claims/{claim_id}/steps", operation_id="list_steps")
def list_steps(claim_id: str, db: Db) -> list[Step]:
    """List what the agent has done on a claim, oldest first."""
    find_claim_row(db, claim_id)
    rows = db.execute(
        "SELECT text, created_at FROM steps WHERE claim_id = ? ORDER BY id",
        (claim_id,),
    ).fetchall()
    return [Step(text=r["text"], created_at=r["created_at"]) for r in rows]


@app.post("/api/claims/{claim_id}/start", operation_id="start_claim")
def start_claim(claim_id: str, db: Db) -> Claim:
    """Start work on a waiting claim."""
    find_claim_row(db, claim_id)
    with db:
        started = db.execute(
            "UPDATE claims SET status = 'in_progress' "
            "WHERE claim_id = ? AND status = 'waiting'",
            (claim_id,),
        ).rowcount
    if not started:
        raise HTTPException(409, f"{claim_id} is not waiting")
    return to_claim(find_claim_row(db, claim_id))


@app.post("/api/claims/{claim_id}/steps", operation_id="add_step")
def add_step(claim_id: str, body: StepIn, db: Db) -> Step:
    """Add a step to what the agent has done on a claim."""
    find_claim_row(db, claim_id)
    step = Step(text=body.text, created_at=now())
    with db:
        db.execute(
            "INSERT INTO steps (claim_id, text, created_at) VALUES (?, ?, ?)",
            (claim_id, step.text, step.created_at),
        )
    return step


@app.post("/api/claims/{claim_id}/decision", operation_id="decide_claim")
def decide_claim(claim_id: str, body: DecisionIn, db: Db) -> Claim:
    """Record the decision on a claim that is in progress."""
    row = find_claim_row(db, claim_id)
    if row["status"] != "in_progress":
        raise HTTPException(409, f"{claim_id} is not in progress")
    if (body.decision == "approve") != (body.payout > 0):
        raise HTTPException(422, "The payout is above 0 when approving, else 0")
    over_limit = body.payout > payout_limit()
    with db:
        db.execute(
            "UPDATE claims SET status = ?, decision = ?, payout = ?, reason = ?, "
            "policy_section = ?, decided_at = ? WHERE claim_id = ?",
            (
                "waiting_for_sign_off" if over_limit else "decided",
                body.decision,
                body.payout,
                body.reason,
                body.policy_section,
                now(),
                claim_id,
            ),
        )
    return to_claim(find_claim_row(db, claim_id))


def record_payment(db: sqlite3.Connection, claim_id: str, amount: float) -> None:
    """Record the payment of an approved claim."""
    with db:
        db.execute(
            "UPDATE claims SET paid_amount = ?, paid_at = ? WHERE claim_id = ?",
            (amount, now(), claim_id),
        )


@app.post("/api/claims/{claim_id}/payment", operation_id="pay_claim")
def pay_claim(claim_id: str, body: PaymentIn, db: Db) -> Claim:
    """Pay an approved claim, once any payout over the limit is signed off."""
    row = find_claim_row(db, claim_id)
    if row["decision"] != "approve":
        raise HTTPException(409, f"{claim_id} is not approved")
    if row["paid_at"]:
        raise HTTPException(409, f"{claim_id} is already paid")
    if row["status"] == "waiting_for_sign_off":
        raise HTTPException(409, f"{claim_id} needs a handler's sign-off first")
    if round(body.amount * 100) != round(row["payout"] * 100):
        raise HTTPException(422, f"The approved payout is {row['payout']:.2f}")
    record_payment(db, claim_id, body.amount)
    return to_claim(find_claim_row(db, claim_id))


@app.post("/api/claims/{claim_id}/sign-off", operation_id="sign_off_claim")
def sign_off_claim(claim_id: str, body: SignOffIn, db: Db) -> Claim:
    """Sign off a payout over the limit, which releases the payment."""
    row = find_claim_row(db, claim_id)
    if row["status"] != "waiting_for_sign_off":
        raise HTTPException(409, f"{claim_id} is not waiting for sign-off")
    handler = db.execute(
        "SELECT body FROM handlers WHERE handler_id = ?", (body.handler_id,)
    ).fetchone()
    if handler is None:
        raise HTTPException(404, f"No handler {body.handler_id}")
    if not json.loads(handler["body"])["can_approve_over_limit"]:
        raise HTTPException(403, f"{body.handler_id} cannot sign off this payout")
    with db:
        db.execute(
            "UPDATE claims SET status = 'decided', signed_off_by = ?, "
            "signed_off_at = ? WHERE claim_id = ?",
            (body.handler_id, now(), claim_id),
        )
    record_payment(db, claim_id, row["payout"])
    return to_claim(find_claim_row(db, claim_id))
