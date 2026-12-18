import pytest


@pytest.fixture(autouse=True)
def temp_db(tmp_path, monkeypatch):
    """Give every test its own database, so none touches the real one."""
    monkeypatch.setenv("UNDERCOVER_DB", str(tmp_path / "test.db"))
