"""Command-line entry point for running the benchmark and writing reports.

Usage:
    uv run python -m app.cli benchmark                       # both strategies (A vs B)
    uv run python -m app.cli benchmark --strategies advanced baseline
    uv run python -m app.cli report                          # rebuild reports from results.json
"""

from __future__ import annotations

import argparse
import asyncio
import json

from app.benchmark import (
    REPORTS_DIR,
    run_benchmark,
    run_cross_model,
    write_reports,
)
from app.schemas import EvaluationResult


def main() -> None:
    parser = argparse.ArgumentParser(prog="mailgenie")
    sub = parser.add_subparsers(dest="command", required=True)

    bench = sub.add_parser("benchmark", help="Run the full benchmark and write reports")
    bench.add_argument(
        "--strategies",
        nargs="+",
        default=None,
        help="Prompting strategies to compare; defaults to advanced + baseline",
    )

    sub.add_parser(
        "report",
        help="Rebuild report files from the existing results.json (no LLM calls)",
    )

    cross = sub.add_parser(
        "cross-model",
        help="Run A-vs-B on several models and add a cross-model comparison to the report",
    )
    cross.add_argument(
        "--models",
        nargs="+",
        default=["openai:gpt-5.4", "openai:gpt-5.4-mini"],
        help="Models to compare (the first is used as the primary detailed report)",
    )

    args = parser.parse_args()

    if args.command == "benchmark":
        results = asyncio.run(run_benchmark(args.strategies))
        paths = write_reports(results)
        print(f"Evaluated {len(results)} (scenario × strategy) pairs.")
        for kind, path in paths.items():
            print(f"  {kind:9} -> {path}")

    elif args.command == "report":
        src = REPORTS_DIR / "results.json"
        if not src.exists():
            raise SystemExit("No results.json found. Run `benchmark` first.")
        data = json.loads(src.read_text())
        results = [EvaluationResult(**r) for r in data["results"]]
        paths = write_reports(results, cross_model=data.get("cross_model") or None)
        print(f"Rebuilt reports from {len(results)} cached results.")
        for kind, path in paths.items():
            print(f"  {kind:9} -> {path}")

    elif args.command == "cross-model":
        async def _run():
            # Detailed per-scenario report uses the primary (first) model.
            primary = args.models[0]
            detailed = await run_benchmark(model=primary)
            matrix = await run_cross_model(args.models)
            return detailed, matrix

        detailed, matrix = asyncio.run(_run())
        paths = write_reports(detailed, cross_model=matrix)
        models = ", ".join(args.models)
        print(f"Cross-model benchmark across: {models}")
        for kind, path in paths.items():
            print(f"  {kind:9} -> {path}")


if __name__ == "__main__":
    main()
