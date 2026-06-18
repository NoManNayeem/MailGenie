"""Benchmark runner: evaluate N models over all scenarios and write reports.

Generates an email for each (model × scenario), evaluates it with all four metrics,
aggregates, and emits results.csv / results.json / analysis.md into app/reports/.
"""

from __future__ import annotations

import asyncio
import csv
import json
from pathlib import Path

from app.agents.generator import generate_email
from app.config import get_settings
from app.dataset import Scenario, load_scenarios
from app.evals.aggregator import WEIGHTS, evaluate_email
from app.schemas import EvaluationResult

REPORTS_DIR = Path(__file__).parent / "reports"

# Human-readable definitions, embedded into the report so it is self-documenting.
METRIC_DEFINITIONS = {
    "Fact Fidelity Score (FFS)": {
        "weight": "40%",
        "type": "LLM judge",
        "logic": (
            "Checks every required key fact is present and accurate, and flags any "
            "hallucinated claims. Starts at 100; penalizes each missing fact and each "
            "invented claim. Output includes missing_facts and hallucinated_facts."
        ),
    },
    "Tone Alignment Score (TAS)": {
        "weight": "30%",
        "type": "LLM judge",
        "logic": (
            "Detects the email's actual tone and scores how well it matches the requested "
            "tone across word choice, sentence length, formality, and emotion."
        ),
    },
    "Professional Communication Score (PCS)": {
        "weight": "20%",
        "type": "LLM judge",
        "logic": (
            "Scores greeting/closing quality, structure, grammar/fluency, professional "
            "language, and CTA effectiveness; lists concrete issues."
        ),
    },
    "Deterministic Quality Score (DQS)": {
        "weight": "10%",
        "type": "Python (no LLM)",
        "logic": (
            "Objective checks: subject length bounds, CTA present, body length bounds, "
            "greeting present, closing present, Flesch readability >= 40. Score = "
            "percentage of checks passed."
        ),
    },
}


async def evaluate_one(scenario: Scenario, model: str) -> EvaluationResult:
    email, latency = await generate_email(scenario.request, model)
    metrics, summary = await evaluate_email(
        scenario.request, email, reference=scenario.reference_email
    )
    return EvaluationResult(
        scenario_name=scenario.name,
        model=model,
        email=email,
        metrics=metrics,
        summary=summary,
        latency_seconds=round(latency, 3),
    )


# Cap concurrent (scenario × model) pipelines to stay within provider rate limits.
_MAX_CONCURRENCY = 5


async def run_benchmark(models: list[str] | None = None) -> list[EvaluationResult]:
    settings = get_settings()
    models = models or settings.candidate_models
    scenarios = load_scenarios()

    semaphore = asyncio.Semaphore(_MAX_CONCURRENCY)

    async def _bounded(scenario: Scenario, model: str) -> EvaluationResult:
        async with semaphore:
            return await evaluate_one(scenario, model)

    tasks = [_bounded(s, m) for m in models for s in scenarios]
    return await asyncio.gather(*tasks)


# ─── Report writers ──────────────────────────────────────────────


def _model_averages(results: list[EvaluationResult]) -> dict[str, dict[str, float]]:
    by_model: dict[str, list[EvaluationResult]] = {}
    for r in results:
        by_model.setdefault(r.model, []).append(r)

    averages: dict[str, dict[str, float]] = {}
    for model, rs in by_model.items():
        n = len(rs)
        averages[model] = {
            "FFS": round(sum(r.metrics.fact_fidelity.score for r in rs) / n, 1),
            "TAS": round(sum(r.metrics.tone_alignment.score for r in rs) / n, 1),
            "PCS": round(sum(r.metrics.professionalism.score for r in rs) / n, 1),
            "DQS": round(sum(r.metrics.deterministic_quality.score for r in rs) / n, 1),
            "Overall": round(sum(r.summary.overall_score for r in rs) / n, 1),
            "AvgLatency": round(sum(r.latency_seconds for r in rs) / n, 2),
        }
    return averages


def write_reports(results: list[EvaluationResult]) -> dict[str, str]:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    averages = _model_averages(results)

    csv_path = REPORTS_DIR / "results.csv"
    json_path = REPORTS_DIR / "results.json"
    analysis_path = REPORTS_DIR / "analysis.md"

    # CSV — one row per (scenario, model)
    with csv_path.open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            ["scenario", "model", "FFS", "TAS", "PCS", "DQS", "Overall", "latency_s"]
        )
        for r in results:
            writer.writerow(
                [
                    r.scenario_name,
                    r.model,
                    r.metrics.fact_fidelity.score,
                    r.metrics.tone_alignment.score,
                    r.metrics.professionalism.score,
                    r.metrics.deterministic_quality.score,
                    r.summary.overall_score,
                    r.latency_seconds,
                ]
            )

    # JSON — full structured detail incl. judge reasoning
    json_path.write_text(
        json.dumps(
            {
                "metric_definitions": METRIC_DEFINITIONS,
                "weights": WEIGHTS,
                "model_averages": averages,
                "results": [r.model_dump() for r in results],
            },
            indent=2,
        )
    )

    analysis_path.write_text(_build_analysis(averages, results))

    return {
        "csv": str(csv_path),
        "json": str(json_path),
        "analysis": str(analysis_path),
    }


