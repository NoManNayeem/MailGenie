"""Email generator agent built on PydanticAI.

A single underlying model is driven by two prompting **strategies** so they can be
compared head-to-head (the design's "Model A vs Model B"):

* Strategy A (``advanced``)  — role-play + few-shot + chain-of-thought
* Strategy B (``baseline``)  — zero-shot instruction
"""

from __future__ import annotations

import os
import time

from pydantic_ai import Agent

from app.agents.prompts import (
    STRATEGY_A,
    build_critique_prompt,
    build_user_prompt,
    system_prompt_for,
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


# Agents are cheap to construct but we cache per (model, strategy) pair.
_AGENT_CACHE: dict[tuple[str, str], Agent[None, GeneratedEmail]] = {}


def get_generator(model: str, strategy: str = STRATEGY_A) -> Agent[None, GeneratedEmail]:
    """Return a generator Agent for the given model + prompting strategy."""
    _ensure_provider_keys()
    key = (model, strategy)
    if key not in _AGENT_CACHE:
        _AGENT_CACHE[key] = Agent(
            normalize_model(model),
            output_type=GeneratedEmail,
            system_prompt=system_prompt_for(strategy),
        )
    return _AGENT_CACHE[key]


async def generate_email(
    req: EmailRequest,
    model: str | None = None,
    *,
    strategy: str = STRATEGY_A,
    self_critique: bool = False,
) -> tuple[GeneratedEmail, float]:
    """Generate an email with the given prompting strategy.

    Returns ``(email, latency_seconds)``. ``self_critique`` adds a revision pass
    (advanced strategy only). ``model`` defaults to the configured generation model.
    """
    model = model or get_settings().generation_model
    agent = get_generator(model, strategy)
    start = time.perf_counter()

    result = await agent.run(build_user_prompt(req, strategy))
    email = result.output

    if self_critique and strategy == STRATEGY_A:
        revised = await agent.run(
            build_critique_prompt(req),
            message_history=result.all_messages(),
        )
        email = revised.output

    latency = time.perf_counter() - start
    return email, latency
