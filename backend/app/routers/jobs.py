from fastapi import APIRouter

from app.models import JobRunRequest
from app.services.scheduler import execute_job

router = APIRouter(tags=["jobs"])


@router.post("/jobs/run")
async def run_job(req: JobRunRequest) -> dict[str, object]:
    return await execute_job(req.trip_id, req.job)
