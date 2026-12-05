from typing import Annotated

from pydantic import StringConstraints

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
