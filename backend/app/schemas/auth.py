"""Public JSON contracts for user registration and login."""

import re
from typing import Annotated

from pydantic import AliasChoices, Field, StringConstraints, field_validator

from .cv import NonEmpty, Schema, UserID

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _normalize_email(value: str) -> str:
    cleaned = value.strip().lower()
    if not _EMAIL_RE.match(cleaned) or len(cleaned) > 254:
        raise ValueError("Invalid email address.")
    return cleaned


class UserRegisterRequest(Schema):
    email: NonEmpty
    password: Annotated[str, StringConstraints(min_length=6, max_length=128)]
    full_name: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=120),
        Field(validation_alias=AliasChoices("full_name", "fullName")),
    ]

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        return _normalize_email(value)


class UserLoginRequest(Schema):
    email: NonEmpty
    password: Annotated[str, StringConstraints(min_length=1, max_length=128)]

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        return _normalize_email(value)


class UserOut(Schema):
    id: UserID
    email: NonEmpty
    full_name: str
    fullName: str


class AuthResponse(Schema):
    access_token: NonEmpty
    token_type: str = "bearer"
    user: UserOut
