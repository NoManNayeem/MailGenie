"""Pydantic models shared across generation, evaluation, and the API."""

from __future__ import annotations

from pydantic import BaseModel, Field


# ─── Generation ──────────────────────────────────────────────────


class EmailRequest(BaseModel):
    """The three required inputs for email generation."""

    intent: str = Field(..., description="Core purpose of the email")
    key_facts: list[str] = Field(..., description="Bullet facts that must appear")
    tone: str = Field(..., description="Desired style, e.g. formal / casual / urgent / empathetic")


class GeneratedEmail(BaseModel):
    """Structured output of the generator agent."""

    subject: str
    body: str
    call_to_action: str

    def as_text(self) -> str:
        """Flatten to a single string for judging / display."""
        return f"Subject: {self.subject}\n\n{self.body}\n\n{self.call_to_action}"


# ─── Per-metric judge results ────────────────────────────────────


class FactFidelityResult(BaseModel):
    score: float = Field(..., ge=0, le=100)
    missing_facts: list[str] = Field(default_factory=list)
    hallucinated_facts: list[str] = Field(default_factory=list)
    reasoning: str = ""


class ToneAlignmentResult(BaseModel):
    score: float = Field(..., ge=0, le=100)
    detected_tone: str = ""
    reasoning: str = ""


class ProfessionalismResult(BaseModel):
    score: float = Field(..., ge=0, le=100)
    issues: list[str] = Field(default_factory=list)
    reasoning: str = ""


class DeterministicQualityResult(BaseModel):
    score: float = Field(..., ge=0, le=100)
    checks_passed: list[str] = Field(default_factory=list)
    checks_failed: list[str] = Field(default_factory=list)


# ─── Aggregation ─────────────────────────────────────────────────


class MetricBreakdown(BaseModel):
    """All four metric results for a single generated email."""

    fact_fidelity: FactFidelityResult
    tone_alignment: ToneAlignmentResult
    professionalism: ProfessionalismResult
    deterministic_quality: DeterministicQualityResult


class EvaluationSummary(BaseModel):
    overall_score: float = Field(..., ge=0, le=100)
    recommendation: str = ""
    strengths: list[str] = Field(default_factory=list)
    weaknesses: list[str] = Field(default_factory=list)


class EvaluationResult(BaseModel):
    """Full evaluation for one (scenario, model) pair."""

    scenario_name: str
    model: str
    email: GeneratedEmail
    metrics: MetricBreakdown
    summary: EvaluationSummary
    latency_seconds: float = 0.0


# ─── API request/response wrappers ───────────────────────────────


class GenerateResponse(BaseModel):
    email: GeneratedEmail
    model: str
    latency_seconds: float


class EvaluateRequest(BaseModel):
    request: EmailRequest
    model: str | None = None
    reference_email: str | None = None
