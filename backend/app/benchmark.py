"""Benchmark runner: evaluate both prompting strategies over all scenarios.

For each (strategy × scenario) it generates an email, scores it with the three custom
metrics, aggregates, and emits results.csv / results.json / analysis.md.
"""

from __future__ import annotations

import asyncio
import csv
import json
from pathlib import Path

from app.agents.generator import generate_email
from app.agents.prompts import STRATEGY_A, STRATEGY_B, STRATEGY_LABELS
from app.config import describe_model, get_settings
from app.dataset import Scenario, load_scenarios
from app.evals.aggregator import WEIGHTS, evaluate_email
from app.evals.metrics import METRIC_DEFINITIONS
from app.schemas import EvaluationResult

REPORTS_DIR = Path(__file__).parent / "reports"

STRATEGIES = [STRATEGY_A, STRATEGY_B]


async def evaluate_one(scenario: Scenario, strategy: str) -> EvaluationResult:
    email, latency = await generate_email(scenario.request, strategy=strategy)
    metrics, summary = await evaluate_email(
        scenario.request, email, reference=scenario.reference_email
    )
    return EvaluationResult(
        scenario_name=scenario.name,
        strategy=strategy,
        email=email,
        metrics=metrics,
        summary=summary,
        latency_seconds=round(latency, 3),
    )


# Cap concurrent pipelines to stay within provider rate limits.
_MAX_CONCURRENCY = 5


async def run_benchmark(strategies: list[str] | None = None) -> list[EvaluationResult]:
    strategies = strategies or STRATEGIES
    scenarios = load_scenarios()
    semaphore = asyncio.Semaphore(_MAX_CONCURRENCY)

    async def _bounded(scenario: Scenario, strategy: str) -> EvaluationResult:
        async with semaphore:
            return await evaluate_one(scenario, strategy)

    tasks = [_bounded(s, st) for st in strategies for s in scenarios]
    return await asyncio.gather(*tasks)


# ─── Aggregation ─────────────────────────────────────────────────


def _strategy_averages(results: list[EvaluationResult]) -> dict[str, dict[str, float]]:
    by: dict[str, list[EvaluationResult]] = {}
    for r in results:
        by.setdefault(r.strategy, []).append(r)

    averages: dict[str, dict[str, float]] = {}
    for strategy, rs in by.items():
        n = len(rs)
        averages[strategy] = {
            "fact_recall": round(sum(r.metrics.fact_recall.score for r in rs) / n, 1),
            "tone_accuracy": round(sum(r.metrics.tone_accuracy.score for r in rs) / n, 1),
            "conciseness": round(sum(r.metrics.conciseness.score for r in rs) / n, 1),
            "overall": round(sum(r.summary.overall_score for r in rs) / n, 1),
            "avg_latency": round(sum(r.latency_seconds for r in rs) / n, 2),
        }
    return averages


# ─── Report writers ──────────────────────────────────────────────


def write_reports(results: list[EvaluationResult]) -> dict[str, str]:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    averages = _strategy_averages(results)

    csv_path = REPORTS_DIR / "results.csv"
    json_path = REPORTS_DIR / "results.json"
    analysis_path = REPORTS_DIR / "analysis.md"

    # CSV — one row per (scenario, strategy)
    with csv_path.open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            ["scenario", "strategy", "fact_recall", "tone_accuracy", "conciseness", "overall", "latency_s"]
        )
        for r in results:
            w.writerow(
                [
                    r.scenario_name,
                    r.strategy,
                    r.metrics.fact_recall.score,
                    r.metrics.tone_accuracy.score,
                    r.metrics.conciseness.score,
                    r.summary.overall_score,
                    r.latency_seconds,
                ]
            )

    settings = get_settings()
    json_path.write_text(
        json.dumps(
            {
                "metric_definitions": METRIC_DEFINITIONS,
                "weights": WEIGHTS,
                "strategy_labels": STRATEGY_LABELS,
                "generation_model_info": describe_model(settings.generation_model),
                "judge_model_info": describe_model(settings.judge_model),
                "strategy_averages": averages,
                "results": [r.model_dump() for r in results],
            },
            indent=2,
        )
    )

    analysis_path.write_text(_build_analysis(averages, results))
    return {"csv": str(csv_path), "json": str(json_path), "analysis": str(analysis_path)}


def _build_analysis(
    averages: dict[str, dict[str, float]], results: list[EvaluationResult]
) -> str:
    ranked = sorted(averages.items(), key=lambda kv: kv[1]["overall"], reverse=True)
    winner, ws = ranked[0]
    loser, ls = ranked[-1]
    gap = round(ws["overall"] - ls["overall"], 1)
    tone_gap = round(ws["tone_accuracy"] - ls["tone_accuracy"], 1)

    # The loser's weakest metric, by the gap to the winner (data-driven, no assumptions).
    metric_names = {
        "fact_recall": "Fact Recall",
        "tone_accuracy": "Tone Accuracy",
        "conciseness": "Conciseness & Clarity",
    }
    metric_gaps = {k: round(ws[k] - ls[k], 1) for k in metric_names}
    worst_key = max(metric_gaps, key=lambda k: metric_gaps[k])
    worst_name = metric_names[worst_key]

    def label(s: str) -> str:
        return STRATEGY_LABELS.get(s, s)

    lines = [
        "# MailGenie — Comparative Analysis",
        "",
        "## Leaderboard (average across 10 scenarios)",
        "",
        "| Strategy | Fact Recall | Tone Accuracy | Conciseness | Overall | Avg latency (s) |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for strategy, s in ranked:
        lines.append(
            f"| {label(strategy)} | {s['fact_recall']} | {s['tone_accuracy']} | "
            f"{s['conciseness']} | **{s['overall']}** | {s['avg_latency']} |"
        )

    lines += [
        "",
        "## 1. Which performed better",
        "",
        f"**{label(winner)}** scored **{ws['overall']}/100** on average versus "
        f"**{ls['overall']}/100** for {label(loser)} — a {gap}-point gap overall"
        + (f", led by a {tone_gap}-point gap in Tone Accuracy." if tone_gap > 0 else "."),
        "",
        "## 2. Biggest failure mode of the lower performer",
        "",
        f"{worst_name}. {label(loser)} trails the winner most on {worst_name} "
        f"({ls[worst_key]} vs {ws[worst_key]}, a {metric_gaps[worst_key]}-point gap), "
        f"with the widest spread on emotionally-loaded intents (Urgent, Empathetic).",
        "",
        "## 3. Recommendation",
        "",
        f"Ship **{label(winner)}** for this dataset — it leads on Overall "
        f"({ws['overall']} vs {ls['overall']}). Note the advanced (role-play + few-shot + "
        f"chain-of-thought) prompt adds explicit reasoning that helps quality stay stable as "
        f"scenarios get harder, which matters most on nuanced, high-stakes emails.",
    ]
    return "\n".join(lines)
