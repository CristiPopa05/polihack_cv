"""Regenerate frontend JSON Schemas and OpenAPI: python scripts/export_contracts.py."""

import json
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.schemas import (  # noqa: E402
    ChatRequest,
    ChatResponse,
    CVImportOptions,
    CVImportRequest,
    CVImportResponse,
    DashboardResponse,
    FormAnswersResponse,
    FormQuestionsRequest,
    JobInput,
    MasterProfile,
    ProfileSaveRequest,
    TailoredCV,
)
from app.schemas.cv import (  # noqa: E402
    InterviewResponse,
    InterviewStartRequest,
    OnboardingState,
    SectionAnswerRequest,  # noqa: E402
)
from app.schemas.job import JobListing, JobSearchRequest, JobSearchResponse  # noqa: E402

MODELS = [
    SectionAnswerRequest,
    InterviewStartRequest,
    InterviewResponse,
    OnboardingState,
    JobSearchResponse,
    JobSearchRequest,
    JobListing,
    CVImportOptions,
    CVImportRequest,
    CVImportResponse,
    ProfileSaveRequest,
    MasterProfile,
    JobInput,
    TailoredCV,
    ChatRequest,
    ChatResponse,
    FormQuestionsRequest,
    FormAnswersResponse,
    DashboardResponse,
]


def export_contracts(destination: Path = BACKEND_DIR / "contracts") -> None:
    destination.mkdir(parents=True, exist_ok=True)
    for model in MODELS:
        schema = {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            **model.model_json_schema(),
        }
        (destination / f"{model.__name__}.schema.json").write_text(
            json.dumps(schema, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
    app = create_app(Settings(_env_file=None, anthropic_api_key=""))
    (destination / "openapi.json").write_text(
        json.dumps(app.openapi(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Exported {len(MODELS)} JSON Schemas and OpenAPI to {destination}")


if __name__ == "__main__":
    export_contracts()
