# Status

The pilot is built: the backend, the UnderCover Agent, the dashboard and the end-to-end tests, as planned in `docs/PLAN.md`.

One thing is not done: the agent has not been run against a real model, which spends API credit. Run `uv run -m agent CLM-1001` with the backend running to try it.

## What is built

- `backend/`: FastAPI and SQLite. The database is `backend/undercover.db` (override with `UNDERCOVER_DB`), seeded from `data/` on first use. Claims start `waiting`, then `in_progress`, `waiting_for_sign_off` (an approval over the $1,000 limit in `data/company.json`) or `decided`. `pay_claim` refuses a payout over the limit until a handler signs off, and the sign-off releases the payment.
- `agent/`: the UnderCover Agent. Its instructions are `data/instructions.md`, served by the backend and used as its system prompt. Six tools call the backend, and a callback posts each tool call (and each refusal) to the claim's step log.
- `dashboard/`: a compact layout, at most 1400px wide and centered, in light mode only (the brand's dark mode is not used, whatever the system setting). The queue (refreshes every 3 seconds) has four tiles with the count of claims in each state (Waiting Cerulean, In progress Marigold, Waiting for sign-off Coral, Decided Sea Green), and a table with claim, customer, type, summary, claimed, submitted, state, decision and payout. The table is paged in the browser: 10 rows a page by default, with a rows-per-page choice of 5, 10, 25 or 50. The tiles count every claim. The claim page (`#/claims/CLM-1001`, every 2 seconds) has a title, three tiles (claimed, decision, payout), the story, items and documents on the left, and the decision's reason, the agent's steps as a timeline, the policy and earlier claims on the right, with the sign-off form for payouts over $1,000. The Instructions page is read only. `list_claims` carries the customer's name for the queue; the agent's tools never see it.
- `e2e/`: Playwright tests on their own backend (port 8001, `e2e/e2e.db`) and dashboard (port 5174). No test calls a model.

## API

Every operation has an `operation_id`, a one-line docstring and no optional inputs.

| operation_id | Route |
|---|---|
| `health` | `GET /api/health` |
| `list_claims` | `GET /api/claims` |
| `get_claim` | `GET /api/claims/{claim_id}` |
| `get_policy` | `GET /api/policies/{policy_id}` |
| `get_claim_history` | `GET /api/customers/{customer_id}/claims` |
| `get_policy_wording` | `GET /api/policy-wording` |
| `get_instructions` | `GET /api/instructions` |
| `list_handlers` | `GET /api/handlers` |
| `list_steps` | `GET /api/claims/{claim_id}/steps` |
| `start_claim` | `POST /api/claims/{claim_id}/start` |
| `add_step` | `POST /api/claims/{claim_id}/steps` |
| `decide_claim` | `POST /api/claims/{claim_id}/decision` |
| `pay_claim` | `POST /api/claims/{claim_id}/payment` |
| `sign_off_claim` | `POST /api/claims/{claim_id}/sign-off` |

## Commands

- `uv sync` and `npm install`: install everything
- `npm run dev`: backend (port 8000) and dashboard (port 5173)
- `uv run -m agent`: work every waiting claim in queue order (needs the backend running and `OPENROUTER_API_KEY` in `.env`)
- `uv run -m agent CLM-1001`: work one claim
- `uv run -m backend.db reset`: delete the database; it reseeds on next use. Use it to put every claim back to waiting, or to free one left in progress by a crashed run.
- `npm run check`: every check
- `npm run e2e`: the end-to-end tests alone (always through npm, which deletes their database first)

## Known gaps

- A run that crashes leaves its claim `in_progress`; reset the database to clear it.
- The agent works out payouts itself, with no calculator tool.
- No scoring of the agent against `data/evals/` yet.
