"""Persistence stores: Supabase Postgres (when DATABASE_URL is set) and local UTF-8 JSON."""

import json
import os
import tempfile
import uuid
from collections.abc import Callable
from pathlib import Path
from typing import Protocol, TypeVar

from filelock import FileLock
from pydantic import Field, ValidationError

from .core.config import Settings
from .schemas import Application, HistoryMessage, JobInput, MasterProfile, TailoredCV
from .schemas.cv import Schema

T = TypeVar("T")


class StorageError(RuntimeError):
    pass


class DuplicateUserError(ValueError):
    pass


class StoreProtocol(Protocol):
    def get_user(self, user_id: str) -> dict: ...

    def update_interview(
        self, user_id: str, history: list[dict], profile: MasterProfile
    ) -> None: ...

    def save_application(
        self,
        user_id: str,
        job_id: str,
        job_data: JobInput | dict,
        tailored_cv: TailoredCV | dict,
        status: str = "ready",
    ) -> None: ...

    def create_auth_user(
        self, *, email: str, password_hash: str, full_name: str
    ) -> dict: ...

    def get_auth_user_by_email(self, email: str) -> dict | None: ...

    def get_auth_user_by_id(self, user_id: str) -> dict | None: ...


class AuthAccount(Schema):
    email: str
    password_hash: str
    full_name: str = ""


class UserRecord(Schema):
    history: list[HistoryMessage] = Field(default_factory=list)
    profile: MasterProfile = Field(default_factory=MasterProfile)
    applications: dict[str, Application] = Field(default_factory=dict)
    auth: AuthAccount | None = None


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
            return records.get(user_id, UserRecord()).model_dump(
                mode="json", exclude={"auth"}
            )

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

    def create_auth_user(
        self, *, email: str, password_hash: str, full_name: str
    ) -> dict:
        normalized = email.strip().lower()
        user_id = f"usr_{uuid.uuid4().hex[:12]}"

        def create(records):
            for record in records.values():
                if record.auth and record.auth.email.lower() == normalized:
                    raise DuplicateUserError(
                        "An account with this email already exists."
                    )
            records[user_id] = UserRecord(
                auth=AuthAccount(
                    email=normalized, password_hash=password_hash, full_name=full_name
                ),
                profile=MasterProfile(email=normalized, full_name=full_name),
            )
            return {"id": user_id, "email": normalized, "full_name": full_name}

        try:
            return self._transaction(create, write=True)
        except DuplicateUserError:
            raise

    def get_auth_user_by_email(self, email: str) -> dict | None:
        normalized = email.strip().lower()

        def read(records):
            for uid, record in records.items():
                if record.auth and record.auth.email.lower() == normalized:
                    return {
                        "id": uid,
                        "email": record.auth.email,
                        "password_hash": record.auth.password_hash,
                        "full_name": record.auth.full_name,
                    }
            return None

        return self._transaction(read, write=False)

    def get_auth_user_by_id(self, user_id: str) -> dict | None:
        def read(records):
            record = records.get(user_id)
            if not record or not record.auth:
                return None
            return {
                "id": user_id,
                "email": record.auth.email,
                "full_name": record.auth.full_name,
            }

        return self._transaction(read, write=False)


def _decode_jsonb(value):
    return json.loads(value) if isinstance(value, str) else value


