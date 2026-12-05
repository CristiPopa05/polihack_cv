"""Contracts shared by text import, multipart upload and manual JSON entry."""

from typing import Annotated, Literal

from pydantic import Field, StringConstraints

from .cv import MasterProfile, NonEmpty, Schema, UserID

MAX_CV_CHARS = 60000


class CVImportOptions(Schema):
    user_id: UserID = "demo_user"
    mode: Literal["merge", "replace"] = "merge"
    target_roles: list[NonEmpty] = Field(default_factory=list, max_length=20)
    location_preference: str = Field(default="", max_length=1000)
    salary_expectation: str = Field(default="", max_length=1000)


class CVImportRequest(CVImportOptions):
    cv_text: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_CV_CHARS),
    ]


class ProfileSaveRequest(Schema):
    user_id: UserID = "demo_user"
    profile: MasterProfile


class CVImportResponse(Schema):
    profile: MasterProfile
    source: Literal["text", "pdf", "docx", "txt", "json"]
    missing_fields: list[str]
    warnings: list[str]
