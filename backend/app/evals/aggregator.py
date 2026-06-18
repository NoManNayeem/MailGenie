"""Run all three metrics on one email and aggregate into an overall score.

Overall = equal-weighted mean of Fact Recall, Tone Accuracy, and Conciseness & Clarity
(matching the design's scorecard, where Overall is the average of the three metric bars).
"""

from __future__ import annotations

import asyncio

from app.evals.metrics import (
    measure_conciseness,
    measure_fact_recall,
    measure_tone_accuracy,
)
from app.schemas import (
    EmailRequest,
    EvaluationSummary,
    GeneratedEmail,
    MetricBreakdown,
)

# Equal weights across the three custom metrics.
WEIGHTS = {
    "fact_recall": 1 / 3,
    "tone_accuracy": 1 / 3,
    "conciseness": 1 / 3,
}


async def evaluate_email(
    req: EmailRequest,
    email: GeneratedEmail,
    reference: str | None = None,  # accepted for API symmetry; not required by metrics
) -> tuple[MetricBreakdown, EvaluationSummary]:
    """Evaluate one email with all three metrics; the two LLM metrics run concurrently."""
    fact, tone = await asyncio.gather(
        measure_fact_recall(req, email),
        measure_tone_accuracy(req, email),
    )
    concise = measure_conciseness(email)

    breakdown = MetricBreakdown(
        fact_recall=fact,
        tone_accuracy=tone,
        conciseness=concise,
    )
    return breakdown, _summarize(breakdown)


def _summarize(b: MetricBreakdown) -> EvaluationSummary:
    overall = round(
        (b.fact_recall.score + b.tone_accuracy.score + b.conciseness.score) / 3,
        1,
    )

    scored = {
        "fact recall": b.fact_recall.score,
        "tone accuracy": b.tone_accuracy.score,
        "conciseness & clarity": b.conciseness.score,
    }
    strengths = [f"Strong {k} ({v:.0f})" for k, v in scored.items() if v >= 85]
    weaknesses = [f"Weak {k} ({v:.0f})" for k, v in scored.items() if v < 70]

    if b.fact_recall.missing_facts:
        weaknesses.append("Missing facts: " + ", ".join(b.fact_recall.missing_facts))

    if overall >= 85:
        rec = "Send-ready"
    elif overall >= 70:
        rec = "Acceptable with minor edits"
    else:
        rec = "Needs revision"

    return EvaluationSummary(
        overall_score=overall,
        recommendation=rec,
        strengths=strengths,
        weaknesses=weaknesses,
    )
