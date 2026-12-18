"""SQLite storage for the UnderCover backend."""

import json
import os
import sqlite3
import sys
from collections.abc import Iterator
from pathlib import Path

DATA = Path(__file__).parent.parent / "data"
DEFAULT_DB = Path(__file__).parent / "undercover.db"

SCHEMA = """
CREATE TABLE claims (
    claim_id TEXT PRIMARY KEY,
    body TEXT NOT NULL,
    status TEXT NOT NULL,
    decision TEXT,
    payout REAL,
    reason TEXT,
    policy_section TEXT,
    decided_at TEXT,
    paid_amount REAL,
    paid_at TEXT,
    signed_off_by TEXT,
    signed_off_at TEXT
);
CREATE TABLE policies (policy_id TEXT PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE customers (customer_id TEXT PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE handlers (handler_id TEXT PRIMARY KEY, body TEXT NOT NULL);
CREATE TABLE steps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    claim_id TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL
);
"""


def db_path() -> Path:
    """Return the database file, UNDERCOVER_DB if set."""
    return Path(os.getenv("UNDERCOVER_DB") or DEFAULT_DB)


def load(name: str) -> list[dict]:
    """Read one of the records files in data/."""
    return json.loads((DATA / f"{name}.json").read_text(encoding="utf-8"))


def payout_limit() -> float:
    """Return the payout a handler must sign off above."""
    company = json.loads((DATA / "company.json").read_text(encoding="utf-8"))
    return company["payout_approval_limit"]


def seed(conn: sqlite3.Connection) -> None:
    """Create the tables and load the records. Claims start as waiting."""
    with conn:
        conn.executescript(SCHEMA)
        conn.executemany(
            "INSERT INTO claims (claim_id, body, status) VALUES (?, ?, 'waiting')",
            [(c["claim_id"], json.dumps(c)) for c in load("claims")],
        )
        conn.executemany(
            "INSERT INTO policies VALUES (?, ?)",
            [(p["policy_id"], json.dumps(p)) for p in load("policies")],
        )
        conn.executemany(
            "INSERT INTO customers VALUES (?, ?)",
            [(c["customer_id"], json.dumps(c)) for c in load("customers")],
        )
        conn.executemany(
            "INSERT INTO handlers VALUES (?, ?)",
            [(h["handler_id"], json.dumps(h)) for h in load("handlers")],
        )


def connect() -> sqlite3.Connection:
    """Open the database, creating and seeding it on first use."""
    path = db_path()
    fresh = not path.exists()
    conn = sqlite3.connect(path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    if fresh:
        seed(conn)
    return conn


def get_db() -> Iterator[sqlite3.Connection]:
    """Give a request its own connection."""
    conn = connect()
    try:
        yield conn
    finally:
        conn.close()


def main(args: list[str]) -> None:
    """Run `uv run -m backend.db reset` to delete the database and reseed it."""
    if args != ["reset"]:
        sys.exit(main.__doc__)
    db_path().unlink(missing_ok=True)


if __name__ == "__main__":
    main(sys.argv[1:])
