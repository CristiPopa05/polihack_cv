"""Job catalog, jobs a user adds, and per-user match scores (jobs / job_matches tables)."""

import asyncio
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from ..schemas import (
    JobCreateRequest,
    JobListResponse,
    JobMatchesSaveRequest,
    JobWithMatch,
)
from ..schemas.cv import UserID
from ..storage import JobConflictError, StoreProtocol


def build_jobs_router(*, store: StoreProtocol) -> APIRouter:
    router = APIRouter(prefix="/api/jobs", tags=["Jobs"])

    @router.get("", response_model=JobListResponse)
    async def list_jobs(user_id: Annotated[UserID, Query()]) -> JobListResponse:
        jobs = await asyncio.to_thread(store.list_jobs, user_id)
        return JobListResponse(jobs=jobs)

    @router.post("", response_model=JobWithMatch, status_code=201)
    async def create_job(body: JobCreateRequest) -> JobWithMatch:
        if body.match is not None and body.match.job_id != body.job.id:
            raise HTTPException(
                status_code=422,
                detail={
                    "code": "match_job_mismatch",
                    "message": "match.job_id must equal job.id.",
                },
            )
        try:
            saved = await asyncio.to_thread(
                store.save_job, body.user_id, body.job, body.match
            )
        except JobConflictError as exc:
            raise HTTPException(
                status_code=409, detail={"code": "job_id_taken", "message": str(exc)}
            ) from exc
        return JobWithMatch.model_validate(saved)

    @router.put("/matches")
    async def save_matches(body: JobMatchesSaveRequest) -> dict[str, int]:
        saved = await asyncio.to_thread(
            store.save_job_matches, body.user_id, body.matches
        )
        return {"saved": saved}

    return router
