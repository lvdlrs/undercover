"""Work claims from the command line: `uv run -m agent [CLAIM_ID]`."""

import sys
from uuid import uuid4

from langchain_core.language_models import BaseChatModel

from agent import main as core


def main(argv: list[str], llm: BaseChatModel | None = None) -> None:
    """Work the claim named in argv, or every waiting claim in queue order."""
    claim_ids = argv
    if not claim_ids:
        with core.backend() as client:
            queue = client.get("/api/claims").json()
        claim_ids = [c["claim_id"] for c in queue if c["status"] == "waiting"]
    for claim_id in claim_ids:
        print(claim_id, core.run(claim_id, f"{claim_id}-{uuid4().hex}", llm))


if __name__ == "__main__":
    main(sys.argv[1:])
