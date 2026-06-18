"""Run all four metrics on one email and aggregate into a weighted overall score."""

from __future__ import annotations

import asyncio

from app.evals.deterministic import evaluate_deterministic
from app.evals.judges import (
    judge_fact_fidelity,
    judge_professionalism,
    judge_tone_alignment,
)
from app.schemas import (
    EmailRequest,
    EvaluationSummary,
    GeneratedEmail,
    MetricBreakdown,
)

# Metric weights (see PRD §8). Must sum to 1.0.
WEIGHTS = {
    "fact_fidelity": 0.40,
    "tone_alignment": 0.30,
    "professionalism": 0.20,
    "deterministic_quality": 0.10,
}


async def evaluate_email(
    req: EmailRequest,
    email: GeneratedEmail,
    reference: str | None = None,
) -> tuple[MetricBreakdown, EvaluationSummary]:
    """Evaluate one email with all metrics; the three LLM judges run concurrently."""
    ffs, tas, pcs = await asyncio.gather(
        judge_fact_fidelity(req, email, reference),
        judge_tone_alignment(req, email, reference),
        judge_professionalism(req, email, reference),
    )
    dqs = evaluate_deterministic(email)

    breakdown = MetricBreakdown(
        fact_fidelity=ffs,
        tone_alignment=tas,
        professionalism=pcs,
        deterministic_quality=dqs,
    )
    summary = _summarize(breakdown)
    return breakdown, summary


def _summarize(b: MetricBreakdown) -> EvaluationSummary:
    overall = round(
        WEIGHTS["fact_fidelity"] * b.fact_fidelity.score
        + WEIGHTS["tone_alignment"] * b.tone_alignment.score
        + WEIGHTS["professionalism"] * b.professionalism.score
        + WEIGHTS["deterministic_quality"] * b.deterministic_quality.score,
        1,
    )

    strengths: list[str] = []
    weaknesses: list[str] = []

    scored = {
        "fact fidelity": b.fact_fidelity.score,
        "tone alignment": b.tone_alignment.score,
        "professional communication": b.professionalism.score,
        "deterministic quality": b.deterministic_quality.score,
    }
    for label, score in scored.items():
        if score >= 85:
            strengths.append(f"Strong {label} ({score:.0f})")
        elif score < 70:
            weaknesses.append(f"Weak {label} ({score:.0f})")

    if b.fact_fidelity.missing_facts:
        weaknesses.append("Missing facts: " + ", ".join(b.fact_fidelity.missing_facts))
    if b.fact_fidelity.hallucinated_facts:
        weaknesses.append("Hallucinations: " + ", ".join(b.fact_fidelity.hallucinated_facts))
    weaknesses.extend(f"Issue: {i}" for i in b.professionalism.issues[:3])
    if b.deterministic_quality.checks_failed:
        weaknesses.append("Failed checks: " + ", ".join(b.deterministic_quality.checks_failed))

    if overall >= 85:
        rec = "Production-ready"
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
