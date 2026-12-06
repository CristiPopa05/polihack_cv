"""Run from backend/: uvicorn app.main:app --reload"""

import asyncio
import logging
from contextlib import asynccontextmanager
from weakref import WeakValueDictionary

import anthropic
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import agents
from .api.auth import build_auth_router
from .api.career import build_career_router, onboarding_state
from .api.cv import build_cv_router
from .api.jobs import build_jobs_router
from .core.config import BACKEND_DIR, Settings
from .schemas import (
    ChatRequest,
    DashboardResponse,
    FormAnswersResponse,
    FormQuestionsRequest,
    JobInput,
    MasterProfile,
    TailoredCV,
)
from .schemas.cv import InterviewResponse
from .schemas.job import JobListing
from .services.auto_submit import BrowserApplier
from .services.cv_parser import CVImportError
from .services.job_search import hydrate_job
from .services.llm_client import AIOutputError, AIUnavailable
from .services.profiles import missing_fields
from .storage import StorageError, StoreProtocol, create_store

logger = logging.getLogger(__name__)


def create_app(
    settings: Settings | None = None, store: StoreProtocol | None = None
) -> FastAPI:
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        try:
            await asyncio.to_thread(app.state.store.init_schema)
        except StorageError:
            # Keep serving: requests will report storage_unavailable until fixed.
            logger.exception("Database schema initialization failed")
        try:
            if settings.anthropic_api_key.get_secret_value().strip():
                async with anthropic.AsyncAnthropic(
                    api_key=settings.anthropic_api_key.get_secret_value(),
                    timeout=settings.ai_timeout_seconds,
                    max_retries=1,
                ) as client:
                    app.state.ai_client = client
                    yield
            else:
                app.state.ai_client = None
                yield
        finally:
            await app.state.applier.close()
            close = getattr(app.state.store, "close", None)
            if close:
                await asyncio.to_thread(close)

    app = FastAPI(
        title="AI Job Hunter API",
        version="1.0.0",
        lifespan=lifespan,
        description="Interview → master profile → source-grounded job CV → application answers. "
        "Accounts, profiles, jobs and applications persist in Supabase when DATABASE_URL is set.",
    )
    app.state.settings = settings
    app.state.store = store or create_store(settings)
    app.state.ai_client = None
    profile_dir = settings.auto_apply_profile_dir
    app.state.applier = BrowserApplier(
        profile_dir if profile_dir.is_absolute() else BACKEND_DIR / profile_dir,
        channel=settings.auto_apply_browser_channel or None,
        headless=settings.auto_apply_headless,
        wait_for_user_s=settings.auto_apply_wait_seconds,
    )
    # Lock survives for as long as a request holds a reference; idle users do not
    # accumulate locks. One worker serializes interview turns for each user.
    app.state.user_locks = WeakValueDictionary()

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_methods=["*"],
        allow_headers=["*"],
        allow_credentials=False,
    )

    def user_lock(user_id: str) -> asyncio.Lock:
        lock = app.state.user_locks.get(user_id)
        if lock is None:
            lock = asyncio.Lock()
            app.state.user_locks[user_id] = lock
        return lock

    def ai_options() -> dict:
        return {"settings": settings, "client": app.state.ai_client}

    def error(status: int, code: str, message: str) -> JSONResponse:
        return JSONResponse(
            status_code=status, content={"detail": {"code": code, "message": message}}
        )

    app.include_router(build_auth_router(store=app.state.store, settings=settings))
    app.include_router(build_jobs_router(store=app.state.store))
    app.include_router(
        build_cv_router(
            store=app.state.store, user_lock=user_lock, ai_options=ai_options
        )
    )

    app.include_router(
        build_career_router(
            store=app.state.store,
            user_lock=user_lock,
            ai_options=ai_options,
            applier=lambda: app.state.applier if settings.auto_apply_enabled else None,
        )
    )

    @app.exception_handler(CVImportError)
    async def cv_import_error(_request: Request, exc: CVImportError):
        return error(exc.status_code, exc.code, str(exc))

    @app.exception_handler(AIUnavailable)
    async def unavailable(_request: Request, exc: AIUnavailable):
        return error(503, "ai_not_configured", str(exc))

    @app.exception_handler(AIOutputError)
    async def invalid_output(_request: Request, exc: AIOutputError):
        return error(502, "invalid_ai_output", str(exc))

    @app.exception_handler(anthropic.APIError)
    async def provider_error(_request: Request, exc: anthropic.APIError):
        if isinstance(exc, anthropic.RateLimitError):
            return error(
                503, "ai_rate_limited", "AI provider is busy. Please retry later."
            )
        if isinstance(exc, (anthropic.APITimeoutError, anthropic.APIConnectionError)):
            return error(
                503, "ai_unavailable", "AI provider could not be reached. Please retry."
            )
        if isinstance(exc, anthropic.AuthenticationError):
            return error(
                503, "ai_configuration_error", "Check the server's Anthropic API key."
            )
        return error(
            502,
            "ai_provider_error",
            "AI provider rejected the request. Check server model/access configuration.",
        )

    @app.exception_handler(StorageError)
    async def storage_error(_request: Request, _exc: StorageError):
        return error(
            503,
            "storage_unavailable",
            "Data could not be read or saved. Check DATABASE_URL / the store file.",
        )

    @app.get("/health", tags=["System"])
    @app.get("/api/health", tags=["System"], include_in_schema=False)
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/api/interview", response_model=InterviewResponse, tags=["Interview"])
    async def interview(body: ChatRequest) -> dict:
        async with user_lock(body.user_id):
            user = await asyncio.to_thread(app.state.store.get_user, body.user_id)
            history = [*user["history"], {"role": "user", "content": body.message}]
            reply, profile = await agents.run_interview_step(
                history, MasterProfile.model_validate(user["profile"]), **ai_options()
            )
            history.append({"role": "assistant", "content": reply})
            await asyncio.to_thread(
                app.state.store.update_interview, body.user_id, history, profile
            )
        state = onboarding_state({"profile": profile.model_dump(), "history": history})
        return {
            "agent_reply": reply,
            "profile": profile.model_dump(),
            "history": history,
            "ready_for_search": state["ready_for_search"],
            "missing_fields": state["missing_fields"],
            "progress": state["progress"],
        }

    @app.post("/api/tailor-job", response_model=TailoredCV, tags=["Jobs"])
    async def tailor_job(body: JobInput):
        async with user_lock(body.user_id):
            user = await asyncio.to_thread(app.state.store.get_user, body.user_id)
            profile = MasterProfile.model_validate(user["profile"])
            if missing_fields(profile):
                return error(
                    409,
                    "profile_incomplete",
                    "Complete target roles, skills and one experience/project first.",
                )
            cached = user.get("jobs", {}).get(body.job_id)
            if cached:
                listing = await hydrate_job(JobListing.model_validate(cached))
                await asyncio.to_thread(
                    app.state.store.save_jobs, body.user_id, [listing.model_dump()]
                )
                if not listing.description_complete:
                    return error(
                        409,
                        "job_description_unavailable",
                        "Platforma nu a furnizat descrierea completă. Deschide anunțul original; nu generăm un CV pe baza unui titlu incomplet.",
                    )
                body = body.model_copy(
                    update={
                        "description": listing.description,
                        "company": listing.company,
                        "title": listing.title,
                        "platform": listing.platform,
                        "location": listing.location,
                        "apply_url": listing.apply_url,
                    }
                )
            cv = await agents.tailor_cv_for_job(profile, body, **ai_options())
            await asyncio.to_thread(
                app.state.store.save_application,
                body.user_id,
                body.job_id,
                body,
                cv,
                "ready",
            )
        return cv

    @app.post(
        "/api/answer-questions",
        response_model=FormAnswersResponse,
        tags=["Applications"],
    )
    async def answer_questions(body: FormQuestionsRequest) -> FormAnswersResponse:
        user = await asyncio.to_thread(app.state.store.get_user, body.user_id)
        answers = await agents.answer_application_questions(
            MasterProfile.model_validate(user["profile"]),
            body.questions,
            **ai_options(),
        )
        return FormAnswersResponse(answers=answers)

    @app.get(
        "/api/dashboard/{user_id}", response_model=DashboardResponse, tags=["Dashboard"]
    )
    async def dashboard(user_id: str):
        if not user_id.strip() or len(user_id) > 128:
            return error(
                422, "invalid_user_id", "user_id must contain 1–128 characters."
            )
        user = await asyncio.to_thread(app.state.store.get_user, user_id)
        return DashboardResponse(
            profile=user["profile"], applications=user["applications"]
        )

    return app


app = create_app()
