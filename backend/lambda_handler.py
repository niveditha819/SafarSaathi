import asyncio
from typing import Any

from mangum import Mangum

from app.main import app
from app.services.scheduler import execute_job

handler = Mangum(app, lifespan="auto")


def scheduled_handler(event: dict[str, Any], context: object) -> dict[str, object]:
    """AWS EventBridge Scheduler entry point for {tripId, job} invocations."""
    del context
    trip_id = str(event.get("tripId", ""))
    job = str(event.get("job", ""))
    return asyncio.run(execute_job(trip_id, job))
