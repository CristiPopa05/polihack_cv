import pytest


@pytest.fixture(autouse=True)
def single_test_model(monkeypatch):
    """Fake clients implement the default (forced tool) path only."""
    monkeypatch.setenv("ANTHROPIC_CV_MODEL", "claude-haiku-5-5")
