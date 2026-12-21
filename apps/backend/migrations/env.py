from alembic import context

from app.config import Settings
from app.db import make_engine


def migrate():
    engine = make_engine(Settings())
    if engine is None:
        raise RuntimeError("Configure DB_PASSWORD in apps/backend/.env first")
    with engine.connect() as connection:
        context.configure(connection=connection)
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()


migrate()