class PostgresStore:
    """Supabase / PostgreSQL persistence implementing the same contract as JsonStore."""

    def __init__(self, dsn: str):
        self.dsn = dsn.strip()

    def _connect(self):
        try:
            import psycopg
        except ImportError as exc:
            raise StorageError(
                "psycopg is required when DATABASE_URL is configured."
            ) from exc

        kwargs: dict = {"connect_timeout": 10, "prepare_threshold": None}
        if "sslmode=" not in self.dsn:
            kwargs["sslmode"] = "require"
        return psycopg.connect(self.dsn, **kwargs)

    @staticmethod
    def _ensure_user(conn, user_id: str, full_name: str = "") -> None:
        row = conn.execute(
            "SELECT 1 FROM public.users WHERE id = %s", (user_id,)
        ).fetchone()
        if row is not None:
            return
        fallback_email = f"{user_id}@jobpilot.local"
        conn.execute(
            """
            INSERT INTO public.users (id, email, full_name)
            VALUES (%s, %s, %s)
            ON CONFLICT (id) DO NOTHING
            """,
            (user_id, fallback_email, full_name),
        )

    def get_user(self, user_id: str) -> dict:
        try:
            with self._connect() as conn:
                profile_row = conn.execute(
                    "SELECT profile FROM public.master_profiles WHERE user_id = %s",
                    (user_id,),
                ).fetchone()
                history_rows = conn.execute(
                    """
                    SELECT role, content
                    FROM public.interview_messages
                    WHERE user_id = %s
                    ORDER BY id ASC
                    """,
                    (user_id,),
                ).fetchall()
                app_rows = conn.execute(
                    """
                    SELECT job_id, job_data, tailored_cv, status
                    FROM public.applications
                    WHERE user_id = %s
                    ORDER BY id ASC
                    """,
                    (user_id,),
                ).fetchall()

            profile = (
                MasterProfile.model_validate(_decode_jsonb(profile_row[0]))
                if profile_row is not None
                else MasterProfile()
            )
            history = [
                HistoryMessage(role=row[0], content=row[1]) for row in history_rows
            ]
            applications = {
                row[0]: Application(
                    job_data=JobInput.model_validate(_decode_jsonb(row[1])),
                    tailored_cv=TailoredCV.model_validate(_decode_jsonb(row[2])),
                    status=row[3],
                )
                for row in app_rows
            }
            return UserRecord(
                history=history, profile=profile, applications=applications
            ).model_dump(mode="json")
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError("Could not read user data from the database.") from exc

    def update_interview(
        self, user_id: str, history: list[dict], profile: MasterProfile
    ) -> None:
        messages = [HistoryMessage.model_validate(message) for message in history]
        clean_profile = profile.model_copy(deep=True)
        profile_json = json.dumps(
            clean_profile.model_dump(mode="json"), ensure_ascii=False
        )
        try:
            with self._connect() as conn:
                self._ensure_user(conn, user_id, clean_profile.full_name)
                conn.execute(
                    """
                    INSERT INTO public.master_profiles (user_id, profile, is_complete, updated_at)
                    VALUES (%s, %s::jsonb, %s, now())
                    ON CONFLICT (user_id) DO UPDATE SET
                        profile = EXCLUDED.profile,
                        is_complete = EXCLUDED.is_complete,
                        updated_at = now()
                    """,
                    (user_id, profile_json, clean_profile.is_complete),
                )
                conn.execute(
                    "DELETE FROM public.interview_messages WHERE user_id = %s",
                    (user_id,),
                )
                if messages:
                    with conn.cursor() as cur:
                        cur.executemany(
                            """
                            INSERT INTO public.interview_messages (user_id, role, content)
                            VALUES (%s, %s, %s)
                            """,
                            [(user_id, m.role, m.content) for m in messages],
                        )
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError(
                "Could not save interview data to the database."
            ) from exc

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

        job_json = json.dumps(
            application.job_data.model_dump(mode="json"), ensure_ascii=False
        )
        cv_json = json.dumps(
            application.tailored_cv.model_dump(mode="json"), ensure_ascii=False
        )
        try:
            with self._connect() as conn:
                self._ensure_user(conn, user_id)
                conn.execute(
                    """
                    INSERT INTO public.applications
                        (user_id, job_id, job_data, tailored_cv, match_score, status, updated_at)
                    VALUES (%s, %s, %s::jsonb, %s::jsonb, %s, %s, now())
                    ON CONFLICT (user_id, job_id) DO UPDATE SET
                        job_data = EXCLUDED.job_data,
                        tailored_cv = EXCLUDED.tailored_cv,
                        match_score = EXCLUDED.match_score,
                        status = EXCLUDED.status,
                        updated_at = now()
                    """,
                    (
                        user_id,
                        job_id,
                        job_json,
                        cv_json,
                        application.tailored_cv.match_score,
                        application.status,
                    ),
                )
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError(
                "Could not save application data to the database."
            ) from exc

    def create_auth_user(
        self, *, email: str, password_hash: str, full_name: str
    ) -> dict:
        normalized = email.strip().lower()
        try:
            with self._connect() as conn:
                row = conn.execute(
                    """
                    INSERT INTO public.users (email, password_hash, full_name)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (email) DO NOTHING
                    RETURNING id, email, full_name
                    """,
                    (normalized, password_hash, full_name),
                ).fetchone()
                if row is None:
                    raise DuplicateUserError(
                        "An account with this email already exists."
                    )
                return {"id": row[0], "email": row[1], "full_name": row[2]}
        except (DuplicateUserError, StorageError):
            raise
        except Exception as exc:
            raise StorageError("Could not create user in the database.") from exc

    def get_auth_user_by_email(self, email: str) -> dict | None:
        normalized = email.strip().lower()
        try:
            with self._connect() as conn:
                row = conn.execute(
                    """
                    SELECT id, email, password_hash, full_name
                    FROM public.users
                    WHERE lower(email) = lower(%s)
                    LIMIT 1
                    """,
                    (normalized,),
                ).fetchone()
            if row is None:
                return None
            return {
                "id": row[0],
                "email": row[1],
                "password_hash": row[2],
                "full_name": row[3],
            }
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError("Could not query user from the database.") from exc

    def get_auth_user_by_id(self, user_id: str) -> dict | None:
        try:
            with self._connect() as conn:
                row = conn.execute(
                    """
                    SELECT id, email, full_name
                    FROM public.users
                    WHERE id = %s
                    LIMIT 1
                    """,
                    (user_id,),
                ).fetchone()
            if row is None:
                return None
            return {"id": row[0], "email": row[1], "full_name": row[2]}
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError("Could not query user from the database.") from exc


def create_store(settings: Settings | None = None) -> StoreProtocol:
    cfg = settings or Settings()
    dsn = cfg.database_url.get_secret_value().strip()
    if dsn:
        return PostgresStore(dsn)
    return JsonStore(cfg.resolved_store_path)


def get_user(user_id: str) -> dict:
    return create_store().get_user(user_id)


def update_interview(user_id: str, history: list[dict], profile: MasterProfile) -> None:
    create_store().update_interview(user_id, history, profile)


def save_application(
    user_id: str,
    job_id: str,
    job_data: JobInput | dict,
    tailored_cv: TailoredCV | dict,
    status: str = "ready",
) -> None:
    create_store().save_application(user_id, job_id, job_data, tailored_cv, status)
