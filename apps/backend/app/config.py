from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).resolve().parents[1] / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    db_host: str = "127.0.0.1"
    db_port: int = Field(default=5432, ge=1, le=65535)
    db_user: str = "phim_ai_app"
    db_name: str = "phim_ai"
    db_password: SecretStr | None = None
    groq_api_key: SecretStr | None = None
    storage_root: Path = Path("D:/PhimAI/storage")
    ffprobe_path: Path | None = None
    ffmpeg_path: Path | None = None
    cors_origins: str = "http://127.0.0.1:3000,http://localhost:3000"

    @property
    def allowed_origins(self) -> list[str]:
        return [s.strip().rstrip("/") for s in self.cors_origins.split(",") if s.strip()]
