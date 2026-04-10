import json
import os
import subprocess
from pathlib import Path
from typing import Any

from agent_service.boss_tools import (
    get_boss_me,
    greet_job,
    load_jobs_from_boss_export,
    recommend_jobs_via_boss_tools,
    resolve_latest_boss_export,
    search_jobs_via_boss_tools,
)
from agent_service.playwright_scan import search_jobs_via_playwright


PROJECT_ROOT = Path(__file__).parent.parent
PROFILE_FILE = PROJECT_ROOT / "data" / "profile.json"
ARCHETYPES_FILE = PROJECT_ROOT / "data" / "archetypes.json"


def _read_json(path: Path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _resolve_search_keywords() -> list[str]:
    """
    Derive search keywords from the user's Vantage profile, NOT from
    the BOSS account's own preferences. Priority:
      1. profile.json → targetRoles (what the user typed in onboarding)
      2. archetypes.json → each archetype's `name` or `target_keywords`
      3. BOSS_SEARCH_KEYWORD env var
      4. Hard fallback: '后端'
    """
    profile = _read_json(PROFILE_FILE, {}) or {}
    target_roles_raw = profile.get("targetRoles", "")
    if isinstance(target_roles_raw, str):
        keywords = [k.strip() for k in target_roles_raw.split(",") if k.strip()]
    elif isinstance(target_roles_raw, list):
        keywords = [str(k).strip() for k in target_roles_raw if str(k).strip()]
    else:
        keywords = []

    if keywords:
        return keywords[:5]  # cap at 5

    archetypes = _read_json(ARCHETYPES_FILE, []) or []
    archetype_keywords: list[str] = []
    for a in archetypes:
        # Prefer the archetype name itself (human-readable, concrete)
        name = a.get("name")
        if name:
            archetype_keywords.append(str(name))
    if archetype_keywords:
        return archetype_keywords[:4]

    fallback = (
        os.environ.get("BOSS_SEARCH_KEYWORD")
        or os.environ.get("BOSS_AGENT_SEARCH_KEYWORD")
        or "后端"
    )
    return [fallback]


def _scan_jobs() -> dict[str, Any]:
    city = (
        os.environ.get("BOSS_SEARCH_CITY")
        or os.environ.get("BOSS_AGENT_SEARCH_CITY")
    )
    pages = int(
        os.environ.get("BOSS_SEARCH_PAGES")
        or os.environ.get("BOSS_AGENT_SEARCH_PAGES")
        or "1"
    )
    export_path = (
        os.environ.get("BOSS_TOOLS_EXPORT_PATH")
        or os.environ.get("BOSS_AGENT_EXPORT_PATH")
    )

    keywords = _resolve_search_keywords()

    # Multi-source scan:
    #   1. Primary: `boss search <kw>` for each keyword derived from the user's CV.
    #      These jobs get source='search' (higher weight in analysis).
    #   2. Supplementary: `boss recommend` (BOSS's own recommendations based on
    #      the BOSS account profile). These get source='recommend' (lower weight).
    # Deduplicate across all sources by id — search results take precedence.
    all_jobs: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    last_blocked: dict[str, Any] | None = None

    def _ingest(result: dict[str, Any], source: str) -> None:
        for job in result.get("jobs", []):
            job_id = str(job.get("id") or "")
            if not job_id or job_id in seen_ids:
                continue
            seen_ids.add(job_id)
            all_jobs.append({**job, "source": source})

    # Primary: CV-keyword search (higher weight)
    for keyword in keywords:
        try:
            result = search_jobs_via_boss_tools(
                keyword=keyword,
                city=city,
                pages=pages,
                detail=True,
            )
        except Exception:
            continue

        if result.get("blocked_reason"):
            last_blocked = result
            continue

        _ingest(result, source="search")

    # Supplementary: BOSS recommendations (lower weight, only first page)
    try:
        rec_result = recommend_jobs_via_boss_tools(page=1)
        if not rec_result.get("blocked_reason"):
            _ingest(rec_result, source="recommend")
        elif last_blocked is None:
            last_blocked = rec_result
    except Exception:
        pass

    if all_jobs:
        return {"inserted": len(all_jobs), "jobs": all_jobs}

    # If every search was blocked, surface that
    if last_blocked:
        return {"jobs": [], **last_blocked}

    # Fallback: most recent CSV/XLSX export
    try:
        if export_path:
            return load_jobs_from_boss_export(export_path)
        latest_export = resolve_latest_boss_export()
        return load_jobs_from_boss_export(latest_export)
    except Exception:
        pass

    # Last resort: Playwright
    try:
        result = search_jobs_via_playwright(keyword=keywords[0], city=city)
        if result.get("jobs"):
            return result
    except Exception:
        pass

    return {
        "inserted": 0,
        "jobs": [],
        "blocked_reason": "login_required",
        "message": "All scan sources returned empty. Re-login may be required.",
    }


def execute_action(action: dict[str, Any]) -> dict[str, Any]:
    if action["type"] == "scan_jobs":
        return _scan_jobs()

    if action["type"] == "boss_me":
        return get_boss_me()

    if action["type"] == "greet_job":
        return greet_job(
            security_id=action["securityId"],
            lid=action.get("lid"),
        )

    completed = subprocess.run(
        ["npx", "tsx", "scripts/agent_action.ts", json.dumps(action, ensure_ascii=False)],
        capture_output=True,
        text=True,
        check=True,
    )

    return json.loads(completed.stdout)
