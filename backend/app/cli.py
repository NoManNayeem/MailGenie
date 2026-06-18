"""Command-line entry point for running the benchmark and writing reports.

Usage:
    uv run python -m app.cli benchmark            # run all configured models
    uv run python -m app.cli benchmark --models openai:gpt-5.4 groq:openai/gpt-oss-120b
"""

from __future__ import annotations

import argparse
import asyncio

from app.benchmark import run_benchmark, write_reports


def main() -> None:
    parser = argparse.ArgumentParser(prog="mailgenie")
    sub = parser.add_subparsers(dest="command", required=True)

    bench = sub.add_parser("benchmark", help="Run the full benchmark and write reports")
    bench.add_argument(
        "--models",
        nargs="+",
        default=None,
        help="PydanticAI model strings; defaults to MODEL_A and MODEL_B from config",
    )

    args = parser.parse_args()

    if args.command == "benchmark":
        results = asyncio.run(run_benchmark(args.models))
        paths = write_reports(results)
        print(f"Evaluated {len(results)} (scenario × model) pairs.")
        for kind, path in paths.items():
            print(f"  {kind:9} -> {path}")


if __name__ == "__main__":
    main()
