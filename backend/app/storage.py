"""UTF-8 JSON store: process/thread locking, validated records, atomic replacement."""

import json
import os
import tempfile
from collections.abc import Callable
from pathlib import Path
from typing import TypeVar

from filelock import FileLock
from pydantic import Field, ValidationError

from .core.config import Settings
from .schemas import Application, HistoryMessage, JobInput, MasterProfile, TailoredCV
from .schemas.cv import Schema
from .schemas.job import JobListing

T = TypeVar("T")


class StorageError(RuntimeError):
    pass


class UserRecord(Schema):
    history: list[HistoryMessage] = Field(default_factory=list)
    profile: MasterProfile = Field(default_factory=MasterProfile)
    applications: dict[str, Application] = Field(default_factory=dict)
    jobs: dict[str, JobListing] = Field(default_factory=dict)


class JsonStore:
    def __init__(self, path: Path):
        self.path = Path(path)

    def _transaction(
        self, operation: Callable[[dict[str, UserRecord]], T], *, write: bool
    ) -> T:
        try:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with FileLock(str(self.path) + ".lock", timeout=10):
                if self.path.exists():
                    raw = json.loads(self.path.read_text(encoding="utf-8"))
                    if not isinstance(raw, dict):
                        raise ValueError("Store root must be an object")
                    records = {
                        key: UserRecord.model_validate(value)
                        for key, value in raw.items()
                    }
                else:
                    records = {}
                result = operation(records)
                if write:
                    self._write(records)
                return result
        except (OSError, ValueError, ValidationError, TimeoutError) as exc:
            # A damaged store must never be silently reset or overwritten.
            raise StorageError("Could not read or save the local data store.") from exc

    def _write(self, records: dict[str, UserRecord]) -> None:
        temp_name = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="w",
                encoding="utf-8",
                dir=self.path.parent,
                prefix=".store-",
                suffix=".tmp",
                delete=False,
            ) as handle:
                temp_name = handle.name
                json.dump(
                    {
                        key: value.model_dump(mode="json")
                        for key, value in records.items()
                    },
                    handle,
                    ensure_ascii=False,
                    indent=2,
                )
                handle.flush()
                os.fsync(handle.fileno())
            os.replace(temp_name, self.path)
        finally:
            if temp_name is not None and os.path.exists(temp_name):
                os.unlink(temp_name)

    def get_user(self, user_id: str) -> dict:
        def read(records):
            return records.get(user_id, UserRecord()).model_dump(mode="json")

        return self._transaction(read, write=False)

    def update_interview(
        self, user_id: str, history: list[dict], profile: MasterProfile
    ) -> None:
        messages = [HistoryMessage.model_validate(message) for message in history]

        def update(records):
            record = records.setdefault(user_id, UserRecord())
            record.history = messages
            record.profile = profile.model_copy(deep=True)

        self._transaction(update, write=True)

    def save_application(
        self,
        user_id: str,
        job_id: str,
        job_data: JobInput | dict,
        tailored_cv: TailoredCV | dict,
        status: str = "ready",
    ) -> None:
        application = Application(
            job_data=JobInput.model_validate(job_data),
            tailored_cv=TailoredCV.model_validate(tailored_cv),
            status=status,
        )
        if (
            application.job_data.job_id != job_id
            or application.job_data.user_id != user_id
        ):
            raise ValueError("Application identifiers do not match the job")

        def update(records):
            records.setdefault(user_id, UserRecord()).applications[job_id] = application

        self._transaction(update, write=True)

    def save_jobs(self, user_id: str, jobs: list[dict]) -> None:
        validated = {
            job.id: job for job in (JobListing.model_validate(item) for item in jobs)
        }

        def update(records):
            record = records.setdefault(user_id, UserRecord())
            record.jobs.update(validated)
            if len(record.jobs) > 250:
                record.jobs = dict(list(record.jobs.items())[-250:])

        self._transaction(update, write=True)

    def update_application(self, user_id: str, job_id: str, changes: dict) -> None:
        def update(records):
            record = records.get(user_id)
            if record is None or job_id not in record.applications:
                raise KeyError(job_id)
            data = record.applications[job_id].model_dump()
            data.update(changes)
            record.applications[job_id] = Application.model_validate(data)

        self._transaction(update, write=True)


def get_user(user_id: str) -> dict:
    return JsonStore(Settings().resolved_store_path).get_user(user_id)


def update_interview(user_id: str, history: list[dict], profile: MasterProfile) -> None:
    JsonStore(Settings().resolved_store_path).update_interview(
        user_id, history, profile
    )


def save_application(
    user_id: str,
    job_id: str,
    job_data: JobInput | dict,
    tailored_cv: TailoredCV | dict,
    status: str = "ready",
) -> None:
    JsonStore(Settings().resolved_store_path).save_application(
        user_id, job_id, job_data, tailored_cv, status
    )
