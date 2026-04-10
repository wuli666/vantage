"""
Thin wrapper around the `boss` CLI (kabi-boss-cli).

The CLI ships with its own auth/session management, supports HTTP APIs
(no browser automation), and returns a structured envelope via `--json`:

    { "ok": bool, "schema_version": "1", "data": ..., "error": {...} }

This module runs the CLI as a subprocess, strips proxy env vars
(BOSS is a mainland site and httpx <0.28 rejects bare `socks://`),
and normalizes job rows into the shape our TS layer expects.
"""
from __future__ import annotations

import csv
import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any


# ============================================================
# Env & CLI resolution
# ============================================================


def _clean_env() -> dict[str, str]:
    """Return environment with all proxy vars stripped."""
    env = {
        k: v
        for k, v in os.environ.items()
        if k.lower() not in {"http_proxy", "https_proxy", "all_proxy"}
    }
    env["NO_PROXY"] = "*"
    return env


def _resolve_boss_cli() -> str:
    """Locate the `boss` command (kabi-boss-cli)."""
    path = shutil.which("boss")
    if not path:
        raise FileNotFoundError(
            "`boss` CLI not found. Install kabi-boss-cli: pip install kabi-boss-cli"
        )
    return path


def _run_boss(args: list[str], timeout: int = 60) -> dict[str, Any]:
    """
    Run `boss <args>` with `--json` appended, parse the envelope,
    and return a normalized dict. On CLI failure, returns a blocked
    envelope with `blocked_reason`.
    """
    cli = _resolve_boss_cli()
    full_args = [cli, *args, "--json"]

    completed = subprocess.run(
        full_args,
        capture_output=True,
        text=True,
        check=False,
        env=_clean_env(),
        timeout=timeout,
    )

    stdout = (completed.stdout or "").strip()
    stderr = (completed.stderr or "").strip()

    # Try to parse the JSON envelope (stdout only — Rich output goes to stderr)
    envelope: dict[str, Any] | None = None
    if stdout:
        try:
            envelope = json.loads(stdout)
        except json.JSONDecodeError:
            pass

    if envelope is None:
        return {
            "ok": False,
            "blocked_reason": "cli_error",
            "message": stderr[-400:] or "boss CLI returned no output",
        }

    # Structured envelope: handle error cases by inspecting the error message
    if not envelope.get("ok", False):
        err = envelope.get("error") or {}
        message = str(err.get("message", ""))

        if "code=36" in message or "异常行为" in message:
            return {
                "ok": False,
                "blocked_reason": "account_restricted",
                "message": "BOSS 账号存在异常行为，已被临时风控。请在 BOSS APP 或网页正常浏览一段时间后重试。",
            }
        if "未登录" in message or "登录" in message or "cookie" in message.lower():
            return {
                "ok": False,
                "blocked_reason": "login_required",
                "message": "BOSS CLI 未登录。请运行 boss login --cookie-source chrome 同步登录态。",
            }

        return {
            "ok": False,
            "blocked_reason": "api_error",
            "message": message or "boss CLI returned an unknown error",
        }

    return envelope


# ============================================================
# Job mapping
# ============================================================


def _normalize_job(row: dict[str, Any]) -> dict[str, Any]:
    """Map a boss CLI job row into our internal shape."""
    job_id = (
        row.get("securityId")
        or row.get("encryptJobId")
        or row.get("jobId")
        or row.get("id")
    )
    if not job_id:
        return {}

    skills = row.get("skills") or row.get("jobLabels") or []
    if isinstance(skills, str):
        skills = [s.strip() for s in skills.split(",") if s.strip()]

    labels = []
    for key in ("areaDistrict", "businessDistrict", "company_stage"):
        value = row.get(key)
        if value:
            labels.append(value)

    return {
        "id": str(job_id),
        "title": row.get("jobName") or row.get("title") or "",
        "company": row.get("brandName") or row.get("company") or "",
        "city": row.get("cityName") or row.get("city"),
        "salary": row.get("salaryDesc") or row.get("salary"),
        "labels": labels,
        "skills": skills,
        "experience": row.get("jobExperience") or row.get("experience"),
        "degree": row.get("jobDegree") or row.get("degree"),
        "area": row.get("areaDistrict") or row.get("area"),
        "industry": row.get("company_industry") or row.get("industry"),
        "scale": row.get("company_scale") or row.get("scale"),
        "stage": row.get("company_stage") or row.get("stage"),
        "address": row.get("address"),
        "hrName": row.get("bossName") or row.get("hrName"),
        "hrTitle": row.get("bossTitle") or row.get("hrTitle"),
        "jd": row.get("jd") or row.get("postDescription") or "",
    }


