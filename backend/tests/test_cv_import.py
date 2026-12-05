import asyncio
import io
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from docx import Document
from fastapi.testclient import TestClient
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app import agents
from app.core.config import Settings
from app.main import create_app
from app.schemas import (
    CVImportRequest,
    CVImportResponse,
    MasterProfile,
    ProfileSaveRequest,
)
from app.services import cv_parser
from app.services.cv_parser import CVImportError, extract_cv_text


def candidate():
    return MasterProfile(
        full_name="Ana Popescu",
        email="ana@example.com",
        skills=["Python", "FastAPI"],
        experience=[
            {
                "role": "Developer",
                "company": "Example",
                "period": "2024–2025",
                "highlights": ["Built a Python API used by 20 students."],
            }
        ],
    )


def fake_ai(payload=None, stop_reason="tool_use"):
    payload = candidate().model_dump() if payload is None else payload
    return SimpleNamespace(
        messages=SimpleNamespace(
            create=AsyncMock(
                return_value=SimpleNamespace(
                    stop_reason=stop_reason,
                    content=[
                        SimpleNamespace(
                            type="tool_use", name="submit_masterprofile", input=payload
                        )
                    ],
                )
            )
        )
    )


@pytest.fixture
def api(tmp_path):
    app = create_app(
        Settings(
            _env_file=None, anthropic_api_key="", store_path=tmp_path / "store.json"
        )
    )
    with TestClient(app) as client:
        yield client, app


def test_text_import_and_job_tailoring_share_profile(api, monkeypatch):
    client, app = api
    ai = fake_ai()
    app.state.ai_client = ai
    imported = client.post(
        "/api/cv/import",
        json={
            "cv_text": "Ana Popescu, Python, FastAPI. Developer at Example 2024–2025, API for 20 students.",
            "target_roles": ["Backend Developer"],
        },
    )
    assert imported.status_code == 200
    result = imported.json()
    assert result["source"] == "text"
    assert result["profile"]["is_complete"]
    assert result["profile"]["target_roles"] == ["Backend Developer"]
    assert result["missing_fields"] == []
    assert result["warnings"]
    assert client.get("/api/dashboard/demo_user").json()["profile"] == result["profile"]
    options = ai.messages.create.call_args.kwargs
    assert options["tool_choice"]["name"] == "submit_masterprofile"
    assert options["tools"][0]["input_schema"] == MasterProfile.model_json_schema()
    assert "Ana Popescu" in options["messages"][0]["content"]
    plan = {
        "summary": "Experiență în dezvoltarea unui API Python.",
        "skill_indices": [0, 1],
        "experiences": [
            {
                "experience_index": 0,
                "highlights": candidate().experience[0].highlights,
            }
        ],
        "match_score": 70,
        "match_reasoning": "Python and FastAPI match.",
    }

    def submit(name, payload):
        return SimpleNamespace(
            stop_reason="tool_use",
            content=[SimpleNamespace(type="tool_use", name=name, input=payload)],
        )

    ai.messages.create.side_effect = [
        submit("submit_tailordraft", plan),
        submit("submit_groundingreview", {"supported": True}),
    ]
    cv = client.post(
        "/api/tailor-job",
        json={
            "job_id": "imported-job",
            "title": "Python Developer",
            "company": "Hiring Co",
            "description": "Python and FastAPI APIs",
        },
    )
    assert cv.status_code == 200
    assert cv.json()["experience"] == candidate().model_dump()["experience"]
    assert (
        client.get("/api/dashboard/demo_user").json()["applications"]["imported-job"][
            "status"
        ]
        == "ready"
    )
    assert app.state.store.get_user("another")["profile"]["full_name"] == ""


