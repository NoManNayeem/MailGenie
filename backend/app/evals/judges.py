"""LLM-as-judge metrics implemented as structured PydanticAI agents.

Three custom metrics, one judge agent each (per-dimension scoring is more reliable
than a single global score and limits cross-talk between criteria):

  • Metric 1 — Fact Fidelity Score (FFS)        weight 40%
  • Metric 2 — Tone Alignment Score (TAS)       weight 30%
  • Metric 3 — Professional Communication (PCS) weight 20%

All judges run on JUDGE_MODEL (default openai:gpt-5.5) at temperature 0 for
determinism. Candidates exclude the judge family to limit self-preference bias.
"""

from __future__ import annotations

from pydantic_ai import Agent
from pydantic_ai.settings import ModelSettings

from app.agents.generator import _ensure_provider_keys, normalize_model
from app.config import get_settings
from app.schemas import (
    EmailRequest,
    FactFidelityResult,
    GeneratedEmail,
    ProfessionalismResult,
    ToneAlignmentResult,
)

def _judge_settings(model: str) -> ModelSettings | None:
    """Judge at temperature 0 for determinism — but GPT-5-class reasoning models
    reject any non-default temperature, so omit it for them."""
    name = model.split(":", 1)[-1].lower()
    if name.startswith(("gpt-5", "o1", "o3", "o4")):
        return None
    return ModelSettings(temperature=0.0)

_FFS_SYSTEM = """\
You are a meticulous fact-checking judge for generated emails. You are given the required
key facts and the email. Determine, fact by fact:
  • missing_facts: required facts absent or materially altered in the email.
  • hallucinated_facts: concrete claims (names, numbers, dates, commitments) in the email
    that were NOT in the provided facts or intent.
Score 0–100: start at 100, subtract heavily for each missing fact and each hallucination.
An email that includes every fact accurately with no invented claims scores 90–100.
Be strict: paraphrase is fine, but a changed number or dropped fact is a real penalty.
Provide concise reasoning.\
"""

_TAS_SYSTEM = """\
You are a tone and style judge for generated emails. You are given the requested tone and
the email. Identify the tone the email actually conveys (detected_tone) and score 0–100 how
well it matches the requested tone in word choice, sentence length, formality, and emotion.
A perfect match scores 90–100; a clear mismatch (e.g. formal when casual was asked) scores
below 50. Provide concise reasoning.\
"""

_PCS_SYSTEM = """\
You are a professional-communication judge for emails. Score 0–100 the overall communication
quality: greeting and closing quality, logical structure, grammar and fluency, professional
language, and call-to-action effectiveness. List concrete issues you find. Conciseness counts:
do not reward padding. Provide concise reasoning.\
"""

_judge_cache: dict[str, Agent] = {}


def _judge(name: str, system: str, output_type: type) -> Agent:
    if name not in _judge_cache:
        _ensure_provider_keys()
        judge_model = get_settings().judge_model
        kwargs = {}
        settings = _judge_settings(judge_model)
        if settings is not None:
            kwargs["model_settings"] = settings
        _judge_cache[name] = Agent(
            normalize_model(judge_model),
            output_type=output_type,
            system_prompt=system,
            **kwargs,
        )
    return _judge_cache[name]


def _context(req: EmailRequest, email: GeneratedEmail, reference: str | None) -> str:
    facts = "\n".join(f"  - {f}" for f in req.key_facts)
    ref = f"\n\nHUMAN REFERENCE EMAIL (ideal example, for comparison):\n{reference}" if reference else ""
    return (
        f"REQUESTED INTENT: {req.intent}\n"
        f"REQUESTED TONE: {req.tone}\n"
        f"REQUIRED KEY FACTS:\n{facts}\n\n"
        f"EMAIL TO JUDGE:\n{email.as_text()}{ref}"
    )


async def judge_fact_fidelity(
    req: EmailRequest, email: GeneratedEmail, reference: str | None = None
) -> FactFidelityResult:
    agent = _judge("ffs", _FFS_SYSTEM, FactFidelityResult)
    res = await agent.run(_context(req, email, reference))
    return res.output


async def judge_tone_alignment(
    req: EmailRequest, email: GeneratedEmail, reference: str | None = None
) -> ToneAlignmentResult:
    agent = _judge("tas", _TAS_SYSTEM, ToneAlignmentResult)
    res = await agent.run(_context(req, email, reference))
    return res.output


async def judge_professionalism(
    req: EmailRequest, email: GeneratedEmail, reference: str | None = None
) -> ProfessionalismResult:
    agent = _judge("pcs", _PCS_SYSTEM, ProfessionalismResult)
    res = await agent.run(_context(req, email, reference))
    return res.output
