"""The three custom evaluation metrics.

  • Metric 01 — Fact Recall          (automated, LLM semantic match)
  • Metric 02 — Tone Accuracy        (LLM-as-judge)
  • Metric 03 — Conciseness & Clarity (Python script + readability)

Metric definitions are exported as METRIC_DEFINITIONS so reports and the API are
self-documenting.
"""

from __future__ import annotations

import textstat
from pydantic import BaseModel
from pydantic_ai import Agent

from app.agents.generator import _ensure_provider_keys, normalize_model
from app.config import get_settings
from app.schemas import (
    ConcisenessResult,
    EmailRequest,
    FactRecallResult,
    GeneratedEmail,
    ToneAccuracyResult,
)

METRIC_DEFINITIONS = [
    {
        "tag": "Metric 01",
        "name": "Fact Recall",
        "focus": "Fact Recall · Specificity",
        "method": "Automated · semantic match",
        "logic": (
            "Each required key fact is checked for presence in the output via "
            "semantic match. Score = facts covered ÷ facts required."
        ),
    },
    {
        "tag": "Metric 02",
        "name": "Tone Accuracy",
        "focus": "Tone Adherence",
        "method": "LLM-as-judge",
        "logic": (
            "A judge model rates how faithfully the email's register matches the "
            "requested tone on a 1–5 scale, normalized to 100."
        ),
    },
    {
        "tag": "Metric 03",
        "name": "Conciseness & Clarity",
        "focus": "Conciseness · Fluency",
        "method": "Script + readability",
        "logic": (
            "Penalizes filler and redundancy against an ideal length band; rewards "
            "clear, scannable structure and clean grammar."
        ),
    },
]


# ─── Judge model helpers ─────────────────────────────────────────


def _judge_settings_kwargs(model: str) -> dict:
    """GPT-5-class / reasoning models reject non-default temperature; omit it for them."""
    from pydantic_ai.settings import ModelSettings

    name = model.split(":", 1)[-1].lower()
    if name.startswith(("gpt-5", "o1", "o3", "o4")):
        return {}
    return {"model_settings": ModelSettings(temperature=0.0)}


_judge_cache: dict[str, Agent] = {}


def _judge(name: str, system: str, output_type: type) -> Agent:
    if name not in _judge_cache:
        _ensure_provider_keys()
        judge_model = get_settings().judge_model
        _judge_cache[name] = Agent(
            normalize_model(judge_model),
            output_type=output_type,
            system_prompt=system,
            **_judge_settings_kwargs(judge_model),
        )
    return _judge_cache[name]


# ─── Metric 01: Fact Recall (LLM semantic match) ─────────────────

_FACT_SYSTEM = """\
You are a precise fact-checker. You are given a list of REQUIRED key facts and an email.
For each required fact, decide whether its meaning is present in the email (semantic match —
paraphrase is fine; a changed number/date/name is NOT a match).
Return covered_facts and missing_facts (echo each required fact into exactly one list), a
score 0–100 equal to round(100 * covered / total), and one line of reasoning.\
"""


class _FactJudgeOut(BaseModel):
    covered_facts: list[str]
    missing_facts: list[str]
    reasoning: str = ""


async def measure_fact_recall(req: EmailRequest, email: GeneratedEmail) -> FactRecallResult:
    total = len(req.key_facts)
    if total == 0:
        return FactRecallResult(score=100.0, reasoning="No required facts.")

    facts = "\n".join(f"  - {f}" for f in req.key_facts)
    prompt = f"REQUIRED KEY FACTS:\n{facts}\n\nEMAIL:\n{email.as_text()}"
    out = (await _judge("fact", _FACT_SYSTEM, _FactJudgeOut).run(prompt)).output

    covered = [f for f in req.key_facts if f in out.covered_facts] or out.covered_facts
    score = round(100 * len(covered) / total, 1)
    return FactRecallResult(
        score=min(score, 100.0),
        covered_facts=out.covered_facts,
        missing_facts=out.missing_facts,
        reasoning=out.reasoning,
    )


# ─── Metric 02: Tone Accuracy (LLM-as-judge) ─────────────────────

_TONE_SYSTEM = """\
You are a tone and style judge for emails. You are given a REQUESTED tone and an email.
Identify the tone the email actually conveys (detected_tone) and rate how faithfully it
matches the requested tone on a 1–5 scale across word choice, sentence length, formality,
and emotion. Return score = rating * 20 (so 1–5 → 20–100) and one line of reasoning.\
"""


class _ToneJudgeOut(BaseModel):
    rating_1_to_5: int
    detected_tone: str
    reasoning: str = ""


async def measure_tone_accuracy(req: EmailRequest, email: GeneratedEmail) -> ToneAccuracyResult:
    prompt = f"REQUESTED TONE: {req.tone}\n\nEMAIL:\n{email.as_text()}"
    out = (await _judge("tone", _TONE_SYSTEM, _ToneJudgeOut).run(prompt)).output
    rating = max(1, min(5, out.rating_1_to_5))
    return ToneAccuracyResult(
        score=float(rating * 20),
        detected_tone=out.detected_tone,
        reasoning=out.reasoning,
    )


# ─── Metric 03: Conciseness & Clarity (script + readability) ─────

# Ideal length band for a business email body (words).
_IDEAL_MIN, _IDEAL_MAX = 50, 130
_FILLER = (
    "just wanted to",
    "i am writing to",
    "i wanted to reach out",
    "please be advised",
    "at this point in time",
    "in order to",
    "as previously mentioned",
    "needless to say",
)


def measure_conciseness(email: GeneratedEmail) -> ConcisenessResult:
    body = email.body
    words = len(body.split())
    notes: list[str] = []
    score = 100.0

    # Length band penalty (graded distance outside the band).
    if words < _IDEAL_MIN:
        over = _IDEAL_MIN - words
        score -= min(30, over * 1.2)
        notes.append(f"Too short ({words} words; ideal {_IDEAL_MIN}–{_IDEAL_MAX}).")
    elif words > _IDEAL_MAX:
        over = words - _IDEAL_MAX
        score -= min(35, over * 0.6)
        notes.append(f"Too long ({words} words; ideal {_IDEAL_MIN}–{_IDEAL_MAX}).")
    else:
        notes.append(f"Length on target ({words} words).")

    # Filler phrases.
    low = body.lower()
    hits = [p for p in _FILLER if p in low]
    if hits:
        score -= min(20, 5 * len(hits))
        notes.append("Filler: " + ", ".join(f'"{h}"' for h in hits))

    # Readability — reward clear business prose (Flesch reading ease).
    try:
        flesch = textstat.flesch_reading_ease(body)
    except Exception:
        flesch = 50.0
    if flesch < 40:
        score -= 12
        notes.append(f"Dense prose (Flesch {flesch:.0f}).")
    elif flesch >= 55:
        notes.append(f"Readable (Flesch {flesch:.0f}).")

    score = max(0.0, min(100.0, round(score, 1)))
    return ConcisenessResult(score=score, word_count=words, notes=notes)
