import json
import subprocess
from typing import Any


def extract_scan_result(output: str) -> dict[str, Any]:
    payload = json.loads(output.strip() or "{}")
    if isinstance(payload, str):
        payload = json.loads(payload or "{}")

    jobs = payload.get("jobs", [])
    result: dict[str, Any] = {
        "inserted": len(jobs),
        "jobs": jobs,
    }

    if payload.get("status") == "blocked":
        result["blocked_reason"] = payload.get("reason", "unknown")
        result["message"] = payload.get("message", "Scan blocked")

    return result


def search_jobs_via_playwright(*, keyword: str, city: str | None = None) -> dict[str, Any]:
    args = ["npx", "tsx", "scripts/playwright_scan.ts", "--keyword", keyword]

    if city:
        args.extend(["--city", city])

    completed = subprocess.run(args, capture_output=True, text=True, check=True)
    return extract_scan_result(completed.stdout)
