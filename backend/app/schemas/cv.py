"""Public JSON contracts for the interview and master profile."""

from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

NonEmpty = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
UserID = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=128)
]


class Schema(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Experience(Schema):
    kind: Literal["work", "project"] = "work"
    role: str = ""
    company: str = ""
    period: str = ""
    highlights: list[str] = Field(default_factory=list)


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
    is_complete: bool = False


class ChatRequest(Schema):
    user_id: UserID = "demo_user"
    message: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=12000)
    ]


class ChatResponse(Schema):
    agent_reply: NonEmpty
    profile: MasterProfile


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
