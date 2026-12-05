"""Persistence stores: Supabase Postgres (when DATABASE_URL is set) and local UTF-8 JSON."""

import contextlib
import json
import os
import tempfile
import threading
import uuid
from collections.abc import Callable
from functools import cache
from pathlib import Path
from typing import Protocol, TypeVar, get_args

from filelock import FileLock
from pydantic import Field, ValidationError

from .core.config import BACKEND_DIR, Settings
from .schemas import (
    Application,
    HistoryMessage,
    JobInput,
    JobMatch,
    JobPosting,
    MasterProfile,
    TailoredCV,
)
from .schemas.cv import Schema
from .schemas.job import JobListing

T = TypeVar("T")


class StorageError(RuntimeError):
    pass


class DuplicateUserError(ValueError):
    pass


class JobConflictError(ValueError):
    pass


SCHEMA_PATH = BACKEND_DIR / "db" / "schema.sql"
SAMPLE_JOBS_PATH = Path(__file__).resolve().parent / "data" / "sample_jobs.json"


@cache
def _sample_jobs_cached() -> tuple[JobPosting, ...]:
    raw = json.loads(SAMPLE_JOBS_PATH.read_text(encoding="utf-8"))
    return tuple(JobPosting.model_validate(item) for item in raw)


def load_sample_jobs() -> list[JobPosting]:
    """Shared catalog jobs shipped with the backend (owner_id is always empty)."""
    return [job.model_copy(deep=True) for job in _sample_jobs_cached()]


def _job_with_match(job: JobPosting, match: JobMatch | None) -> dict:
    data = job.model_dump(mode="json")
    data["match"] = match.model_dump(mode="json") if match else None
    return data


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

    def init_schema(self) -> None: ...

    def list_jobs(self, user_id: str) -> list[dict]: ...

    def save_job(
        self, user_id: str, job: JobPosting, match: JobMatch | None = None
    ) -> dict: ...

    def save_job_matches(self, user_id: str, matches: list[JobMatch]) -> int: ...

    def save_jobs(self, user_id: str, jobs: list[dict]) -> None: ...

    def update_application(self, user_id: str, job_id: str, changes: dict) -> None: ...


class AuthAccount(Schema):
    email: str
    password_hash: str
    full_name: str = ""


class UserRecord(Schema):
    history: list[HistoryMessage] = Field(default_factory=list)
    profile: MasterProfile = Field(default_factory=MasterProfile)
    applications: dict[str, Application] = Field(default_factory=dict)
    auth: AuthAccount | None = None
    custom_jobs: dict[str, JobPosting] = Field(default_factory=dict)
    job_matches: dict[str, JobMatch] = Field(default_factory=dict)
    # Job search results cached per user (job_search / career routes).
    jobs: dict[str, JobListing] = Field(default_factory=dict)


# Internal fields that are not part of the public user/dashboard payload.
_PRIVATE_FIELDS = {"auth", "custom_jobs", "job_matches"}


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
                mode="json", exclude=_PRIVATE_FIELDS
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
        except StorageError as exc:
            if isinstance(exc.__cause__, DuplicateUserError):
                raise exc.__cause__ from None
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

    def init_schema(self) -> None:
        """The JSON store needs no schema; the catalog is read from sample_jobs.json."""

    def list_jobs(self, user_id: str) -> list[dict]:
        def read(records):
            record = records.get(user_id, UserRecord())
            owned = list(reversed(record.custom_jobs.values()))
            return [
                _job_with_match(job, record.job_matches.get(job.id))
                for job in [*owned, *load_sample_jobs()]
            ]

        return self._transaction(read, write=False)

    def save_job(
        self, user_id: str, job: JobPosting, match: JobMatch | None = None
    ) -> dict:
        owned = job.model_copy(update={"owner_id": user_id}, deep=True)
        if match is not None and match.job_id != owned.id:
            raise ValueError("Match job_id does not match the job")

        def update(records):
            taken = {sample.id for sample in load_sample_jobs()}
            for uid, other in records.items():
                if uid != user_id:
                    taken.update(other.custom_jobs)
            if owned.id in taken:
                raise JobConflictError("A job with this id already exists.")
            record = records.setdefault(user_id, UserRecord())
            record.custom_jobs[owned.id] = owned
            if match is not None:
                record.job_matches[owned.id] = match
            return _job_with_match(owned, match)

        try:
            return self._transaction(update, write=True)
        except StorageError as exc:
            if isinstance(exc.__cause__, JobConflictError):
                raise exc.__cause__ from None
            raise

    def save_job_matches(self, user_id: str, matches: list[JobMatch]) -> int:
        def update(records):
            record = records.setdefault(user_id, UserRecord())
            visible = {job.id for job in load_sample_jobs()} | set(record.custom_jobs)
            saved = 0
            for match in matches:
                if match.job_id in visible:
                    record.job_matches[match.job_id] = match
                    saved += 1
            return saved

        return self._transaction(update, write=True)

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


