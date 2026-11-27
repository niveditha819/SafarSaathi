import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.repo import get_repo
from app.routers import (
    alerts,
    demo,
    health,
    history,
    jobs,
    messages,
    rides,
    rules,
    trips,
    voice,
)
from app.services.scheduler import get_scheduler
from app.services.trip_state import InvalidStateError
from app.settings import get_settings
from mcp_servers.providers.errors import ProviderError

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    get_repo(settings)
    scheduler = get_scheduler(settings)
    if settings.app_env != "prod":
        scheduler.start()
    try:
        yield
    finally:
        if settings.app_env != "prod":
            scheduler.shutdown()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="SafarSaathi API", version="0.1.0", lifespan=lifespan)

    if settings.app_env != "prod":
        app.add_middleware(
            CORSMiddleware,
            allow_origins=[settings.frontend_origin],
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    @app.middleware("http")
    async def request_id_middleware(request: Request, call_next):  # type: ignore[no-untyped-def]
        req_id = request.headers.get("X-Request-ID") or uuid4().hex[:12]
        response = await call_next(request)
        response.headers["X-Request-ID"] = req_id
        return response

    @app.exception_handler(InvalidStateError)
    async def invalid_state_handler(_req: Request, exc: InvalidStateError) -> JSONResponse:
        return JSONResponse(
            status_code=409,
            content={"error": {"code": "INVALID_STATE", "message": str(exc)}},
        )

    @app.exception_handler(ProviderError)
    async def provider_error_handler(_req: Request, exc: ProviderError) -> JSONResponse:
        return JSONResponse(
            status_code=502,
            content={"error": {"code": "PROVIDER_ERROR", "message": str(exc)}},
        )

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_req: Request, exc: HTTPException) -> JSONResponse:
        if isinstance(exc.detail, dict) and "code" in exc.detail and "message" in exc.detail:
            payload = {"error": {"code": exc.detail["code"], "message": exc.detail["message"]}}
        else:
            payload = {"error": {"code": f"HTTP_{exc.status_code}", "message": str(exc.detail)}}
        return JSONResponse(status_code=exc.status_code, content=payload)

    @app.exception_handler(RequestValidationError)
    async def validation_handler(_req: Request, exc: RequestValidationError) -> JSONResponse:
        msg = "; ".join(
            f"{'.'.join(str(x) for x in err.get('loc', []))}: {err.get('msg', '')}"
            for err in exc.errors()
        )
        return JSONResponse(
            status_code=422,
            content={"error": {"code": "VALIDATION_ERROR", "message": msg or "Invalid request"}},
        )

    @app.exception_handler(Exception)
    async def unhandled_handler(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
        return JSONResponse(
            status_code=500,
            content={"error": {"code": "INTERNAL_ERROR", "message": "Unexpected server error"}},
        )

    for router in (
        health.router,
        trips.router,
        rules.router,
        messages.router,
        history.router,
        rides.router,
        jobs.router,
        alerts.router,
        voice.router,
        demo.router,
    ):
        app.include_router(router, prefix="/api")

    return app


app = create_app()
