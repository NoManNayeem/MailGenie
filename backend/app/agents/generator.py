"""Email generator agent built on PydanticAI."""

from __future__ import annotations

import os
import time

from pydantic_ai import Agent

from app.agents.prompts import (
    SYSTEM_PROMPT,
    build_critique_prompt,
    build_user_prompt,
)
from app.config import get_settings
from app.schemas import EmailRequest, GeneratedEmail


def _ensure_provider_keys() -> None:
    """PydanticAI reads provider keys from env vars; mirror settings into env."""
    settings = get_settings()
    if settings.openai_api_key and not os.environ.get("OPENAI_API_KEY"):
        os.environ["OPENAI_API_KEY"] = settings.openai_api_key
    if settings.groq_api_key and not os.environ.get("GROQ_API_KEY"):
        os.environ["GROQ_API_KEY"] = settings.groq_api_key


def normalize_model(model: str) -> str:
    """Pin the OpenAI provider to Chat Completions explicitly.

    In PydanticAI v2.0 the bare ``openai:`` prefix will resolve to the Responses API;
    mapping it to ``openai-chat:`` keeps today's behavior and silences the deprecation
    warning without changing functionality.
    """
    if model.startswith("openai:"):
        return "openai-chat:" + model[len("openai:") :]
    return model


# Agents are cheap to construct but we cache per-model to avoid rebuilding.
_AGENT_CACHE: dict[str, Agent[None, GeneratedEmail]] = {}


def get_generator(model: str) -> Agent[None, GeneratedEmail]:
    """Return a generator Agent for the given PydanticAI model string."""
    _ensure_provider_keys()
    if model not in _AGENT_CACHE:
        _AGENT_CACHE[model] = Agent(
            normalize_model(model),
            output_type=GeneratedEmail,
            system_prompt=SYSTEM_PROMPT,
        )
    return _AGENT_CACHE[model]


async def generate_email(
    req: EmailRequest,
    model: str,
    *,
    self_critique: bool = False,
) -> tuple[GeneratedEmail, float]:
    """Generate an email. Returns (email, latency_seconds).

    With ``self_critique=True`` the agent runs a second revision pass (Strategy D).
    """
    agent = get_generator(model)
    start = time.perf_counter()

    result = await agent.run(build_user_prompt(req))
    email = result.output

    if self_critique:
        revised = await agent.run(
            build_critique_prompt(req),
            message_history=result.all_messages(),
        )
        email = revised.output

    latency = time.perf_counter() - start
    return email, latency
