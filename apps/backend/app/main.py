from contextlib import asynccontextmanager

from fastapi import FastAPI, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from starlette.requests import Request
from pydantic import BaseModel

from .config import Settings
from .db import DatabaseStatus, check_database, make_engine
from .storyboard import story_router
from .studio import studio_router
from .media import media_router
from .jobs import jobs_router
from .exports import exports_router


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
        allow_methods=["GET", "POST", "PUT", "DELETE"],
    )
    @application.middleware("http")
    async def restrict_local_writes(request: Request, call_next):
        origin = request.headers.get("origin")
        if request.method in {"POST","PUT","DELETE"} and origin and origin not in settings.allowed_origins + [str(request.base_url).rstrip("/")]:
            return JSONResponse({"detail":"Nguồn yêu cầu không hợp lệ."},status_code=403)
        return await call_next(request)

    @application.exception_handler(SQLAlchemyError)
    async def database_error(_: Request, error: SQLAlchemyError):
        if isinstance(error, IntegrityError):
            return JSONResponse({"detail":"Dữ liệu trùng hoặc tài nguyên đang được sử dụng."},status_code=409)
        return JSONResponse({"detail":"Không thể đọc hoặc lưu dữ liệu PostgreSQL. Kiểm tra kết nối và migration."},status_code=503)

    application.include_router(story_router(settings))
    application.include_router(studio_router(engine))
    application.include_router(media_router(engine,settings.storage_root))
    application.include_router(jobs_router(engine))
    application.include_router(exports_router(engine, settings.storage_root))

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
