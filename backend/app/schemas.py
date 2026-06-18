"""Pydantic models shared across generation, evaluation, and the API."""

from __future__ import annotations

from pydantic import BaseModel, Field

# ─── Generation ──────────────────────────────────────────────────


class EmailRequest(BaseModel):
    """The three required inputs for email generation."""

    intent: str = Field(..., description="Core purpose of the email")
    key_facts: list[str] = Field(..., description="Bullet facts that must appear")
    tone: str = Field(..., description="Desired style, e.g. Formal / Warm / Urgent / Empathetic")


class GeneratedEmail(BaseModel):
    """Structured output of the generator agent."""

    subject: str = Field(..., description="Subject line only; <= 8 words; no emojis.")
    body: str = Field(
        ...,
        description=(
            "The email text only — greeting, message, and sign-off. No subject line, "
            "no notes, no reasoning, no parenthetical commentary."
        ),
    )
    call_to_action: str = Field(
        ..., description="One imperative sentence naming the single next step."
    )

    def as_text(self) -> str:
        """Flatten to a single string for judging / display."""
        return f"Subject: {self.subject}\n\n{self.body}\n\n{self.call_to_action}"


# ─── Per-metric results (the 3 custom metrics) ───────────────────


class FactRecallResult(BaseModel):
    """Metric 01 — Fact Recall (automated semantic match)."""

    score: float = Field(..., ge=0, le=100)
    covered_facts: list[str] = Field(default_factory=list)
    missing_facts: list[str] = Field(default_factory=list)
    reasoning: str = ""


class ToneAccuracyResult(BaseModel):
    """Metric 02 — Tone Accuracy (LLM-as-judge)."""

    score: float = Field(..., ge=0, le=100)
    detected_tone: str = ""
    reasoning: str = ""


class ConcisenessResult(BaseModel):
    """Metric 03 — Conciseness & Clarity (script + readability)."""

    score: float = Field(..., ge=0, le=100)
    word_count: int = 0
    notes: list[str] = Field(default_factory=list)


# ─── Aggregation ─────────────────────────────────────────────────


class MetricBreakdown(BaseModel):
    """All three metric results for a single generated email."""

    fact_recall: FactRecallResult
    tone_accuracy: ToneAccuracyResult
    conciseness: ConcisenessResult


class EvaluationSummary(BaseModel):
    overall_score: float = Field(..., ge=0, le=100)
    recommendation: str = ""
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)


class EvaluationResult(BaseModel):
    """Full evaluation for one (scenario, strategy) pair."""

    scenario_name: str
    strategy: str
    email: GeneratedEmail
    metrics: MetricBreakdown
    summary: EvaluationSummary
    latency_seconds: float = 0.0


# ─── API request/response wrappers ───────────────────────────────


class GenerateResponse(BaseModel):
    email: GeneratedEmail
    strategy: str
    latency_seconds: float


class EvaluateRequest(BaseModel):
    request: EmailRequest
    strategy: str | None = None
    reference_email: str | None = None
