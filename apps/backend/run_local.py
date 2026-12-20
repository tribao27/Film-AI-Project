"""Interactive local server. Passwords stay in the backend process."""
import sys
from getpass import getpass

import uvicorn
from pydantic import SecretStr

from app.config import Settings
from app.db import check_database, make_engine
from app.main import create_app


def main() -> int:
    settings = Settings()
    if settings.db_host not in {"localhost", "127.0.0.1", "::1"}:
        print("This launcher is for a local PostgreSQL server only.")
        return 1
    if not sys.stdin.isatty():
        print("Open start-api.cmd in a local terminal.")
        return 1

    print(f"Phim AI  |  PostgreSQL: {settings.db_name}  |  {settings.db_user}")
    print("Mat khau duoc an khi nhap. Nhan Ctrl+C de dung.\n")
    while True:
        if not settings.db_password:
            password = getpass(f"Mat khau PostgreSQL cua {settings.db_user}: ")
            if not password:
                print("Chua nhap mat khau.")
                continue
            settings.db_password = SecretStr(password)
            del password

        engine = make_engine(settings)
        try:
            state = check_database(engine)
        finally:
            if engine is not None:
                engine.dispose()
        if state == "connected":
            break
        if state == "no_permission":
            print("Tai khoan chua co quyen CREATE trong schema public.")
            return 1
        print("Khong ket noi duoc. Kiem tra PostgreSQL va mat khau tai khoan ung dung.")
        settings.db_password = None

    print("Da ket noi PostgreSQL. Giu cua so nay mo khi dung web.")
    uvicorn.run(create_app(settings), host="127.0.0.1", port=8000, access_log=False)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (KeyboardInterrupt, EOFError):
        print("\nDa dung.")
