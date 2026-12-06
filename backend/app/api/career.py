"""Career onboarding, Romanian sources, PDF previews and personal application packs."""

import asyncio
import re
from typing import Literal
from urllib.parse import quote

from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import Field

from .. import agents
from ..schemas import MasterProfile
from ..schemas.cv import (
    InterviewStartRequest,
    OnboardingState,
    Schema,
    SectionAnswerRequest,
    UserID,
)
from ..schemas.job import JobListing, JobSearchRequest, JobSearchResponse
from ..services.interview_plan import (
    OPTIONAL,
    confirm_section,
    next_section,
    progress_state,
)
from ..services.job_search import hydrate_job, search_jobs
from ..services.pdf_generator import create_cv_pdf
from ..services.profiles import missing_fields, normalize_profile


class ApplicationRequest(Schema):
    user_id: UserID = "demo_user"
    job_id: str = Field(min_length=1, max_length=256)


class SubmitRequest(ApplicationRequest):
    # "fill": complete the form and let the user press Send in the window.
    mode: Literal["submit", "fill"] = "submit"


class PlatformLoginRequest(Schema):
    platform: Literal["hipo", "ejobs"]


class ApplicationStatusRequest(ApplicationRequest):
    status: Literal["ready", "applied", "interview", "rejected"]


def onboarding_state(user):
    profile = MasterProfile.model_validate(user["profile"])
    progress = progress_state(profile)
    missing = [
        step["key"] for step in progress["steps"] if step["status"] != "completed"
    ]
    return {
        "profile": profile.model_dump(),
        "history": user["history"],
        "missing_fields": missing,
        "ready_for_search": progress["percent"] == 100 and not missing_fields(profile),
        "progress": progress,
    }


def imported_cv_summary(profile: MasterProfile) -> str:
    """Tell the person what was read from their CV before asking for the rest."""
    work = sum(item.kind == "work" for item in profile.experience)
    projects = sum(item.kind == "project" for item in profile.experience)
    parts = []
    if work:
        parts.append(f"{work} " + ("experiență" if work == 1 else "experiențe"))
    if projects:
        parts.append(f"{projects} " + ("proiect" if projects == 1 else "proiecte"))
    if profile.skills:
        parts.append(f"{len(profile.skills)} competențe")
    if profile.education:
        parts.append("studiile")
    if not parts:
        return ""
    return (
        "Am citit CV-ul tău și am preluat "
        + ", ".join(parts)
        + ". Verifică datele și completăm doar ce lipsește.\n\n"
    )


