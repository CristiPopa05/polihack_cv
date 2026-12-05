import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.storage import JsonStore, load_sample_jobs


@pytest.fixture
def client(tmp_path):
    store = JsonStore(tmp_path / "store.json")
    with TestClient(create_app(Settings(_env_file=None), store=store)) as test_client:
        yield test_client


def custom_job(job_id="custom_1", **extra):
    return {
        "id": job_id,
        "title": "Python Backend",
        "company": "Example Hiring",
        "description": "REST APIs with FastAPI.",
        "required_skills": ["Python", "FastAPI"],
        **extra,
    }


def match(job_id, score=50):
    return {
        "job_id": job_id,
        "overall_score": score,
        "matched_skills": ["Python"],
        "missing_skills": ["FastAPI"],
    }


def test_catalog_is_listed_without_matches(client):
    jobs = client.get("/api/jobs", params={"user_id": "u1"}).json()["jobs"]
    assert [j["id"] for j in jobs] == [j.id for j in load_sample_jobs()]
    assert all(j["match"] is None and j["owner_id"] is None for j in jobs)


def test_custom_job_and_match_persist_per_user(client):
    created = client.post(
        "/api/jobs",
        json={"user_id": "u1", "job": custom_job(), "match": match("custom_1")},
    )
    assert created.status_code == 201
    assert created.json()["owner_id"] == "u1"

    mine = client.get("/api/jobs", params={"user_id": "u1"}).json()["jobs"]
    assert mine[0]["id"] == "custom_1"
    assert mine[0]["match"]["overall_score"] == 50

    theirs = client.get("/api/jobs", params={"user_id": "u2"}).json()["jobs"]
    assert "custom_1" not in {j["id"] for j in theirs}


def test_job_ids_cannot_hijack_catalog_or_other_users(client):
    assert (
        client.post(
            "/api/jobs", json={"user_id": "u1", "job": custom_job("job_01")}
        ).status_code
        == 409
    )
    client.post("/api/jobs", json={"user_id": "u1", "job": custom_job()})
    assert (
        client.post(
            "/api/jobs", json={"user_id": "u2", "job": custom_job()}
        ).status_code
        == 409
    )


def test_match_must_reference_the_same_job(client):
    response = client.post(
        "/api/jobs",
        json={"user_id": "u1", "job": custom_job(), "match": match("other")},
    )
    assert response.status_code == 422


def test_bulk_matches_skip_jobs_the_user_cannot_see(client):
    client.post("/api/jobs", json={"user_id": "u2", "job": custom_job("private")})
    response = client.put(
        "/api/jobs/matches",
        json={
            "user_id": "u1",
            "matches": [match("job_01", 80), match("private", 10)],
        },
    )
    assert response.json() == {"saved": 1}
    jobs = {
        j["id"]: j
        for j in client.get("/api/jobs", params={"user_id": "u1"}).json()["jobs"]
    }
    assert jobs["job_01"]["match"]["overall_score"] == 80


def test_scores_are_bounded(client):
    response = client.put(
        "/api/jobs/matches",
        json={"user_id": "u1", "matches": [match("job_01", 101)]},
    )
    assert response.status_code == 422


def test_duplicate_registration_is_409_on_json_store(client):
    body = {"email": "a@example.com", "password": "secret123", "full_name": "A"}
    assert client.post("/api/auth/register", json=body).status_code == 201
    assert client.post("/api/auth/register", json=body).status_code == 409
