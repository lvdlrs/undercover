# Status

The pilot is being built phase by phase from `docs/PLAN.md`.

## Built

- `backend/`: FastAPI and SQLite. The read API: `list_claims`, `get_claim`, `get_policy`, `get_claim_history`, `get_policy_wording`, `get_instructions`, `list_handlers`, `list_steps` and `health`, and the workflow: `start_claim`, `add_step`, `decide_claim`, `pay_claim` and `sign_off_claim`. A payout over the limit in `data/company.json` ($1,000) waits for a sign-off, and `pay_claim` refuses it until then. The database is `backend/undercover.db` (override with `UNDERCOVER_DB`), seeded from `data/` on first use.
- `agent/`: the UnderCover Agent. Its instructions are `data/instructions.md`, served by the backend and used as its system prompt. Six tools call the backend (`get_claim`, `get_policy`, `get_claim_history`, `get_policy_wording`, `decide_claim`, `pay_claim`), and a callback posts each call to the claim's step log. Not yet run against a real model.
- `dashboard/`: React, Vite and TypeScript in the brand. The queue (refreshes every 3 seconds), the read-only Instructions page and the claim page (`#/claims/CLM-1001`): the claim in full, the decision, the agent's steps (every 2 seconds), the policy, earlier claims, and a sign-off form for payouts over $1,000. Hash routes.
- `e2e/`: one test of that page.

## Commands

- `uv run -m agent`: work every waiting claim in queue order (needs the backend running and `OPENROUTER_API_KEY` in `.env`)
- `uv run -m agent CLM-1001`: work one claim
- `npm run dev`: backend and dashboard
- `npm run check`: every check
- `uv run -m backend.db reset`: delete the database; it reseeds on next use
