"""应用配置（自动读取项目根目录 ../.env 与 backend/.env）。"""

from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(REPO_ROOT / ".env", BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    port: int = Field(default=3000, alias="PORT")
    host: str = Field(default="0.0.0.0", alias="HOST")
    pg_uri: str | None = Field(default=None, alias="PG_URI")
    database_url: str | None = Field(default=None, alias="DATABASE_URL")
    pg_pool_min_size: int = Field(default=1, alias="PG_POOL_MIN_SIZE")
    pg_pool_max_size: int = Field(default=8, alias="PG_POOL_MAX_SIZE")
    public_dir: Path = Field(default=REPO_ROOT / "public", alias="PUBLIC_DIR")

    @property
    def resolved_pg_uri(self) -> str | None:
        return self.pg_uri or self.database_url


settings = Settings()
