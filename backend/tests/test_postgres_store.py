import json
import sys
from types import SimpleNamespace

import pytest

from app.core.config import Settings
from app.schemas import Experience, JobInput, MasterProfile, TailoredCV
from app.storage import JsonStore, PostgresStore, StorageError, create_store


class FakeCursor:
    def __init__(self, conn):
        self.conn = conn

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def executemany(self, query, params_seq):
        for params in params_seq:
            self.conn.execute(query, params)


class FakeConnection:
    def __init__(self):
        self.users = {}
        self.profiles = {}
        self.messages = []
        self.applications = {}

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return FakeCursor(self)

    def execute(self, query, params=()):
        sql = " ".join(query.split())
        if sql.startswith("SELECT 1 FROM public.users"):
            uid = params[0]
            return SimpleNamespace(fetchone=lambda: (1,) if uid in self.users else None)
        if sql.startswith("INSERT INTO public.users"):
            uid, email, full_name = params
            self.users.setdefault(uid, {"email": email, "full_name": full_name})
            return SimpleNamespace(fetchone=lambda: None, fetchall=lambda: [])
        if sql.startswith("SELECT profile FROM public.master_profiles"):
            uid = params[0]
            row = (self.profiles[uid],) if uid in self.profiles else None
            return SimpleNamespace(fetchone=lambda: row)
        if sql.startswith("SELECT role, content FROM public.interview_messages"):
            uid = params[0]
            rows = [(m[1], m[2]) for m in self.messages if m[0] == uid]
            return SimpleNamespace(fetchall=lambda: rows)
        if sql.startswith(
            "SELECT job_id, job_data, tailored_cv, status, cover_message,"
        ):
            uid = params[0]
            rows = [
                (jid, data["job_data"], data["tailored_cv"], data["status"], "", "")
                for (u, jid), data in self.applications.items()
                if u == uid
            ]
            return SimpleNamespace(fetchall=lambda: rows)
        if sql.startswith("SELECT j.id, j.title") and "FROM public.job_matches" in sql:
            return SimpleNamespace(fetchall=lambda: [])
        if sql.startswith("INSERT INTO public.master_profiles"):
            uid, profile_json, _is_complete = params
            self.profiles[uid] = json.loads(profile_json)
            return SimpleNamespace()
        if sql.startswith("DELETE FROM public.interview_messages"):
            uid = params[0]
            self.messages = [m for m in self.messages if m[0] != uid]
            return SimpleNamespace()
        if sql.startswith("INSERT INTO public.interview_messages"):
            uid, role, content = params
            self.messages.append((uid, role, content))
            return SimpleNamespace()
        if sql.startswith("INSERT INTO public.applications"):
            uid, job_id, job_json, cv_json, _score, status = params
            self.applications[(uid, job_id)] = {
                "job_data": json.loads(job_json),
                "tailored_cv": json.loads(cv_json),
                "status": status,
            }
            return SimpleNamespace()
        raise AssertionError(f"Unexpected SQL: {sql}")


def test_create_store_selects_json_or_postgres(tmp_path):
    json_cfg = Settings(_env_file=None, database_url="", store_path=tmp_path / "s.json")
    assert isinstance(create_store(json_cfg), JsonStore)

    pg_cfg = Settings(
        _env_file=None,
        database_url="postgresql://postgres:pw@db.example.com:5432/postgres",
    )
    assert isinstance(create_store(pg_cfg), PostgresStore)


def test_postgres_store_round_trip(monkeypatch):
    fake_conn = FakeConnection()
    captured = {}

    def fake_connect(dsn, **kwargs):
        captured["dsn"] = dsn
        captured["kwargs"] = kwargs
        return fake_conn

    monkeypatch.setitem(sys.modules, "psycopg", SimpleNamespace(connect=fake_connect))

    store = PostgresStore("postgresql://postgres:pw@pooler.example.com:5432/postgres")
    empty = store.get_user("alice")
    assert empty["history"] == []
    assert empty["profile"]["full_name"] == ""
    assert empty["applications"] == {}

    prof = MasterProfile(
        full_name="Alice",
        target_roles=["Python Developer"],
        skills=["Python", "FastAPI"],
        experience=[Experience(role="Intern", highlights=["Built API"])],
        is_complete=True,
    )
    history = [
        {"role": "user", "content": "Hi"},
        {"role": "assistant", "content": "Hello!"},
    ]
    store.update_interview("alice", history, prof)

    job = JobInput(
        user_id="alice",
        job_id="job-1",
        title="Backend Engineer",
        company="Acme",
        description="FastAPI",
    )
    cv = TailoredCV(
        headline="Python Developer",
        summary="Summary",
        matched_skills=["Python"],
        experience=prof.experience,
        match_score=85,
        match_reasoning="Good fit",
    )
    store.save_application("alice", "job-1", job, cv, status="ready")

    loaded = store.get_user("alice")
    assert captured["kwargs"]["sslmode"] == "require"
    assert loaded["profile"]["full_name"] == "Alice"
    assert [m["content"] for m in loaded["history"]] == ["Hi", "Hello!"]
    assert loaded["applications"]["job-1"]["tailored_cv"]["match_score"] == 85


def test_postgres_store_wraps_connection_errors(monkeypatch):
    def boom(*_args, **_kwargs):
        raise RuntimeError("network down")

    monkeypatch.setitem(sys.modules, "psycopg", SimpleNamespace(connect=boom))
    store = PostgresStore(
        "postgresql://postgres:secret@pooler.example.com:5432/postgres"
    )
    with pytest.raises(StorageError) as exc_info:
        store.get_user("demo_user")
    assert "secret" not in str(exc_info.value)
