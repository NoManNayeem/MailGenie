"""Unit tests for prompt builders, model description, dataset, and report builders."""

from __future__ import annotations

from app.agents.prompts import (
    STRATEGY_A,
    STRATEGY_B,
    build_user_prompt,
    system_prompt_for,
)
from app.benchmark import _build_analysis, _build_final_report
from app.config import describe_model
from app.dataset import load_scenarios
from app.schemas import (
    ConcisenessResult,
    EvaluationResult,
    EvaluationSummary,
    FactRecallResult,
    GeneratedEmail,
    MetricBreakdown,
    ToneAccuracyResult,
)


# ─── describe_model ──────────────────────────────────────────────


def test_describe_openai():
    info = describe_model("openai:gpt-5.4")
    assert info == {"provider": "OpenAI", "model": "gpt-5.4", "display": "OpenAI · gpt-5.4"}


def test_describe_groq_strips_namespace():
    info = describe_model("groq:openai/gpt-oss-120b")
    assert info["provider"] == "Groq"
    assert info["model"] == "gpt-oss-120b"


# ─── prompt builders ─────────────────────────────────────────────


def test_advanced_prompt_has_spec_sections_no_cot():
    sp = system_prompt_for(STRATEGY_A)
    assert "<faithfulness>" in sp and "<tone>" in sp and "<output>" in sp
    # GPT-5-era: no prompted chain-of-thought
    assert "think step by step" not in sp.lower()
    assert "reasoning steps" not in sp.lower()


def test_baseline_prompt_is_shorter():
    assert len(system_prompt_for(STRATEGY_B)) < len(system_prompt_for(STRATEGY_A))


def test_user_prompt_includes_all_inputs():
    sc = load_scenarios()[0]
    up = build_user_prompt(sc.request, STRATEGY_A)
    assert sc.intent in up
    assert sc.tone in up
    for fact in sc.key_facts:
        assert fact in up


# ─── dataset ─────────────────────────────────────────────────────


def test_ten_scenarios_with_references():
    scenarios = load_scenarios()
    assert len(scenarios) == 10
    for s in scenarios:
        assert s.intent and s.tone and s.key_facts and s.reference_email.strip()


# ─── report builders (offline) ───────────────────────────────────


def _result(name: str, strategy: str, fr: float, ta: float, co: float) -> EvaluationResult:
    return EvaluationResult(
        scenario_name=name,
        strategy=strategy,
        email=GeneratedEmail(subject="S", body="Hi,\n\nBody.\n\nBest,\nA", call_to_action="Confirm."),
        metrics=MetricBreakdown(
            fact_recall=FactRecallResult(score=fr, covered_facts=[], missing_facts=[]),
            tone_accuracy=ToneAccuracyResult(score=ta, detected_tone="Formal"),
            conciseness=ConcisenessResult(score=co, word_count=80, notes=[]),
        ),
        summary=EvaluationSummary(overall_score=round((fr + ta + co) / 3, 1), recommendation="Send-ready"),
        latency_seconds=2.0,
    )


def _sample():
    avgs = {
        "advanced": {"fact_recall": 100.0, "tone_accuracy": 92.0, "conciseness": 90.0, "overall": 94.0, "avg_latency": 2.0},
        "baseline": {"fact_recall": 96.0, "tone_accuracy": 80.0, "conciseness": 88.0, "overall": 88.0, "avg_latency": 2.0},
    }
    results = [_result("s1", "advanced", 100, 92, 90), _result("s1", "baseline", 96, 80, 88)]
    return avgs, results


def test_analysis_has_three_sections_and_no_stale_text():
    avgs, results = _sample()
    md = _build_analysis(avgs, results)
    assert "Which performed better" in md
    assert "Biggest failure mode" in md
    assert "Recommendation" in md
    # The old stale phrasing must be gone.
    assert "role-play + few-shot + chain-of-thought" not in md.lower()


def test_final_report_has_all_four_deliverables():
    avgs, results = _sample()
    md = _build_final_report(avgs, results)
    assert "The Prompt Template" in md
    assert "The 3 Custom Metrics" in md
    assert "Raw Evaluation Data" in md
    assert "Comparative Analysis" in md
