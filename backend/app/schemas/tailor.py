from typing import Literal

from pydantic import Field

from .cv import Experience, MasterProfile, Schema
from .job import JobInput


class TailoredCV(Schema):
    headline: str
    summary: str
    matched_skills: list[str]
    experience: list[Experience]
    match_score: int = Field(ge=0, le=100)
    match_reasoning: str


class Application(Schema):
    job_data: JobInput
    tailored_cv: TailoredCV
    status: Literal["ready", "applied", "interview", "rejected"] = "ready"
    cover_letter: str = ""
    subject: str = ""


class DashboardResponse(Schema):
    profile: MasterProfile
    applications: dict[str, Application]
