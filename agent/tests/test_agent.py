import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

from agent import __main__ as cli
from agent import main
from backend.main import app

CLIENT = TestClient(app)


class StubModel(GenericFakeChatModel):
    """A chat model that gives scripted replies in place of a real model."""

    seen: list = []

    def bind_tools(self, tools, **kwargs):
        return self

    def _generate(self, messages, *args, **kwargs):
        self.seen.append(messages)
        return super()._generate(messages, *args, **kwargs)


@pytest.fixture(autouse=True)
def wire_backend(monkeypatch):
    monkeypatch.setattr(main, "backend", lambda: TestClient(app))


def call(name, **args):
    return AIMessage(
        content="", tool_calls=[{"name": name, "args": args, "id": f"{name}-id"}]
    )


def script(*decision_and_pay, claim="CLM-1001", policy="POL-2001", customer="CUS-3001"):
    return StubModel(
        messages=iter(
            [
                call("get_claim", claim_id=claim),
                call("get_policy", policy_id=policy),
                call("get_claim_history", customer_id=customer),
                call("get_policy_wording"),
                *decision_and_pay,
                AIMessage(content="Done."),
            ]
        )
    )


def decide(decision, payout, claim="CLM-1001"):
    return call(
        "decide_claim",
        claim_id=claim,
        decision=decision,
        payout=payout,
        reason="Because.",
        policy_section="3. Trip Delay",
    )


def claim(claim_id="CLM-1001"):
    return CLIENT.get(f"/api/claims/{claim_id}").json()


def steps(claim_id="CLM-1001"):
    return [s["text"] for s in CLIENT.get(f"/api/claims/{claim_id}/steps").json()]


def test_run_decides_pays_and_logs_each_call():
    stub = script(
        decide("approve", 420.0), call("pay_claim", claim_id="CLM-1001", amount=420.0)
    )
    assert main.run("CLM-1001", "thread-1", stub) == "Done."
    done = claim()
    assert done["status"] == "decided"
    assert done["decision"]["payout"] == 420.0
    assert done["payment"]["amount"] == 420.0
    assert steps() == [
        "Reading claim CLM-1001",
        "Reading policy POL-2001",
        "Reading the earlier claims of customer CUS-3001",
        "Reading the policy wording",
        "Deciding: approve, payout $420.00",
        "Paying $420.00",
    ]


def test_the_system_prompt_is_the_backends_instructions():
    stub = script(decide("refer", 0.0))
    main.run("CLM-1001", "thread-1", stub)
    system = stub.seen[0][0]
    assert system.type == "system"
    assert system.content == CLIENT.get("/api/instructions").text


def test_the_agent_cannot_pay_over_the_limit():
    stub = script(
        decide("approve", 1250.0), call("pay_claim", claim_id="CLM-1001", amount=1250.0)
    )
    main.run("CLM-1001", "thread-1", stub)
    blocked = claim()
    assert blocked["status"] == "waiting_for_sign_off"
    assert blocked["payment"] is None
    assert steps()[-2:] == [
        "Paying $1,250.00",
        'Refused (409): {"detail":"CLM-1001 needs a handler\'s sign-off first"}',
    ]


def test_running_a_claim_that_is_not_waiting_fails():
    main.run("CLM-1001", "thread-1", script(decide("refer", 0.0)))
    with pytest.raises(Exception, match="409"):
        main.run("CLM-1001", "thread-2", script())


def test_tools_only_call_the_backend():
    source = Path(main.__file__).read_text()
    assert not re.search(r"open\(|Path\(|read_text|evals|data/", source)
    assert "evals" not in CLIENT.get("/api/instructions").text


def test_model_name(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.delenv("MODEL_NAME", raising=False)
    assert main.model().model_name == "openai/gpt-6-luna"
    monkeypatch.setenv("MODEL_NAME", "openrouter/free")
    assert main.model().model_name == "openrouter/free"


def test_cli_works_one_claim(capsys):
    stub = script(decide("refer", 0.0))
    cli.main(["CLM-1001"], stub)
    assert capsys.readouterr().out.startswith("CLM-1001 Done.")
    assert claim()["status"] == "decided"


def test_cli_works_waiting_claims_in_order_and_skips_others(monkeypatch):
    CLIENT.post("/api/claims/CLM-1002/start")
    worked = []
    monkeypatch.setattr(main, "run", lambda claim_id, *_: worked.append(claim_id) or "")
    cli.main([])
    assert len(worked) == 24
    assert worked == sorted(worked)
    assert "CLM-1002" not in worked
