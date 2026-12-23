from typing import Literal

from fastapi import HTTPException
from sqlalchemy import Engine, URL, create_engine, text
from sqlalchemy.exc import SQLAlchemyError

from .config import Settings

DatabaseStatus = Literal["connected", "unavailable", "unconfigured", "no_permission"]


def database(engine: Engine | None):
    if engine is None:
        raise HTTPException(503, "Chưa cấu hình PostgreSQL.")
    return engine.begin()


def make_engine(settings: Settings) -> Engine | None:
    if not settings.db_password:
        return None

    # URL.create preserves special characters in passwords without manual quoting.
    url = URL.create(
        drivername="postgresql+psycopg",
        host=settings.db_host,
        port=settings.db_port,
        username=settings.db_user,
        password=settings.db_password.get_secret_value(),
        database=settings.db_name,
    )
    return create_engine(
        url,
        connect_args={"connect_timeout": 3, "options": "-c statement_timeout=5000"},
        pool_pre_ping=True,
        pool_size=2,
        max_overflow=1,
        pool_timeout=3,
        hide_parameters=True,
    )


def check_database(engine: Engine | None) -> DatabaseStatus:
    """Check real access to the schema used for local migrations without any writes."""
    if engine is None:
        return "unconfigured"
    try:
        with engine.connect() as connection:
            allowed = connection.scalar(
                text("SELECT has_schema_privilege(current_user, 'public', 'CREATE')")
            )
            return "connected" if allowed else "no_permission"
    except SQLAlchemyError:
        # Connection errors may contain usernames, hostnames and other private data.
        return "unavailable"
