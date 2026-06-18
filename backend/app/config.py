"""Application configuration, loaded from environment / .env."""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

# Pretty provider names for PydanticAI model-string prefixes.
_PROVIDER_NAMES = {
    "openai": "OpenAI",
    "openai-chat": "OpenAI",
    "openai-responses": "OpenAI",
    "groq": "Groq",
    "anthropic": "Anthropic",
    "google-gla": "Google",
    "google-vertex": "Google",
    "mistral": "Mistral",
    "cohere": "Cohere",
    "bedrock": "Bedrock",
}


def describe_model(model_str: str) -> dict[str, str]:
    """Split a PydanticAI model string into provider + model display parts.

    "openai:gpt-5.4" -> {provider: "OpenAI", model: "gpt-5.4", display: "OpenAI · gpt-5.4"}.
    Groq model ids like "openai/gpt-oss-120b" keep only the final segment as the model name.
    """
    provider_key, _, model = model_str.partition(":")
    if not model:  # no provider prefix
        provider_key, model = "", model_str
    provider = _PROVIDER_NAMES.get(provider_key, provider_key.title() or "Unknown")
    model_name = model.split("/")[-1]
    return {
        "provider": provider,
        "model": model_name,
        "display": f"{provider} · {model_name}" if provider else model_name,
    }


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
    # Both prompting strategies (A advanced vs B baseline) run on this model so the
    # benchmark isolates the *prompt strategy* as the variable under test.
    generation_model: str = "openai:gpt-5.4"
    # The LLM-as-judge model used by the Tone Accuracy metric.
    judge_model: str = "openai:gpt-5.5"

    # Server
    backend_port: int = 8000
    cors_origins: str = "http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
