"""Command-line entry point for running the benchmark and writing reports.

Usage:
    uv run python -m app.cli benchmark                       # both strategies (A vs B)
    uv run python -m app.cli benchmark --strategies advanced baseline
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
        "--strategies",
        nargs="+",
        default=None,
        help="Prompting strategies to compare; defaults to advanced + baseline",
    )

    args = parser.parse_args()

    if args.command == "benchmark":
        results = asyncio.run(run_benchmark(args.strategies))
        paths = write_reports(results)
        print(f"Evaluated {len(results)} (scenario × strategy) pairs.")
        for kind, path in paths.items():
            print(f"  {kind:9} -> {path}")


if __name__ == "__main__":
    main()
