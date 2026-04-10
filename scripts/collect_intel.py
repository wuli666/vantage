#!/usr/bin/env python3
"""
CLI wrapper around agent_service.company_intel.collect_company_intel.

Usage:
    python3 scripts/collect_intel.py --company "浙江大华"

Outputs a single JSON object on stdout with the full intel card.
Progress messages go to stderr.
"""
import argparse
import json
import os
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).parent.parent
os.chdir(PROJECT_ROOT)
sys.path.insert(0, str(PROJECT_ROOT))

from agent_service.company_intel import collect_company_intel  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--company", required=True)
    parser.add_argument(
        "--platforms",
        default="zhihu,xhs",
        help="Comma-separated platform list (zhihu, xhs, dy)",
    )
    parser.add_argument(
        "--extra-keywords",
        default="面试 工作",
        help="Extra search keywords appended after the company name",
    )
    args = parser.parse_args()

    platforms = [p.strip() for p in args.platforms.split(",") if p.strip()]

    def on_progress(stage: str) -> None:
        print(f"[intel] {stage}", file=sys.stderr, flush=True)

    try:
        result = collect_company_intel(
            args.company,
            platforms=platforms,
            extra_keywords=args.extra_keywords,
            on_progress=on_progress,
        )
    except Exception as e:
        print(
            json.dumps(
                {"ok": False, "error": f"{type(e).__name__}: {e}"},
                ensure_ascii=False,
            )
        )
        return 1

    print(json.dumps(result, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