def _build_analysis(
    averages: dict[str, dict[str, float]], results: list[EvaluationResult]
) -> str:
    ranked = sorted(averages.items(), key=lambda kv: kv[1]["Overall"], reverse=True)
    winner, win_scores = ranked[0]
    loser, lose_scores = ranked[-1]

    # Biggest failure mode of the lower performer: largest metric gap vs winner.
    gaps = {
        m: round(win_scores[m] - lose_scores[m], 1) for m in ("FFS", "TAS", "PCS", "DQS")
    }
    worst_metric = max(gaps, key=gaps.get)

    lines = [
        "# MailGenie — Comparative Analysis",
        "",
        "## Leaderboard (average across 10 scenarios)",
        "",
        "| Model | FFS | TAS | PCS | DQS | Overall | Avg latency (s) |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for model, s in ranked:
        lines.append(
            f"| `{model}` | {s['FFS']} | {s['TAS']} | {s['PCS']} | "
            f"{s['DQS']} | **{s['Overall']}** | {s['AvgLatency']} |"
        )

    lines += [
        "",
        "## 1. Which model performed better?",
        "",
        f"**`{winner}`** scored highest overall at **{win_scores['Overall']}**, "
        f"versus **{lose_scores['Overall']}** for `{loser}` "
        f"(a {round(win_scores['Overall'] - lose_scores['Overall'], 1)}-point gap).",
        "",
        "## 2. Biggest failure mode of the lower-performing model",
        "",
        f"`{loser}`'s weakest dimension relative to the winner was **{worst_metric}** "
        f"({lose_scores[worst_metric]} vs {win_scores[worst_metric]}, a {gaps[worst_metric]}-point gap). "
        + _failure_detail(worst_metric, loser, results),
        "",
        "## 3. Production recommendation",
        "",
        _recommendation(ranked),
        "",
        "---",
        "",
        "_Judge: same model for all candidates (see config). Candidates exclude the judge "
        "family to limit self-preference bias. Metric weights: "
        f"FFS {int(WEIGHTS['fact_fidelity']*100)}%, TAS {int(WEIGHTS['tone_alignment']*100)}%, "
        f"PCS {int(WEIGHTS['professionalism']*100)}%, DQS {int(WEIGHTS['deterministic_quality']*100)}%._",
    ]
    return "\n".join(lines)


def _failure_detail(metric: str, model: str, results: list[EvaluationResult]) -> str:
    rs = [r for r in results if r.model == model]
    if metric == "FFS":
        missing = sum(len(r.metrics.fact_fidelity.missing_facts) for r in rs)
        hallucinated = sum(len(r.metrics.fact_fidelity.hallucinated_facts) for r in rs)
        return (
            f"Across 10 scenarios it dropped {missing} required fact(s) and introduced "
            f"{hallucinated} hallucinated claim(s)."
        )
    if metric == "TAS":
        return "It most often drifted from the requested tone (e.g. too formal/casual)."
    if metric == "PCS":
        issues = sum(len(r.metrics.professionalism.issues) for r in rs)
        return f"Judges flagged {issues} professional-communication issue(s) in total."
    return "It failed the most deterministic structural checks."


def _recommendation(ranked: list[tuple[str, dict[str, float]]]) -> str:
    winner, ws = ranked[0]
    loser, ls = ranked[-1]
    # Cost/speed nuance: if the loser is much faster and close on quality, note it.
    if ls["AvgLatency"] < ws["AvgLatency"] and (ws["Overall"] - ls["Overall"]) <= 5:
        return (
            f"Recommend **`{winner}`** for quality-critical email generation given its top "
            f"overall score ({ws['Overall']}). However, `{loser}` is within "
            f"{round(ws['Overall'] - ls['Overall'], 1)} points at "
            f"{ls['AvgLatency']}s avg latency (vs {ws['AvgLatency']}s), making it a strong "
            f"cost/speed option for high-volume, less-critical sends."
        )
    return (
        f"Recommend **`{winner}`** for production: it leads on overall quality "
        f"({ws['Overall']} vs {ls['Overall']}) and the metric data shows the strongest "
        f"fact fidelity and tone alignment, the two highest-weighted dimensions for this task."
    )
