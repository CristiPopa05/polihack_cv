from typing import Annotated
from urllib.parse import urlsplit

from pydantic import Field, StringConstraints, field_validator

from .cv import NonEmpty, Schema, UserID


class JobInput(Schema):
    user_id: UserID = "demo_user"
    job_id: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=256)
    ]
    title: NonEmpty
    company: NonEmpty
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60000)
    ]
    platform: str = ""
    location: str = ""
    apply_url: str = ""

    @field_validator("apply_url")
    @classmethod
    def safe_platform_url(cls, value: str) -> str:
        if not value:
            return value
        parsed = urlsplit(value)
        host = (parsed.hostname or "").lower()
        if (
            parsed.scheme != "https"
            or parsed.username
            or parsed.password
            or not any(
                host == domain or host.endswith("." + domain)
                for domain in ("ejobs.ro", "hipo.ro", "bestjobs.eu", "linkedin.com")
            )
        ):
            raise ValueError(
                "Use an HTTPS listing URL from eJobs, Hipo, BestJobs or LinkedIn."
            )
        return value


class JobSearchRequest(Schema):
    user_id: UserID = "demo_user"
    query: str = Field(default="", max_length=150)
    location: str = Field(default="", max_length=100)
    platforms: list[str] = Field(
        default_factory=lambda: ["ejobs", "hipo", "bestjobs", "linkedin"]
    )


class JobListing(Schema):
    id: str
    title: str
    company: str
    description: str = ""
    platform: str
    location: str = ""
    apply_url: str
    published_at: str = ""
    match_score: int = Field(default=0, ge=0, le=100)
    match_reasoning: str = ""
    matched_skills: list[str] = Field(default_factory=list)
    description_complete: bool = False
    salary: str = ""


class SourceStatus(Schema):
    platform: str
    status: str
    search_url: str
    message: str
    count: int = 0


class JobSearchResponse(Schema):
    jobs: list[JobListing]
    sources: list[SourceStatus]
    query: str
    location: str


ShortText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
JobID = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=256)
]
Score = Annotated[int, Field(ge=0, le=100)]


class JobPosting(Schema):
    """A job in the catalog (owner_id empty) or one a user added (owner_id set)."""

    id: JobID
    title: NonEmpty
    company: NonEmpty
    location: ShortText = ""
    work_mode: ShortText = ""
    level: ShortText = ""
    platform: ShortText = ""
    salary: ShortText = ""
    apply_url: ShortText = ""
    apply_email: ShortText = ""
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60000)
    ]
    requirements: list[ShortText] = Field(default_factory=list, max_length=100)
    required_skills: list[ShortText] = Field(default_factory=list, max_length=100)
    owner_id: str | None = None


class JobMatch(Schema):
    job_id: JobID
    overall_score: Score
    skills_score: Score | None = None
    experience_score: Score | None = None
    role_fit_score: Score | None = None
    matched_skills: list[ShortText] = Field(default_factory=list, max_length=100)
    missing_skills: list[ShortText] = Field(default_factory=list, max_length=100)
    why_it_fits: Annotated[str, StringConstraints(max_length=4000)] = ""


class JobWithMatch(JobPosting):
    match: JobMatch | None = None


class JobListResponse(Schema):
    jobs: list[JobWithMatch]


class JobCreateRequest(Schema):
    user_id: UserID
    job: JobPosting
    match: JobMatch | None = None


class JobMatchesSaveRequest(Schema):
    user_id: UserID
    matches: list[JobMatch] = Field(max_length=500)
