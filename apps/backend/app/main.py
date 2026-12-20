from contextlib import asynccontextmanager

from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .config import Settings
from .db import DatabaseStatus, check_database, make_engine
from .storyboard import story_router


class Health(BaseModel):
    api: str = "ok"
    database: DatabaseStatus


def create_app(settings: Settings) -> FastAPI:
    engine = make_engine(settings)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        try:
            yield
        finally:
            if engine is not None:
                engine.dispose()

    application = FastAPI(title="Phim AI", version="0.1.0", lifespan=lifespan)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST"],
    )
    application.include_router(story_router(settings))

    @application.get("/health", response_model=Health, responses={503: {"model": Health}})
    def health(response: Response) -> Health:
        """Kiểm tra API và quyền tạo bảng trong PostgreSQL."""
        db_status = check_database(engine)
        response.headers["Cache-Control"] = "no-store"
        if db_status != "connected":
            response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return Health(database=db_status)

    return application


app = create_app(Settings())