def test_manual_json_needs_no_ai_and_recomputes_complete(api):
    client, app = api
    app.state.store.update_interview(
        "demo_user",
        [{"role": "user", "content": "Old facts"}],
        MasterProfile(full_name="Old"),
    )
    app.state.ai_client = fake_ai()
    profile = candidate().model_dump() | {
        "target_roles": ["Backend Developer"],
        "is_complete": False,
    }
    response = client.put("/api/cv/profile", json={"profile": profile})
    assert response.status_code == 200
    assert response.json()["profile"]["is_complete"]
    assert response.json()["source"] == "json"
    assert app.state.store.get_user("demo_user")["history"] == []
    assert (
        app.state.store.get_user("demo_user")["profile"]["full_name"] == "Ana Popescu"
    )
    app.state.ai_client.messages.create.assert_not_awaited()
    incomplete = client.put(
        "/api/cv/profile", json={"profile": {"is_complete": True, "skills": [" "]}}
    )
    assert incomplete.status_code == 200
    assert not incomplete.json()["profile"]["is_complete"]
    assert set(incomplete.json()["missing_fields"]) == {
        "target_roles",
        "skills",
        "experience",
    }
    assert (
        client.post(
            "/api/tailor-job",
            json={"job_id": "x", "title": "x", "company": "x", "description": "x"},
        ).status_code
        == 409
    )


@pytest.mark.parametrize("mode", ["merge", "replace"])
def test_import_modes_preserve_applications_and_handle_history(api, mode):
    client, app = api
    old = MasterProfile(full_name="Old Name", skills=["SQL"], target_roles=["Old role"])
    history = [{"role": "user", "content": "I know SQL"}]
    app.state.store.update_interview("demo_user", history, old)
    # Existing application snapshots must survive profile replacement.
    from app.schemas import JobInput, TailoredCV

    job = JobInput(job_id="old", title="old", company="Example", description="old")
    cv = TailoredCV(
        headline="old",
        summary="old",
        matched_skills=[],
        experience=[],
        match_score=0,
        match_reasoning="old",
    )
    app.state.store.save_application("demo_user", "old", job, cv)
    app.state.ai_client = fake_ai()
    response = client.post("/api/cv/import", json={"cv_text": "New CV", "mode": mode})
    assert response.status_code == 200
    record = app.state.store.get_user("demo_user")
    assert record["profile"]["full_name"] == "Ana Popescu"
    assert ("SQL" in record["profile"]["skills"]) is (mode == "merge")
    assert record["history"] == (history if mode == "merge" else [])
    assert "old" in record["applications"]


def test_missing_desired_role_is_reported_without_invention(api):
    client, app = api
    app.state.ai_client = fake_ai()
    response = client.post("/api/cv/import", json={"cv_text": "Existing CV"})
    assert response.status_code == 200
    assert response.json()["missing_fields"] == ["target_roles"]
    assert response.json()["profile"]["target_roles"] == []
    assert not response.json()["profile"]["is_complete"]


