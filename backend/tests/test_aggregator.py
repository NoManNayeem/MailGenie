"""Unit tests for score aggregation (no LLM calls)."""

from __future__ import annotations

from app.evals.aggregator import WEIGHTS, _summarize
from app.schemas import (
    ConcisenessResult,
    FactRecallResult,
    MetricBreakdown,
    ToneAccuracyResult,
)


def _breakdown(fr: float, ta: float, co: float, missing: list[str] | None = None) -> MetricBreakdown:
    return MetricBreakdown(
        fact_recall=FactRecallResult(score=fr, covered_facts=[], missing_facts=missing or []),
        tone_accuracy=ToneAccuracyResult(score=ta, detected_tone="Formal"),
        conciseness=ConcisenessResult(score=co, word_count=80, notes=[]),
    )


def test_weights_sum_to_one():
    assert abs(sum(WEIGHTS.values()) - 1.0) < 1e-9


def test_overall_is_equal_weighted_mean():
    summary = _summarize(_breakdown(90, 60, 30))
    assert summary.overall_score == 60.0  # (90+60+30)/3


def test_recommendation_thresholds():
    assert _summarize(_breakdown(90, 90, 90)).recommendation == "Send-ready"
    assert _summarize(_breakdown(75, 75, 75)).recommendation == "Acceptable with minor edits"
    assert _summarize(_breakdown(50, 50, 50)).recommendation == "Needs revision"


def test_missing_facts_surface_as_weakness():
    summary = _summarize(_breakdown(60, 90, 90, missing=["Invoice #4471"]))
    assert any("Invoice #4471" in w for w in summary.weaknesses)


def test_strengths_listed_for_high_scores():
    summary = _summarize(_breakdown(95, 95, 95))
    assert len(summary.strengths) == 3
