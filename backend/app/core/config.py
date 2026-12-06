"""Configuration is anchored to backend/, not the shell's working directory."""

from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env", env_file_encoding="utf-8", extra="ignore"
    )
    anthropic_api_key: SecretStr = SecretStr("")
    anthropic_model: str = "claude-haiku-5-5"
    # Stronger model for writing CV text (tailoring, summaries, applications).
    anthropic_cv_model: str = "claude-sonnet-5-5"
    database_url: SecretStr = SecretStr("")
    jwt_secret: SecretStr = SecretStr("dev-hackathon-jwt-secret-change-in-prod")
    jwt_expire_minutes: int = Field(default=60 * 24 * 7, gt=0)
    store_path: Path = Path("data/store.json")
    ai_timeout_seconds: float = Field(default=60, gt=0)
    # Auto-apply runs a visible local Chrome with its own profile (logins persist).
    auto_apply_enabled: bool = True
    auto_apply_profile_dir: Path = Path("data/browser-profile")
    auto_apply_browser_channel: str = "chrome"
    auto_apply_headless: bool = False
    # Seconds the agent waits for the user to log in / pass a check, then resumes.
    auto_apply_wait_seconds: float = Field(default=240, ge=0, le=900)

    @property
    def resolved_store_path(self) -> Path:
        return (
            self.store_path
            if self.store_path.is_absolute()
            else BACKEND_DIR / self.store_path
        )
