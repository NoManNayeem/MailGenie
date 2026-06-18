"""FastAPI application for MailGenie."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.agents.generator import generate_email
from app.agents.prompts import (
    STRATEGY_A,
    STRATEGY_LABELS,
    build_user_prompt,
    system_prompt_for,
)
from app.benchmark import REPORTS_DIR, run_benchmark, write_reports
from app.config import describe_model, get_settings
from app.dataset import load_scenarios
from app.evals.aggregator import WEIGHTS, evaluate_email
from app.evals.metrics import METRIC_DEFINITIONS
from app.schemas import (
    EmailRequest,
    EvaluateRequest,
    EvaluationResult,
    GenerateResponse,
)

settings = get_settings()

app = FastAPI(
    title="MailGenie API",
    description="Agentic email generation & evaluation platform",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/config")
def config() -> dict:
    return {
        "generation_model": settings.generation_model,
        "judge_model": settings.judge_model,
        "generation_model_info": describe_model(settings.generation_model),
        "judge_model_info": describe_model(settings.judge_model),
        "strategy_labels": STRATEGY_LABELS,
        "weights": WEIGHTS,
        "metric_definitions": METRIC_DEFINITIONS,
    }


@app.get("/scenarios")
def scenarios() -> list[dict]:
    return [s.model_dump() for s in load_scenarios()]


@app.post("/prompt-preview")
def prompt_preview(req: EmailRequest, strategy: str = STRATEGY_A) -> dict[str, str]:
    """Return the system + user prompt that would be sent (for the Compose 'Prompt' tab)."""
    return {
        "strategy": strategy,
        "system_prompt": system_prompt_for(strategy),
        "user_prompt": build_user_prompt(req, strategy),
    }


@app.post("/generate", response_model=GenerateResponse)
async def generate(req: EmailRequest, strategy: str = STRATEGY_A) -> GenerateResponse:
    try:
        email, latency = await generate_email(req, strategy=strategy)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Generation failed: {exc}") from exc
    return GenerateResponse(email=email, strategy=strategy, latency_seconds=round(latency, 3))


@app.post("/evaluate", response_model=EvaluationResult)
async def evaluate(payload: EvaluateRequest) -> EvaluationResult:
    strategy = payload.strategy or STRATEGY_A
    try:
        email, latency = await generate_email(payload.request, strategy=strategy)
        metrics, summary = await evaluate_email(
            payload.request, email, reference=payload.reference_email
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Evaluation failed: {exc}") from exc
    return EvaluationResult(
        scenario_name="ad-hoc",
        strategy=strategy,
        email=email,
        metrics=metrics,
        summary=summary,
        latency_seconds=round(latency, 3),
    )


@app.post("/benchmark")
async def benchmark(strategies: list[str] | None = None) -> dict:
    """Run the full benchmark over all scenarios and (re)write report files."""
    try:
        results = await run_benchmark(strategies)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Benchmark failed: {exc}") from exc
    paths = write_reports(results)
    return {"evaluated": len(results), "reports": paths}


@app.get("/report")
def report() -> dict:
    """Return the most recent benchmark report (results.json)."""
    path = REPORTS_DIR / "results.json"
    if not path.exists():
        raise HTTPException(
            status_code=404,
            detail="No report yet. Run POST /benchmark or `python -m app.cli benchmark`.",
        )
    return json.loads(path.read_text())


@app.get("/report/analysis", response_model=None)
def report_analysis() -> dict[str, str]:
    path: Path = REPORTS_DIR / "analysis.md"
    if not path.exists():
        raise HTTPException(status_code=404, detail="No analysis yet. Run the benchmark.")
    return {"markdown": path.read_text()}