def parse_boss_tools_jobs(rows: list[dict[str, Any]]) -> dict[str, Any]:
    """Normalize a list of raw boss CLI rows into our internal shape."""
    jobs = [job for row in rows if (job := _normalize_job(row))]
    return {"inserted": len(jobs), "jobs": jobs}


# ============================================================
# Public API
# ============================================================


def search_jobs_via_boss_tools(
    *,
    keyword: str,
    city: str | None = None,
    pages: int = 3,
    detail: bool = True,  # kept for backwards compat; CLI returns details by default
) -> dict[str, Any]:
    """
    Search jobs via `boss search` CLI.

    Returns a dict in the same shape as before:
      { "inserted": int, "jobs": [...] }
    or an error dict with `blocked_reason` if the CLI reported a problem.
    """
    # boss CLI uses --page (singular) and only supports one page at a time.
    # We paginate here to match the old `--pages N` behavior.
    all_jobs: list[dict[str, Any]] = []
    last_error: dict[str, Any] | None = None

    for page in range(1, pages + 1):
        args = ["search", keyword, "--page", str(page)]
        if city:
            args.extend(["--city", city])

        envelope = _run_boss(args, timeout=60)

        if not envelope.get("ok", False):
            # First page failed — surface the error
            if page == 1:
                return {"jobs": [], **envelope}
            # Later pages failed — stop paginating but keep what we have
            last_error = envelope
            break

        data = envelope.get("data") or {}
        # boss search returns { jobList: [...], ... } under data
        job_list = data.get("jobList") if isinstance(data, dict) else None
        if not job_list:
            job_list = data if isinstance(data, list) else []

        if not job_list:
            break  # no more results

        all_jobs.extend(job_list)

    result = parse_boss_tools_jobs(all_jobs)
    if last_error and not result["jobs"]:
        result.update(last_error)
    return result


def recommend_jobs_via_boss_tools(
    *,
    page: int = 1,
) -> dict[str, Any]:
    """Fetch recommended jobs based on the user's BOSS profile preferences."""
    envelope = _run_boss(["recommend", "--page", str(page)], timeout=60)
    if not envelope.get("ok", False):
        return {"jobs": [], **envelope}

    data = envelope.get("data") or {}
    job_list = data.get("jobList") if isinstance(data, dict) else data
    if not isinstance(job_list, list):
        job_list = []
    return parse_boss_tools_jobs(job_list)


def get_boss_status() -> dict[str, Any]:
    """Return the CLI login status envelope."""
    try:
        return _run_boss(["status"], timeout=15)
    except Exception as e:
        return {"ok": False, "blocked_reason": "cli_error", "message": str(e)}


def get_boss_me() -> dict[str, Any]:
    """Fetch the user's BOSS profile + job preferences."""
    envelope = _run_boss(["me"], timeout=15)
    if not envelope.get("ok", False):
        return envelope
    # Normalize — pluck fields we care about
    data = envelope.get("data") or {}
    return {
        "ok": True,
        "data": {
            "name": data.get("name") or data.get("userName"),
            "position": data.get("position") or data.get("jobName"),
            "city": data.get("city") or data.get("cityName"),
            "expectedSalary": data.get("expectSalary") or data.get("expectedSalary"),
            "expectedPositions": (
                data.get("expectPositions")
                or data.get("expectedPositions")
                or data.get("expectPositionList")
                or []
            ),
            "raw": data,
        },
    }


def greet_job(security_id: str, lid: str | None = None) -> dict[str, Any]:
    """Send a 'greet' (apply) to a specific BOSS job."""
    args = ["greet", security_id]
    if lid:
        args.extend(["--lid", lid])
    return _run_boss(args, timeout=30)


