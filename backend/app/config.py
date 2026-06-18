"""Application configuration, loaded from environment / .env."""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings. Values come from environment variables or a .env file."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Provider keys
    openai_api_key: str = ""
    groq_api_key: str = ""

    # Model selection (PydanticAI model strings: "<provider>:<model>")
    judge_model: str = "openai:gpt-5.5"
    model_a: str = "openai:gpt-5.4"
    model_b: str = "groq:openai/gpt-oss-120b"

    # Server
    backend_port: int = 8000
    cors_origins: str = "http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def candidate_models(self) -> list[str]:
        """The two models compared in the benchmark (Model A vs Model B)."""
        return [self.model_a, self.model_b]


@lru_cache
def get_settings() -> Settings:
    return Settings()