def pdf_bytes(*, blank=False, encrypted=False):
    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)
    if not blank:
        font = DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Font"),
                NameObject("/Subtype"): NameObject("/Type1"),
                NameObject("/BaseFont"): NameObject("/Helvetica"),
            }
        )
        page[NameObject("/Resources")] = DictionaryObject(
            {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
        )
        stream = DecodedStreamObject()
        stream.set_data(
            b"BT /F1 12 Tf 40 700 Td (Ana Popescu - Python developer at Example) Tj ET"
        )
        page[NameObject("/Contents")] = writer._add_object(stream)
    if encrypted:
        writer.encrypt("password")
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def docx_bytes():
    document = Document()
    document.sections[0].header.paragraphs[0].text = "ana@example.com"
    document.add_paragraph("Ana Popescu")
    table = document.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "Python"
    table.cell(0, 1).text = "FastAPI"
    document.add_paragraph("API project used by 20 students")
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()


@pytest.mark.parametrize(
    "filename,data,source",
    [
        ("cv.TXT", "Ana Ștefan, Python".encode("utf-8-sig"), "txt"),
        ("cv.pdf", pdf_bytes(), "pdf"),
        ("cv.docx", docx_bytes(), "docx"),
    ],
)
def test_upload_formats_extract_real_documents(api, filename, data, source):
    client, app = api
    ai = fake_ai()
    app.state.ai_client = ai
    response = client.post(
        "/api/cv/upload",
        files={"file": (filename, data, "application/octet-stream")},
        data={
            "target_roles": ["Python Developer", "Backend Engineer"],
            "salary_expectation": "2000 EUR / lună",
        },
    )
    assert response.status_code == 200
    assert response.json()["source"] == source
    assert response.json()["profile"]["is_complete"]
    assert response.json()["profile"]["target_roles"] == [
        "Python Developer",
        "Backend Engineer",
    ]
    assert response.json()["profile"]["salary_expectation"] == "2000 EUR / lună"
    content = ai.messages.create.call_args.kwargs["messages"][0]["content"]
    assert "Ana" in content
    if source == "docx":
        assert "ana@example.com" in content
        assert content.index("Python") < content.index("API project")


@pytest.mark.parametrize(
    "filename,data,status,code",
    [
        ("cv.exe", b"hello", 415, "unsupported_cv_type"),
        ("cv.doc", b"hello", 415, "unsupported_cv_type"),
        ("cv.txt", b"", 422, "cv_file_empty"),
        ("cv.txt", b"   ", 422, "cv_text_missing"),
        ("cv.txt", b"\xff\xfe", 422, "invalid_cv_file"),
        ("cv.pdf", b"not a PDF", 422, "invalid_cv_file"),
        ("cv.docx", b"not a DOCX", 422, "invalid_cv_file"),
        ("cv.pdf", pdf_bytes(blank=True), 422, "cv_text_missing"),
        ("cv.pdf", pdf_bytes(encrypted=True), 422, "encrypted_cv"),
        ("cv.txt", b"a" * (cv_parser.MAX_UPLOAD_BYTES + 1), 413, "cv_file_too_large"),
        ("cv.txt", b"a" * 60001, 413, "cv_text_too_large"),
    ],
)
def test_bad_uploads_never_call_ai_or_overwrite_profile(
    api, filename, data, status, code
):
    client, app = api
    app.state.store.update_interview("demo_user", [], candidate())
    previous = app.state.store.path.read_bytes()
    app.state.ai_client = fake_ai()
    response = client.post("/api/cv/upload", files={"file": (filename, data)})
    assert response.status_code == status
    assert response.json()["detail"]["code"] == code
    app.state.ai_client.messages.create.assert_not_awaited()
    assert app.state.store.path.read_bytes() == previous


def test_docx_expansion_and_pdf_page_limits(monkeypatch):
    data = docx_bytes()
    monkeypatch.setattr(cv_parser, "MAX_DOCX_UNCOMPRESSED_BYTES", 10)
    with pytest.raises(CVImportError) as docx_error:
        extract_cv_text("cv.docx", data)
    assert docx_error.value.status_code == 413
    writer = PdfWriter()
    for _ in range(31):
        writer.add_blank_page(width=100, height=100)
    output = io.BytesIO()
    writer.write(output)
    with pytest.raises(CVImportError) as pdf_error:
        extract_cv_text("cv.pdf", output.getvalue())
    assert pdf_error.value.status_code == 413


@pytest.mark.parametrize("payload", [{}, {"skills": "not a list"}])
def test_empty_or_invalid_ai_profile_never_saved(api, payload):
    client, app = api
    app.state.store.update_interview("demo_user", [], candidate())
    previous = app.state.store.path.read_bytes()
    app.state.ai_client = fake_ai(payload)
    response = client.post(
        "/api/cv/import", json={"cv_text": "Unrecognized content", "mode": "replace"}
    )
    assert response.status_code in {422, 502}
    assert app.state.store.path.read_bytes() == previous


@pytest.mark.parametrize(
    "method,path,body",
    [
        ("post", "/api/cv/import", {"cv_text": " "}),
        ("post", "/api/cv/import", {"cv_text": "a" * 60001}),
        ("post", "/api/cv/import", {"cv_text": "CV", "mode": "delete"}),
        ("post", "/api/cv/import", {"cv_text": "CV", "target_roles": [" "]}),
        ("put", "/api/cv/profile", {"profile": {"skills": "Python"}}),
        ("put", "/api/cv/profile", {"profile": {}, "user_id": ""}),
    ],
)
def test_import_input_validation(api, method, path, body):
    response = getattr(api[0], method)(path, json=body)
    assert response.status_code == 422


def test_text_import_missing_key_does_not_save(api):
    client, app = api
    assert (
        client.post(
            "/api/cv/import", json={"cv_text": "Ana Popescu, Python developer"}
        ).status_code
        == 503
    )
    assert not app.state.store.path.exists()


def test_import_merges_with_concurrent_interview_update(api, monkeypatch):
    client, app = api
    observed = []

    async def parse(text, **kwargs):
        await asyncio.sleep(0.03)
        return candidate()

    async def interview(history, current_profile, **kwargs):
        observed.append("interview")
        return "Ce rol cauți?", MasterProfile(
            skills=["SQL"], target_roles=["Backend Developer"]
        )

    monkeypatch.setattr("app.api.cv.parse_cv_text", parse)
    monkeypatch.setattr(agents, "run_interview_step", interview)
    with ThreadPoolExecutor(max_workers=2) as pool:
        imported = pool.submit(client.post, "/api/cv/import", json={"cv_text": "CV"})
        chatted = pool.submit(
            client.post, "/api/interview", json={"message": "Știu SQL"}
        )
        assert chatted.result().status_code == 200
        assert imported.result().status_code == 200
    saved = app.state.store.get_user("demo_user")
    assert "SQL" in saved["profile"]["skills"]
    assert "Python" in saved["profile"]["skills"]
    assert saved["profile"]["is_complete"]
    assert len(saved["history"]) == 2


def test_frontend_json_examples_match_public_contracts():
    from app.schemas import (
        DashboardResponse,
        FormAnswersResponse,
        FormQuestionsRequest,
        JobInput,
        TailoredCV,
    )

    folder = Path(__file__).resolve().parents[1] / "examples"
    models = {
        "cv_import.request.json": CVImportRequest,
        "cv_import.response.json": CVImportResponse,
        "cv_import_incomplete.response.json": CVImportResponse,
        "cv_upload.response.json": CVImportResponse,
        "profile_save.request.json": ProfileSaveRequest,
        "profile_save.response.json": CVImportResponse,
        "tailor_job.request.json": JobInput,
        "tailor_job.response.json": TailoredCV,
        "dashboard.response.json": DashboardResponse,
        "answer_questions.request.json": FormQuestionsRequest,
        "answer_questions.response.json": FormAnswersResponse,
    }
    for filename, model in models.items():
        model.model_validate_json((folder / filename).read_text(encoding="utf-8"))


def test_exported_json_schemas_and_openapi_are_current(api):
    import importlib.util

    folder = Path(__file__).resolve().parents[1]
    spec = importlib.util.spec_from_file_location(
        "export_contracts", folder / "scripts/export_contracts.py"
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    for model in module.MODELS:
        data = json.loads(
            (folder / "contracts" / f"{model.__name__}.schema.json").read_text()
        )
        assert data.pop("$schema") == "https://json-schema.org/draft/2020-12/schema"
        assert data == model.model_json_schema()
    assert (
        json.loads((folder / "contracts/openapi.json").read_text())
        == api[0].get("/openapi.json").json()
    )


def test_frontend_summary_links_and_project_kind_survive_interview_merge(api):
    client, app = api
    profile = candidate().model_dump()
    profile.update(
        summary="Profil confirmat de utilizator.",
        links={"github": "https://github.com/example"},
        target_roles=["Backend Developer"],
    )
    profile["experience"][0]["kind"] = "project"
    saved = client.put("/api/cv/profile", json={"profile": profile})
    assert saved.status_code == 200
    app.state.ai_client = SimpleNamespace(
        messages=SimpleNamespace(
            create=AsyncMock(
                return_value=SimpleNamespace(
                    stop_reason="tool_use",
                    content=[
                        SimpleNamespace(
                            type="tool_use",
                            name="submit_chatresponse",
                            input={
                                "agent_reply": "Ce locație preferi?",
                                "profile": {"skills": ["SQL"]},
                            },
                        )
                    ],
                )
            )
        )
    )
    result = client.post("/api/interview", json={"message": "Știu SQL"})
    assert result.status_code == 200
    updated = result.json()["profile"]
    assert updated["summary"] == profile["summary"]
    assert updated["links"] == profile["links"]
    assert updated["experience"][0]["kind"] == "project"
    assert set(updated["skills"]) == {"Python", "FastAPI", "SQL"}