def get_job_detail(security_id: str) -> dict[str, Any]:
    """
    Fetch full job detail via `boss detail <securityId>`.
    Returns normalized { postDescription, position, location, ... } or error envelope.
    """
    envelope = _run_boss(["detail", security_id], timeout=20)
    if not envelope.get("ok", False):
        return envelope

    data = envelope.get("data") or {}
    job_info = data.get("jobInfo") or {}
    boss_info = data.get("bossInfo") or {}
    brand_info = data.get("brandComInfo") or {}

    return {
        "ok": True,
        "data": {
            "postDescription": job_info.get("postDescription", ""),
            "positionName": job_info.get("positionName", ""),
            "experienceName": job_info.get("experienceName", ""),
            "degreeName": job_info.get("degreeName", ""),
            "salaryDesc": job_info.get("salaryDesc", ""),
            "locationName": job_info.get("locationName", ""),
            "address": job_info.get("address", ""),
            "jobStatusDesc": job_info.get("jobStatusDesc", ""),
            "showSkills": job_info.get("showSkills", []),
            "bossName": boss_info.get("name", ""),
            "bossTitle": boss_info.get("title", ""),
            "bossActiveTime": boss_info.get("activeTimeDesc", ""),
            "brandName": brand_info.get("brandName", ""),
            "brandIndustry": brand_info.get("brandIndustry", ""),
            "brandStage": brand_info.get("stage", ""),
            "brandScale": brand_info.get("scale", ""),
            "brandIntroduction": brand_info.get("introduction", ""),
            "brandWelfare": brand_info.get("welfareList", []),
        },
    }


def enrich_jobs_with_details(
    jobs: list[dict[str, Any]],
    max_count: int = 30,
    on_progress: Any = None,  # callable(done, total)
    on_item_done: Any = None,  # callable(enriched_job) — fires after each successful merge
) -> list[dict[str, Any]]:
    """
    Call `boss detail` for each job (up to max_count) and merge the
    postDescription + other details back into the job dict.
    Runs sequentially with a small delay to avoid anti-bot rate-limit.

    Callers can pass `on_item_done` to stream enriched jobs to disk as
    they arrive (so the dashboard can show them without waiting for the
    whole batch).
    """
    import time

    enriched = []
    to_enrich = jobs[:max_count]
    total = len(to_enrich)

    for idx, job in enumerate(to_enrich):
        sec_id = job.get("id") or job.get("sourceJobId") or ""
        if not sec_id:
            enriched.append(job)
            if on_item_done:
                try:
                    on_item_done(job)
                except Exception:
                    pass
            continue

        merged = job
        try:
            result = get_job_detail(sec_id)
            if result.get("ok"):
                d = result.get("data") or {}
                # Merge — prefer detail fields over search stubs
                merged = {
                    **job,
                    "jd": d.get("postDescription") or job.get("jd", ""),
                    "address": d.get("address") or job.get("address", ""),
                    "hrActiveTime": d.get("bossActiveTime"),
                    "brandIntroduction": d.get("brandIntroduction", ""),
                }
        except Exception:
            pass
        enriched.append(merged)

        if on_item_done:
            try:
                on_item_done(merged)
            except Exception:
                pass

        if on_progress:
            try:
                on_progress(idx + 1, total)
            except Exception:
                pass

        # Small delay between detail calls to avoid anti-bot
        if idx < total - 1:
            time.sleep(0.8)

    # Append any remaining (non-enriched) jobs
    enriched.extend(jobs[max_count:])
    return enriched


def login_via_cookie_source(source: str = "chrome") -> dict[str, Any]:
    """
    Import cookies from a local browser into the boss CLI.
    Equivalent to running `boss login --cookie-source chrome` manually.
    """
    cli = _resolve_boss_cli()
    completed = subprocess.run(
        [cli, "login", "--cookie-source", source, "--json"],
        capture_output=True,
        text=True,
        check=False,
        env=_clean_env(),
        timeout=30,
    )
    stdout = (completed.stdout or "").strip()
    try:
        return json.loads(stdout)
    except json.JSONDecodeError:
        return {
            "ok": False,
            "blocked_reason": "cli_error",
            "message": completed.stderr[-400:] or "boss login returned no output",
        }