def _pipeline(conn):
    """Batch statements into one network round trip when the driver supports it."""
    pipeline = getattr(conn, "pipeline", None)
    return pipeline() if pipeline else contextlib.nullcontext()


def _decode_jsonb(value):
    return json.loads(value) if isinstance(value, str) else value


class PostgresStore:
    """Supabase / PostgreSQL persistence implementing the same contract as JsonStore."""

    def __init__(self, dsn: str, *, pooled: bool = False):
        self.dsn = dsn.strip()
        self.pooled = pooled
        self._pool = None
        self._pool_lock = threading.Lock()

    def _connect_kwargs(self) -> dict:
        kwargs: dict = {"connect_timeout": 10, "prepare_threshold": None}
        if "sslmode=" not in self.dsn:
            kwargs["sslmode"] = "require"
        return kwargs

    @staticmethod
    def _configure(conn) -> None:
        # A request that dies mid-transaction must not keep tables locked.
        conn.execute("SET idle_in_transaction_session_timeout = '60s'")
        conn.execute("SET statement_timeout = '30s'")
        conn.commit()

    def _get_pool(self):
        with self._pool_lock:
            if self._pool is None:
                from psycopg_pool import ConnectionPool

                self._pool = ConnectionPool(
                    self.dsn,
                    min_size=3,
                    max_size=8,
                    kwargs=self._connect_kwargs(),
                    configure=self._configure,
                    check=ConnectionPool.check_connection,
                    max_idle=300,
                    timeout=15,
                    open=True,
                )
            return self._pool

    def close(self) -> None:
        with self._pool_lock:
            if self._pool is not None:
                self._pool.close()
                self._pool = None

    def _connect(self):
        """Context manager: commits on success, rolls back on error."""
        try:
            import psycopg
        except ImportError as exc:
            raise StorageError(
                "psycopg is required when DATABASE_URL is configured."
            ) from exc
        if self.pooled:
            # Reusing connections saves ~0.5-1 s of TLS handshake per request.
            return self._get_pool().connection()
        return psycopg.connect(self.dsn, **self._connect_kwargs())

    @staticmethod
    def _ensure_user(conn, user_id: str, full_name: str = "") -> None:
        # One statement (no SELECT first): each round trip to Supabase counts.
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
            with self._connect() as conn, _pipeline(conn):
                # Pipeline: all four queries go out together, one network round trip.
                profile_cur = conn.execute(
                    "SELECT profile FROM public.master_profiles WHERE user_id = %s",
                    (user_id,),
                )
                history_cur = conn.execute(
                    """
                    SELECT role, content
                    FROM public.interview_messages
                    WHERE user_id = %s
                    ORDER BY id ASC
                    """,
                    (user_id,),
                )
                app_cur = conn.execute(
                    """
                    SELECT job_id, job_data, tailored_cv, status,
                           cover_message, cover_subject
                    FROM public.applications
                    WHERE user_id = %s
                    ORDER BY id ASC
                    """,
                    (user_id,),
                )
                job_cur = conn.execute(
                    """
                    SELECT j.id, j.title, j.company, j.description, j.platform,
                           j.location, j.apply_url, j.published_at,
                           j.description_complete, j.salary,
                           m.overall_score, m.why_it_fits, m.matched_skills
                    FROM public.job_matches m
                    JOIN public.jobs j ON j.id = m.job_id
                    WHERE m.user_id = %s AND j.source = 'search'
                    ORDER BY m.created_at DESC
                    LIMIT 250
                    """,
                    (user_id,),
                )
            profile_row = profile_cur.fetchone()
            history_rows = history_cur.fetchall()
            app_rows = app_cur.fetchall()
            job_rows = job_cur.fetchall()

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
                    cover_letter=row[4],
                    subject=row[5],
                )
                for row in app_rows
            }
            jobs = {
                row[0]: JobListing(
                    id=row[0],
                    title=row[1],
                    company=row[2],
                    description=row[3],
                    platform=row[4],
                    location=row[5],
                    apply_url=row[6],
                    published_at=row[7],
                    description_complete=row[8],
                    salary=row[9],
                    match_score=row[10],
                    match_reasoning=row[11],
                    matched_skills=_decode_jsonb(row[12]),
                )
                for row in reversed(job_rows)
            }
            return UserRecord(
                history=history,
                profile=profile,
                applications=applications,
                jobs=jobs,
            ).model_dump(mode="json", exclude=_PRIVATE_FIELDS)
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
            with self._connect() as conn, _pipeline(conn):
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
                        cover_message = '',
                        cover_subject = '',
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
                profile = MasterProfile(email=normalized, full_name=full_name)
                conn.execute(
                    """
                    INSERT INTO public.master_profiles (user_id, profile, is_complete)
                    VALUES (%s, %s::jsonb, false)
                    ON CONFLICT (user_id) DO NOTHING
                    """,
                    (row[0], json.dumps(profile.model_dump(mode="json"))),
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

    _JOB_COLUMNS = (
        "id, title, company, location, work_mode, level, platform, salary, "
        "apply_url, apply_email, description, requirements, required_skills, "
        "owner_id, source"
    )

    @staticmethod
    def _job_params(job: JobPosting) -> tuple:
        return (
            job.id,
            job.title,
            job.company,
            job.location,
            job.work_mode,
            job.level,
            job.platform,
            job.salary,
            job.apply_url,
            job.apply_email,
            job.description,
            json.dumps(job.requirements, ensure_ascii=False),
            json.dumps(job.required_skills, ensure_ascii=False),
            job.owner_id,
            "user" if job.owner_id else "catalog",
        )

    @staticmethod
    def _match_params(user_id: str, match: JobMatch) -> tuple:
        return (
            user_id,
            match.job_id,
            match.overall_score,
            match.skills_score,
            match.experience_score,
            match.role_fit_score,
            json.dumps(match.matched_skills, ensure_ascii=False),
            json.dumps(match.missing_skills, ensure_ascii=False),
            match.why_it_fits,
        )

    _UPSERT_MATCH = """
        INSERT INTO public.job_matches
            (user_id, job_id, overall_score, skills_score, experience_score,
             role_fit_score, matched_skills, missing_skills, why_it_fits)
        SELECT %s, j.id, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s
        FROM public.jobs j
        WHERE j.id = %s AND (j.owner_id IS NULL OR j.owner_id = %s)
        ON CONFLICT (user_id, job_id) DO UPDATE SET
            overall_score = EXCLUDED.overall_score,
            skills_score = EXCLUDED.skills_score,
            experience_score = EXCLUDED.experience_score,
            role_fit_score = EXCLUDED.role_fit_score,
            matched_skills = EXCLUDED.matched_skills,
            missing_skills = EXCLUDED.missing_skills,
            why_it_fits = EXCLUDED.why_it_fits,
            created_at = now()
    """

    def _upsert_match(self, conn, user_id: str, match: JobMatch) -> int:
        uid, job_id, *values = self._match_params(user_id, match)
        cursor = conn.execute(self._UPSERT_MATCH, (uid, *values, job_id, user_id))
        return cursor.rowcount

    _EXPECTED_JOB_COLUMNS = {
        "owner_id",
        "required_skills",
        "source",
        "published_at",
        "description_complete",
    }

    def _schema_current(self, conn) -> bool:
        columns = {
            row[0]
            for row in conn.execute(
                """
                SELECT column_name FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'jobs'
                """
            ).fetchall()
        }
        rls_off = conn.execute(
            """
            SELECT count(*) FROM pg_class
            WHERE relnamespace = 'public'::regnamespace AND relkind = 'r'
              AND relname IN ('users', 'master_profiles', 'interview_messages',
                              'jobs', 'job_matches', 'applications')
              AND NOT relrowsecurity
            """
        ).fetchone()[0]
        return self._EXPECTED_JOB_COLUMNS <= columns and rls_off == 0

    def init_schema(self) -> None:
        """Apply db/schema.sql (idempotent) and add missing catalog jobs."""
        try:
            with self._connect() as conn:
                # Never queue behind another session's lock: that would block
                # every request touching these tables until it is released.
                conn.execute("SET LOCAL lock_timeout = '5s'")
                if not self._schema_current(conn):
                    conn.execute(SCHEMA_PATH.read_text(encoding="utf-8"))
                with conn.cursor() as cur:
                    cur.executemany(
                        f"""
                        INSERT INTO public.jobs ({self._JOB_COLUMNS})
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                                %s::jsonb, %s::jsonb, %s, %s)
                        ON CONFLICT (id) DO NOTHING
                        """,
                        [self._job_params(job) for job in load_sample_jobs()],
                    )
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError("Could not initialize the database schema.") from exc

    def list_jobs(self, user_id: str) -> list[dict]:
        try:
            with self._connect() as conn:
                rows = conn.execute(
                    """
                    SELECT j.id, j.title, j.company, j.location, j.work_mode, j.level,
                           j.platform, j.salary, j.apply_url, j.apply_email,
                           j.description, j.requirements, j.required_skills,
                           j.owner_id, m.job_id IS NOT NULL,
                           m.overall_score, m.skills_score, m.experience_score,
                           m.role_fit_score, m.matched_skills, m.missing_skills,
                           m.why_it_fits
                    FROM public.jobs j
                    LEFT JOIN public.job_matches m
                        ON m.job_id = j.id AND m.user_id = %s
                    WHERE j.owner_id IS NULL OR j.owner_id = %s
                    ORDER BY (j.owner_id IS NULL), j.created_at DESC, j.id
                    """,
                    (user_id, user_id),
                ).fetchall()
            result = []
            for row in rows:
                job = JobPosting(
                    id=row[0],
                    title=row[1],
                    company=row[2],
                    location=row[3],
                    work_mode=row[4],
                    level=row[5],
                    platform=row[6],
                    salary=row[7],
                    apply_url=row[8],
                    apply_email=row[9],
                    description=row[10],
                    requirements=_decode_jsonb(row[11]),
                    required_skills=_decode_jsonb(row[12]),
                    owner_id=row[13],
                )
                match = (
                    JobMatch(
                        job_id=row[0],
                        overall_score=row[15],
                        skills_score=row[16],
                        experience_score=row[17],
                        role_fit_score=row[18],
                        matched_skills=_decode_jsonb(row[19]),
                        missing_skills=_decode_jsonb(row[20]),
                        why_it_fits=row[21],
                    )
                    if row[14]
                    else None
                )
                result.append(_job_with_match(job, match))
            return result
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError("Could not read jobs from the database.") from exc

    def save_job(
        self, user_id: str, job: JobPosting, match: JobMatch | None = None
    ) -> dict:
        owned = job.model_copy(update={"owner_id": user_id}, deep=True)
        if match is not None and match.job_id != owned.id:
            raise ValueError("Match job_id does not match the job")
        try:
            with self._connect() as conn:
                self._ensure_user(conn, user_id)
                row = conn.execute(
                    f"""
                    INSERT INTO public.jobs ({self._JOB_COLUMNS})
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                            %s::jsonb, %s::jsonb, %s, %s)
                    ON CONFLICT (id) DO UPDATE SET
                        title = EXCLUDED.title,
                        company = EXCLUDED.company,
                        location = EXCLUDED.location,
                        work_mode = EXCLUDED.work_mode,
                        level = EXCLUDED.level,
                        platform = EXCLUDED.platform,
                        salary = EXCLUDED.salary,
                        apply_url = EXCLUDED.apply_url,
                        apply_email = EXCLUDED.apply_email,
                        description = EXCLUDED.description,
                        requirements = EXCLUDED.requirements,
                        required_skills = EXCLUDED.required_skills
                    WHERE public.jobs.owner_id = EXCLUDED.owner_id
                    RETURNING id
                    """,
                    self._job_params(owned),
                ).fetchone()
                if row is None:
                    raise JobConflictError("A job with this id already exists.")
                if match is not None:
                    self._upsert_match(conn, user_id, match)
            return _job_with_match(owned, match)
        except (JobConflictError, StorageError):
            raise
        except Exception as exc:
            raise StorageError("Could not save the job to the database.") from exc

    def save_job_matches(self, user_id: str, matches: list[JobMatch]) -> int:
        if not matches:
            return 0
        try:
            with self._connect() as conn:
                self._ensure_user(conn, user_id)
                return sum(self._upsert_match(conn, user_id, m) for m in matches)
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError("Could not save job matches to the database.") from exc

    def save_jobs(self, user_id: str, jobs: list[dict]) -> None:
        """Store job search results as shared 'search' jobs plus this user's scores."""
        listings = [JobListing.model_validate(item) for item in jobs]
        if not listings:
            return
        try:
            with self._connect() as conn:
                self._ensure_user(conn, user_id)
                for job in listings:
                    conn.execute(
                        """
                        INSERT INTO public.jobs
                            (id, title, company, description, platform, location,
                             apply_url, published_at, description_complete, salary,
                             source)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'search')
                        ON CONFLICT (id) DO UPDATE SET
                            title = EXCLUDED.title,
                            company = EXCLUDED.company,
                            description = CASE
                                WHEN EXCLUDED.description_complete
                                  OR NOT public.jobs.description_complete
                                THEN EXCLUDED.description
                                ELSE public.jobs.description END,
                            description_complete = public.jobs.description_complete
                                OR EXCLUDED.description_complete,
                            platform = EXCLUDED.platform,
                            location = EXCLUDED.location,
                            apply_url = EXCLUDED.apply_url,
                            published_at = EXCLUDED.published_at,
                            salary = EXCLUDED.salary
                        WHERE public.jobs.source = 'search'
                        """,
                        (
                            job.id,
                            job.title,
                            job.company,
                            job.description,
                            job.platform,
                            job.location,
                            job.apply_url,
                            job.published_at,
                            job.description_complete,
                            job.salary,
                        ),
                    )
                    self._upsert_match(
                        conn,
                        user_id,
                        JobMatch(
                            job_id=job.id,
                            overall_score=job.match_score,
                            matched_skills=job.matched_skills,
                            why_it_fits=job.match_reasoning,
                        ),
                    )
        except StorageError:
            raise
        except Exception as exc:
            raise StorageError("Could not save job search results.") from exc

    _APPLICATION_COLUMNS = {
        "status": "status",
        "cover_letter": "cover_message",
        "subject": "cover_subject",
    }

    def update_application(self, user_id: str, job_id: str, changes: dict) -> None:
        unknown = set(changes) - set(self._APPLICATION_COLUMNS)
        if unknown:
            raise ValueError(f"Unsupported application fields: {sorted(unknown)}")
        allowed = get_args(Application.model_fields["status"].annotation)
        if "status" in changes and changes["status"] not in allowed:
            raise ValueError(f"Unsupported application status: {changes['status']}")
        if not changes:
            return
        assignments = ", ".join(
            f"{self._APPLICATION_COLUMNS[key]} = %s" for key in changes
        )
        try:
            with self._connect() as conn:
                cursor = conn.execute(
                    f"UPDATE public.applications SET {assignments}, updated_at = now() "
                    "WHERE user_id = %s AND job_id = %s",
                    (*changes.values(), user_id, job_id),
                )
                if cursor.rowcount == 0:
                    raise KeyError(job_id)
        except (KeyError, StorageError):
            raise
        except Exception as exc:
            raise StorageError("Could not update the application.") from exc


def create_store(settings: Settings | None = None) -> StoreProtocol:
    cfg = settings or Settings()
    dsn = cfg.database_url.get_secret_value().strip()
    if dsn:
        return PostgresStore(dsn, pooled=True)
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
