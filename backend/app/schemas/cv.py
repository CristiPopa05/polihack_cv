"""Public JSON contracts for the interview and master profile."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

NonEmpty = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
UserID = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=128)
]


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Experience(Schema):
    kind: Literal["work", "project", "volunteer"] = "work"
    role: str = ""
    company: str = ""
    period: str = ""
    highlights: list[str] = Field(default_factory=list)
    # URL that belongs to this entry (repository, demo, publication), shown under it.
    link: str = ""

    @model_validator(mode="after")
    def _move_link_bullet(self):
        """Older profiles stored a project link as a "Link: ..." bullet."""
        bullets = [
            text for text in self.highlights if text.strip().lower().startswith("link:")
        ]
        if bullets:
            self.highlights = [text for text in self.highlights if text not in bullets]
            if not self.link.strip():
                self.link = bullets[0].split(":", 1)[1].strip()
        return self


class MasterProfile(Schema):
    full_name: str = ""
    email: str = ""
    phone: str = ""
    summary: str = ""
    links: dict[str, str] = Field(default_factory=dict)
    target_roles: list[str] = Field(default_factory=list)
    location_preference: str = ""
    salary_expectation: str = ""
    skills: list[str] = Field(default_factory=list)
    experience: list[Experience] = Field(default_factory=list)
    education: list[str] = Field(default_factory=list)
    industry: str = ""
    work_mode: str = ""
    employment_type: str = ""
    availability: str = ""
    languages: list[str] = Field(default_factory=list)
    certifications: list[str] = Field(default_factory=list)
    experience_status: Literal["unknown", "none", "some"] = "unknown"
    writing_samples: list[str] = Field(default_factory=list)
    reviewed_sections: list[str] = Field(default_factory=list)
    section_outcomes: dict[str, Literal["confirmed", "none", "skipped"]] = Field(
        default_factory=dict
    )
    interview_plan_version: int = 0
    is_complete: bool = False


class ChatRequest(Schema):
    user_id: UserID = "demo_user"
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=12000)
    ]


class ChatResponse(Schema):
    agent_reply: NonEmpty
    profile: MasterProfile
    section_result: Literal["answered", "needs_detail", "none", "skip"] = "needs_detail"


class InterviewStartRequest(Schema):
    user_id: UserID = "demo_user"
    full_name: str = ""
    email: str = ""


class FormQuestionsRequest(Schema):
    user_id: UserID = "demo_user"
    questions: list[
        Annotated[
            str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)
        ]
    ] = Field(min_length=1, max_length=50)


class FormAnswersResponse(Schema):
    answers: dict[str, str]


class HistoryMessage(Schema):
    role: Annotated[str, StringConstraints(pattern=r"^(user|assistant)$")]
    content: str


class OnboardingState(Schema):
    profile: MasterProfile
    history: list[HistoryMessage]
    missing_fields: list[str]
    ready_for_search: bool
    progress: dict = Field(default_factory=dict)


class InterviewResponse(ChatResponse):
    history: list[HistoryMessage]
    missing_fields: list[str]
    ready_for_search: bool
    progress: dict = Field(default_factory=dict)


class SectionAnswerRequest(Schema):
    user_id: UserID = "demo_user"
    section: Literal[
        "contact",
        "direction",
        "experience",
        "projects",
        "volunteering",
        "education",
        "skills",
        "preferences",
    ]
    action: Literal["save", "none", "skip"] = "save"
    full_name: str = Field(default="", max_length=150)
    email: str = Field(default="", max_length=254)
    phone: str = Field(default="", max_length=40)
    target_role: str = Field(default="", max_length=150)
    location: str = Field(default="", max_length=200)
    work_mode: str = Field(default="", max_length=100)
    skills: list[NonEmpty] = Field(default_factory=list, max_length=50)
    languages: list[NonEmpty] = Field(default_factory=list, max_length=20)