def build_career_router(*, store, user_lock, ai_options, applier=lambda: None):
    router = APIRouter(tags=["Career journey"])

    @router.post("/api/onboarding/start", response_model=OnboardingState)
    async def start(body: InterviewStartRequest):
        async with user_lock(body.user_id):
            user = await asyncio.to_thread(store.get_user, body.user_id)
            profile = MasterProfile.model_validate(user["profile"])
            if not profile.full_name and body.full_name.strip():
                profile.full_name = body.full_name.strip()
            if not profile.email and body.email.strip():
                profile.email = body.email.strip()
            history = user["history"]
            if not history or profile.interview_plan_version < 1:
                question = await agents.opening_question(profile, **ai_options())
                if not history:
                    question = imported_cv_summary(profile) + question
                history = [*history, {"role": "assistant", "content": question}]
                profile.interview_plan_version = 1
                await asyncio.to_thread(
                    store.update_interview, body.user_id, history, profile
                )
            return onboarding_state(
                {**user, "profile": profile.model_dump(), "history": history}
            )

    @router.post("/api/onboarding/section", response_model=OnboardingState)
    async def section_answer(body: SectionAnswerRequest):
        async with user_lock(body.user_id):
            user = await asyncio.to_thread(store.get_user, body.user_id)
            profile = MasterProfile.model_validate(user["profile"])
            active = next_section(profile)
            if body.section != active:
                raise HTTPException(
                    409,
                    detail={
                        "message": "Această secțiune s-a schimbat. Reîncarcă profilul și continuă pasul curent."
                    },
                )
            if body.action in {"none", "skip"}:
                allowed = body.section in OPTIONAL or (
                    body.section == "experience" and body.action == "none"
                )
                if not allowed:
                    raise HTTPException(
                        422,
                        detail={
                            "message": "Această secțiune are nevoie de informațiile de bază pentru CV."
                        },
                    )
                confirm_section(
                    profile,
                    body.section,
                    "none" if body.action == "none" else "skipped",
                )
                user_text = (
                    "Nu am experiență profesională încă."
                    if body.section == "experience"
                    else "Nu am proiecte relevante."
                    if body.section == "projects"
                    else "Nu am făcut voluntariat."
                    if body.section == "volunteering"
                    else "Prefer să omit această secțiune."
                )
            elif body.section == "contact":
                email = body.email.strip()
                phone = body.phone.strip()
                name = body.full_name.strip()
                if not name or not (email or phone):
                    raise HTTPException(
                        422,
                        detail={
                            "message": "Completează numele și cel puțin un mod de contact: email sau telefon."
                        },
                    )
                if email and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
                    raise HTTPException(
                        422, detail={"message": "Adresa de email nu pare validă."}
                    )
                if phone and not (
                    7 <= len(re.sub(r"\D", "", phone)) <= 15
                    and re.fullmatch(r"[+0-9() .-]+", phone)
                ):
                    raise HTTPException(
                        422,
                        detail={
                            "message": "Verifică numărul de telefon (de exemplu +40 7xx xxx xxx)."
                        },
                    )
                profile.full_name = name
                profile.email = email
                profile.phone = phone
                confirm_section(profile, "contact", "confirmed")
                user_text = "Date de contact confirmate: " + "; ".join(
                    value for value in [name, email, phone] if value
                )
            elif body.section == "direction":
                if not body.target_role.strip() or not body.location.strip():
                    raise HTTPException(
                        422,
                        detail={
                            "message": "Completează rolul dorit și orașul/zona de lucru."
                        },
                    )
                profile.target_roles = list(
                    dict.fromkeys([body.target_role.strip(), *profile.target_roles])
                )
                profile.location_preference = body.location.strip()
                profile.work_mode = body.work_mode.strip()
                confirm_section(profile, "direction", "confirmed")
                user_text = f"Îmi doresc rolul de {body.target_role.strip()} în {body.location.strip()}. Preferință: {body.work_mode.strip() or 'nespecificată'}."
            elif body.section == "skills":
                if not body.skills:
                    raise HTTPException(
                        422,
                        detail={
                            "message": "Confirmă cel puțin o competență pe care o ai în realitate."
                        },
                    )
                profile.skills = list(dict.fromkeys(body.skills))
                if "languages" in body.model_fields_set:
                    profile.languages = list(dict.fromkeys(body.languages))
                confirm_section(profile, "skills", "confirmed")
                user_text = "Confirm următoarele competențe: " + ", ".join(body.skills)
            else:
                raise HTTPException(
                    422,
                    detail={
                        "message": "Răspunde agentului în conversație pentru această secțiune."
                    },
                )
            profile = normalize_profile(profile)
            history = [
                *user["history"],
                {"role": "user", "content": user_text},
                {"role": "assistant", "content": progress_state(profile)["question"]},
            ]
            await asyncio.to_thread(
                store.update_interview, body.user_id, history, profile
            )
            return onboarding_state(
                {"profile": profile.model_dump(), "history": history}
            )

    @router.post("/api/cv/prepare", response_model=OnboardingState)
    async def prepare(body: InterviewStartRequest):
        async with user_lock(body.user_id):
            user = await asyncio.to_thread(store.get_user, body.user_id)
            profile = MasterProfile.model_validate(user["profile"])
            if progress_state(profile)["percent"] != 100:
                raise HTTPException(
                    409,
                    detail={
                        "message": "Mai avem secțiuni de confirmat înainte de finalizarea CV-ului. Poți vedea oricând previzualizarea."
                    },
                )
            profile = await agents.prepare_master_profile(profile, **ai_options())
            await asyncio.to_thread(
                store.update_interview, body.user_id, user["history"], profile
            )
            return onboarding_state(
                {"profile": profile.model_dump(), "history": user["history"]}
            )

    @router.post("/api/jobs/search", response_model=JobSearchResponse)
    async def search(body: JobSearchRequest):
        user = await asyncio.to_thread(store.get_user, body.user_id)
        profile = MasterProfile.model_validate(user["profile"])
        if not (body.query.strip() or profile.target_roles):
            raise HTTPException(
                409,
                detail={
                    "code": "target_role_missing",
                    "message": "Spune-i agentului ce fel de muncă îți dorești înainte de căutare.",
                },
            )
        result = await search_jobs(profile, body.query, body.location, body.platforms)
        await asyncio.to_thread(store.save_jobs, body.user_id, result["jobs"])
        return result

    @router.get("/api/jobs/details/{job_id}")
    async def details(job_id: str, user_id: UserID = "demo_user"):
        user = await asyncio.to_thread(store.get_user, user_id)
        raw = user["jobs"].get(job_id)
        if not raw:
            raise HTTPException(
                404,
                detail={
                    "message": "Anunțul nu mai este în căutarea salvată. Caută din nou."
                },
            )
        job = await hydrate_job(JobListing.model_validate(raw))
        await asyncio.to_thread(store.save_jobs, user_id, [job.model_dump()])
        return job

    @router.get(
        "/api/cv/{user_id}/pdf",
        response_class=Response,
        responses={200: {"content": {"application/pdf": {}}}},
    )
    async def pdf(
        user_id: UserID,
        template: Literal["modern", "classic"] = "modern",
        job_id: str | None = None,
        download: bool = False,
    ):
        user = await asyncio.to_thread(store.get_user, user_id)
        profile = MasterProfile.model_validate(user["profile"])
        tailored = None
        if job_id:
            from ..schemas import Application

            raw = user["applications"].get(job_id)
            if not raw:
                raise HTTPException(
                    404,
                    detail={"message": "CV-ul personalizat nu a fost încă generat."},
                )
            tailored = Application.model_validate(raw).tailored_cv
        data = await asyncio.to_thread(create_cv_pdf, profile, tailored, template)
        filename = (
            "CV_"
            + re.sub(r"[^\w-]+", "_", profile.full_name or "Profil")
            + ("_personalizat" if job_id else "")
            + ".pdf"
        )
        return Response(
            data,
            media_type="application/pdf",
            headers={
                "Content-Disposition": ("attachment" if download else "inline")
                + "; filename*=UTF-8''"
                + quote(filename),
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
            },
        )

    @router.post("/api/applications/draft")
    async def draft(body: ApplicationRequest):
        async with user_lock(body.user_id):
            user = await asyncio.to_thread(store.get_user, body.user_id)
            from ..schemas import Application

            raw = user["applications"].get(body.job_id)
            if not raw:
                raise HTTPException(
                    404,
                    detail={
                        "message": "Personalizează mai întâi CV-ul pentru acest anunț."
                    },
                )
            application = Application.model_validate(raw)
            if not application.cover_letter:
                result = await agents.draft_application(
                    MasterProfile.model_validate(user["profile"]),
                    application.job_data,
                    **ai_options(),
                )
                await asyncio.to_thread(
                    store.update_application,
                    body.user_id,
                    body.job_id,
                    {"cover_letter": result.message, "subject": result.subject},
                )
                application.cover_letter = result.message
                application.subject = result.subject
            return application

    @router.post("/api/applications/submit")
    async def submit(body: SubmitRequest):
        """Open the job site and send the prepared CV + message (see auto_submit)."""
        from ..schemas import Application
        from ..services.auto_submit import Applicant

        browser = applier()
        if browser is None:
            raise HTTPException(
                503,
                detail={
                    "message": "Aplicarea automată nu este activă pe acest server."
                },
            )
        user = await asyncio.to_thread(store.get_user, body.user_id)
        raw = user["applications"].get(body.job_id)
        if not raw:
            raise HTTPException(
                404,
                detail={
                    "message": "Personalizează mai întâi CV-ul pentru acest anunț."
                },
            )
        application = Application.model_validate(raw)
        if application.status != "ready":
            return {
                "status": "submitted",
                "message": "Candidatura este deja trimisă.",
                "url": "",
            }
        if not application.cover_letter:
            raise HTTPException(
                409, detail={"message": "Pregătește întâi mesajul de candidatură."}
            )
        url = application.job_data.apply_url
        if not url:
            raise HTTPException(
                409, detail={"message": "Anunțul nu are o pagină de aplicare."}
            )
        profile = MasterProfile.model_validate(user["profile"])
        pdf = await asyncio.to_thread(
            create_cv_pdf, profile, application.tailored_cv, "modern"
        )
        applicant = Applicant(
            full_name=profile.full_name,
            email=profile.email,
            phone=profile.phone,
            message=application.cover_letter,
            subject=application.subject,
            pdf=pdf,
            pdf_name="CV_"
            + re.sub(r"[^\w-]+", "_", profile.full_name or "Candidat")
            + ".pdf",
        )
        result = await browser.submit(url, applicant, dry_run=body.mode == "fill")
        if result.status == "submitted":
            await asyncio.to_thread(
                store.update_application,
                body.user_id,
                body.job_id,
                {"status": "applied"},
            )
        return result.as_dict()

    @router.post("/api/automation/login")
    async def platform_login(body: PlatformLoginRequest):
        browser = applier()
        if browser is None:
            raise HTTPException(
                503,
                detail={
                    "message": "Aplicarea automată nu este activă pe acest server."
                },
            )
        return (await browser.open_login(body.platform)).as_dict()

    @router.patch("/api/applications/status")
    async def status(body: ApplicationStatusRequest):
        try:
            await asyncio.to_thread(
                store.update_application,
                body.user_id,
                body.job_id,
                {"status": body.status},
            )
        except KeyError:
            raise HTTPException(
                404, detail={"message": "Aplicarea nu a fost găsită."}
            ) from None
        return {"job_id": body.job_id, "status": body.status}

    return router
