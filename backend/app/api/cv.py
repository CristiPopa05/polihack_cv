"""Three entry paths into the same profile: pasted text, file upload, or JSON."""

import asyncio
from collections.abc import Callable
from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, UploadFile

from ..schemas import (
    CVImportOptions,
    CVImportRequest,
    CVImportResponse,
    MasterProfile,
    ProfileSaveRequest,
)
from ..schemas.cv import NonEmpty, UserID
from ..services.cv_parser import (
    MAX_UPLOAD_BYTES,
    CVImportError,
    extract_cv_text,
    parse_cv_text,
)
from ..services.profiles import merge_profile, missing_fields
from ..storage import StoreProtocol


def build_cv_router(
    *,
    store: StoreProtocol,
    user_lock: Callable[[str], asyncio.Lock],
    ai_options: Callable[[], dict],
) -> APIRouter:
    router = APIRouter(prefix="/api/cv", tags=["Existing CV"])

    def result(profile: MasterProfile, source: str) -> CVImportResponse:
        missing = missing_fields(profile)
        warnings = (
            ["Review extracted facts before using the profile for applications."]
            if source != "json"
            else []
        )
        if missing:
            warnings.append(
                "Complete the missing fields in the JSON profile or continue via /api/interview before tailoring."
            )
        return CVImportResponse(
            profile=profile, source=source, missing_fields=missing, warnings=warnings
        )

    async def import_text(
        text: str, options: CVImportOptions, source: str
    ) -> CVImportResponse:
        # Extraction is independent of the current profile. Hold the user lock
        # only while reading/merging/saving, so interviews remain responsive.
        extracted = await parse_cv_text(text, **ai_options())
        extracted = merge_profile(
            extracted,
            MasterProfile(
                target_roles=options.target_roles,
                location_preference=options.location_preference,
                salary_expectation=options.salary_expectation,
            ),
        )
        async with user_lock(options.user_id):
            user = await asyncio.to_thread(store.get_user, options.user_id)
            current = (
                MasterProfile.model_validate(user["profile"])
                if options.mode == "merge"
                else MasterProfile()
            )
            profile = merge_profile(current, extracted)
            profile.writing_samples = list(
                dict.fromkeys([*current.writing_samples, *extracted.writing_samples])
            )[-8:]
            history = user["history"] if options.mode == "merge" else []
            await asyncio.to_thread(
                store.update_interview, options.user_id, history, profile
            )
        return result(profile, source)

    @router.post(
        "/import",
        response_model=CVImportResponse,
        summary="Import pasted CV text into the master profile",
    )
    async def import_cv(body: CVImportRequest) -> CVImportResponse:
        return await import_text(body.cv_text, body, "text")

    @router.post(
        "/upload",
        response_model=CVImportResponse,
        summary="Upload an existing PDF, DOCX or TXT CV (maximum 5 MiB)",
    )
    async def upload_cv(
        file: Annotated[
            UploadFile, File(description="PDF with a text layer, DOCX, or UTF-8 TXT")
        ],
        user_id: Annotated[UserID, Form()] = "demo_user",
        mode: Annotated[Literal["merge", "replace"], Form()] = "merge",
        target_roles: Annotated[list[NonEmpty], Form(max_length=20)] = [],
        location_preference: Annotated[str, Form(max_length=1000)] = "",
        salary_expectation: Annotated[str, Form(max_length=1000)] = "",
    ) -> CVImportResponse:
        try:
            data = await file.read(MAX_UPLOAD_BYTES + 1)
            filename = file.filename or ""
        finally:
            await file.close()
        if len(data) > MAX_UPLOAD_BYTES:
            raise CVImportError(
                "cv_file_too_large", "CV files must not exceed 5 MiB.", 413
            )
        text, source = await asyncio.to_thread(extract_cv_text, filename, data)
        options = CVImportOptions(
            user_id=user_id,
            mode=mode,
            target_roles=target_roles,
            location_preference=location_preference,
            salary_expectation=salary_expectation,
        )
        return await import_text(text, options, source)

    @router.put(
        "/profile",
        response_model=CVImportResponse,
        summary="Save a complete structured profile without calling AI",
    )
    async def save_profile(body: ProfileSaveRequest) -> CVImportResponse:
        # PUT intentionally replaces the profile. Reset old interview history so
        # subsequent extraction cannot reintroduce manually removed facts.
        profile = merge_profile(MasterProfile(), body.profile)
        profile.writing_samples = body.profile.writing_samples[-8:]
        profile.reviewed_sections = body.profile.reviewed_sections[:]
        profile.section_outcomes = dict(body.profile.section_outcomes)
        profile.interview_plan_version = body.profile.interview_plan_version
        async with user_lock(body.user_id):
            await asyncio.to_thread(store.update_interview, body.user_id, [], profile)
        return result(profile, "json")

    return router