# ============================================================
# Legacy export file readers (kept for fallback)
# ============================================================


def resolve_boss_tools_dir() -> str:
    candidates = [
        os.environ.get("BOSS_TOOLS_DIR"),
        "/tmp/boss-tools",
        str(Path.home() / "Downloads" / "boss-tools"),
    ]

    for candidate in candidates:
        if candidate and Path(candidate).is_dir():
            return candidate

    raise FileNotFoundError("boss-tools directory not found")


def resolve_latest_boss_export() -> str:
    boss_tools_dir = Path(resolve_boss_tools_dir())
    candidates = [
        *boss_tools_dir.glob("*.csv"),
        *boss_tools_dir.glob("*.xlsx"),
        *boss_tools_dir.glob("*.xlsm"),
    ]

    if not candidates:
        raise FileNotFoundError("No boss-tools export file found")

    latest = max(candidates, key=lambda path: path.stat().st_mtime)
    return str(latest)


def _map_export_row(row: dict[str, Any]) -> dict[str, Any]:
    link = row.get("链接") or row.get("link") or ""
    job_id = ""
    if "job_detail/" in link:
        job_id = link.split("job_detail/", 1)[1].split(".html", 1)[0]
    if not job_id:
        job_id = (
            row.get("securityId")
            or row.get("encryptJobId")
            or row.get("岗位ID")
            or row.get("jobId")
            or row.get("岗位名称")
        )

    skills_raw = row.get("技能标签") or row.get("skills") or ""
    skills = [
        part.strip()
        for part in str(skills_raw).replace("，", ",").split(",")
        if part.strip()
    ]

    return {
        "id": str(job_id),
        "title": row.get("岗位名称") or row.get("jobName") or "",
        "company": row.get("公司") or row.get("brandName") or "",
        "city": row.get("城市") or row.get("cityName"),
        "salary": row.get("薪资") or row.get("salaryDesc"),
        "labels": [value for value in [row.get("区域"), row.get("商圈")] if value],
        "skills": skills,
        "experience": row.get("经验") or row.get("jobExperience"),
        "degree": row.get("学历") or row.get("jobDegree"),
        "area": row.get("区域") or row.get("areaDistrict"),
        "industry": row.get("行业") or row.get("company_industry"),
        "scale": row.get("公司规模") or row.get("company_scale"),
        "stage": row.get("融资阶段") or row.get("company_stage"),
        "address": row.get("地址") or row.get("详细地址"),
        "hrName": row.get("HR") or row.get("bossName"),
        "hrTitle": row.get("HR职位") or row.get("bossTitle"),
        "jd": row.get("职位描述(JD)") or row.get("jd") or row.get("postDescription") or "",
    }


def load_jobs_from_boss_export(export_path: str) -> dict[str, Any]:
    file_path = Path(export_path)
    suffix = file_path.suffix.lower()

    if suffix == ".csv":
        with file_path.open("r", encoding="utf-8-sig", newline="") as file:
            rows = list(csv.DictReader(file))
        return parse_boss_tools_jobs([_map_export_row(row) for row in rows])

    if suffix in {".xlsx", ".xlsm"}:
        try:
            from openpyxl import load_workbook  # type: ignore
        except ImportError as exc:
            raise RuntimeError("openpyxl is required to read xlsx exports") from exc

        workbook = load_workbook(file_path, read_only=True, data_only=True)
        sheet = workbook.active
        rows = list(sheet.iter_rows(values_only=True))
        if not rows:
            return {"inserted": 0, "jobs": []}

        headers = [str(cell) if cell is not None else "" for cell in rows[0]]
        data_rows = [
            {headers[index]: row[index] for index in range(min(len(headers), len(row)))}
            for row in rows[1:]
        ]
        return parse_boss_tools_jobs([_map_export_row(row) for row in data_rows])

    raise ValueError(f"Unsupported export format: {file_path.suffix}")
