#!/usr/bin/env python3
"""
Agent background loop. Runs independently after being spawned by the API.

Pipeline:
  1. scan_jobs (via existing agent_service executor)
  2. If blocked (no login): write state 'needs_login', exit
  3. For each new job: analyze via archetype_ops.analyze_job
  4. Save results to data/boss-jobs.json + data/boss-drafts.json
  5. Write final state 'done'

State file: data/agent-state.json
"""
import json
import os
import sys
import traceback
from datetime import datetime
from pathlib import Path

# Ensure we run from project root
PROJECT_ROOT = Path(__file__).parent.parent
os.chdir(PROJECT_ROOT)
sys.path.insert(0, str(PROJECT_ROOT))

from agent_service.archetype_ops import (  # noqa: E402
    analyze_job,
    batch_analyze_jobs,
    generate_archetypes,
    generate_narrative,
    generate_persona,
    generate_resume_advice,
    generate_skill_gap_advice,
)
from agent_service.executor import execute_action  # noqa: E402


DATA_DIR = PROJECT_ROOT / "data"
STATE_FILE = DATA_DIR / "agent-state.json"
ARCHETYPES_FILE = DATA_DIR / "archetypes.json"
PERSONA_FILE = DATA_DIR / "candidate-persona.json"
INSIGHTS_FILE = DATA_DIR / "market-insights.json"
JOBS_FILE = DATA_DIR / "boss-jobs.json"
DRAFTS_FILE = DATA_DIR / "boss-drafts.json"
PROJECTS_FILE = DATA_DIR / "candidate-projects.json"
PROFILE_FILE = DATA_DIR / "profile.json"


def write_state(**kwargs) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    existing = {}
    if STATE_FILE.exists():
        try:
            existing = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        except Exception:
            existing = {}
    existing.update(kwargs)
    STATE_FILE.write_text(
        json.dumps(existing, ensure_ascii=False, indent=2), encoding="utf-8"
    )


def read_json(path: Path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def write_json(path: Path, data) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def ensure_archetypes(projects: list[dict]) -> list[dict]:
    """Load existing archetypes, generate if missing."""
    existing = read_json(ARCHETYPES_FILE, None)
    if existing and isinstance(existing, list) and len(existing) > 0:
        return existing

    profile = read_json(PROFILE_FILE, {})
    target_roles_raw = profile.get("targetRoles") or profile.get("target_roles") or ""
    if isinstance(target_roles_raw, str):
        target_roles = [r.strip() for r in target_roles_raw.split(",") if r.strip()]
    else:
        target_roles = list(target_roles_raw)

    write_state(phase="generating_archetypes", message="生成职业原型中...")

    archetypes = generate_archetypes(target_roles=target_roles, projects=projects)
    write_json(ARCHETYPES_FILE, archetypes)
    return archetypes


def run_scan() -> dict:
    """Call the existing scan_jobs action."""
    write_state(phase="scanning", message="正在扫描岗位...")
    try:
        return execute_action({"type": "scan_jobs"})
    except Exception as e:
        return {"error": str(e), "jobs": []}


def normalize_scanned_job(job: dict) -> dict:
    """Map a raw BOSS CLI job dict into our local store shape."""
    raw_id = str(job.get("id") or "")
    url = f"boss://job/{raw_id}" if raw_id else job.get("url", "")

    # Prefer the real JD from `boss detail` (enriched earlier).
    # Fall back to metadata concatenation only if no real JD is available.
    real_jd = job.get("jd") or job.get("jdRaw") or ""
    if real_jd and len(real_jd) > 50:
        jd_raw = real_jd
    else:
        parts = [
            job.get("title"),
            job.get("company"),
            job.get("city"),
            job.get("salary"),
            job.get("experience"),
            job.get("degree"),
            " / ".join(job.get("labels", []) or []),
            " / ".join(job.get("skills", []) or []),
        ]
        jd_raw = " | ".join(str(p) for p in parts if p)

    return {
        "sourceJobId": raw_id,
        "url": url,
        "title": job.get("title", ""),
        "company": job.get("company", ""),
        "city": job.get("city"),
        "compensationText": job.get("salary"),
        "jdRaw": jd_raw,
        "source": job.get("source", "search"),
        "structuredFields": {
            "labels": job.get("labels") or [],
            "skills": job.get("skills") or [],
            "experience": job.get("experience"),
            "degree": job.get("degree"),
            "industry": job.get("industry"),
            "scale": job.get("scale"),
            "hrName": job.get("hrName"),
            "hrTitle": job.get("hrTitle"),
            "hrActiveTime": job.get("hrActiveTime"),
            "address": job.get("address"),
            "brandIntroduction": job.get("brandIntroduction"),
        },
        "currentState": "discovered",
    }


def merge_job(existing: list[dict], new: dict) -> list[dict]:
    """Upsert new job by url/id into existing list."""
    key = new.get("url") or new.get("id")
    if not key:
        return existing
    for i, job in enumerate(existing):
        if (job.get("url") or job.get("id")) == key:
            merged = {**job, **new}
            existing[i] = merged
            return existing
    existing.append(new)
    return existing


MAX_JOBS = 40


def enforce_job_cap(jobs: list[dict], max_count: int = MAX_JOBS) -> list[dict]:
    """Keep at most `max_count` jobs, dropping the lowest-scored ones.
    Unscored jobs (score=None) are treated as 0 so they get evicted first."""
    if len(jobs) <= max_count:
        return jobs
    ranked = sorted(jobs, key=lambda j: -(j.get("score") or 0))
    return ranked[:max_count]


def _deterministic_tiebreaker(
    analysis: dict, job: dict, projects: list[dict]
) -> int:
    """
    Small deterministic adjustment to differentiate clustered LLM scores.
    Ranges [-4, +4]. Based on:
      - Actual skill overlap count between JD and user projects
      - JD length (longer JDs = more info = more trust)
      - Source (search gets small bonus, recommend gets small penalty)
      - Recommendation strength
    """
    # Gather all unique stack/tech terms from user projects
    user_skills: set[str] = set()
    for p in projects:
        for s in p.get("stack", []):
            if s:
                user_skills.add(str(s).lower())

    jd_lower = (job.get("jdRaw") or "").lower()
    matched_count = sum(1 for skill in user_skills if skill in jd_lower)

    # LLM-reported matched skills as another signal
    llm_matched = len(analysis.get("matched_skills", []) or [])

    # Normalize skill signal: more matches = higher delta
    skill_delta = min(matched_count, 8) * 0.4  # 0 to 3.2

    # Source delta
    source = job.get("source", "search")
    source_delta = 1.5 if source == "search" else -1.0

    # JD richness — longer JD typically means better info
    jd_len = len(jd_lower)
    length_delta = 1.0 if jd_len > 800 else (-0.5 if jd_len < 200 else 0.0)

    # LLM matched count
    llm_delta = min(llm_matched, 6) * 0.25

    total = skill_delta + source_delta + length_delta + llm_delta
    # Clamp to [-4, +4]
    return int(round(max(-4.0, min(4.0, total))))


def analyze_and_save(
    job: dict, archetypes: list[dict], projects: list[dict]
) -> None:
    """Run analyze_job on a single job and persist results."""
    job_id = job.get("url") or job.get("id")
    source = job.get("source", "search")
    try:
        analysis = analyze_job(job, archetypes, projects, source=source)
    except Exception as e:
        print(f"[agent-loop] analyze failed for {job_id}: {e}", file=sys.stderr)
        return

    # Post-process: add deterministic tiebreaker to differentiate clustered scores
    llm_score = analysis.get("match_score")
    if isinstance(llm_score, (int, float)):
        delta = _deterministic_tiebreaker(analysis, job, projects)
        final_score = max(0, min(100, int(llm_score) + delta))
        analysis["match_score"] = final_score
        analysis["_llm_raw_score"] = int(llm_score)
        analysis["_tiebreaker_delta"] = delta

    # Update the job record with scores + reasons
    jobs = read_json(JOBS_FILE, [])
    for i, j in enumerate(jobs):
        if (j.get("url") or j.get("id")) == job_id:
            jobs[i] = {
                **j,
                "score": analysis.get("match_score"),
                "recommendation": analysis.get("recommendation"),
                "reasons": analysis.get("reasons", []),
                "riskPoints": analysis.get("risk_points", []),
                "matchedSkills": analysis.get("matched_skills", []),
                "missingSignals": analysis.get("missing_signals", []),
                "matchedArchetypeId": analysis.get("matched_archetype_id"),
                "source": source,
                "scoreBreakdown": analysis.get("score_breakdown"),
                "currentState": "scored",
            }
            break
    write_json(JOBS_FILE, jobs)

    # Save narrative as a draft
    narrative = analysis.get("narrative", {})
    ranked_ids = analysis.get("ranked_project_ids", [])
    ranked_projects = [p for p in projects if p.get("id") in ranked_ids]

    drafts = read_json(DRAFTS_FILE, [])
    draft = {
        "id": f"draft-{job_id}".replace("/", "-"),
        "jobId": job_id,
        "version": 1,
        "rewrittenHeadline": narrative.get("headline", ""),
        "rewrittenSummary": narrative.get("summary", ""),
        "selfIntroduction": narrative.get("self_introduction", ""),
        "opener": narrative.get("opener", ""),
        "rewrittenProjects": [
            {
                "title": p.get("title", ""),
                "summary": p.get("summary", ""),
                "outcomes": p.get("outcomes", []),
            }
            for p in ranked_projects
        ],
        "generationNotes": {
            "archetypeId": analysis.get("matched_archetype_id"),
            "rankedProjectIds": ranked_ids,
        },
    }
    # Upsert draft
    found = False
    for i, d in enumerate(drafts):
        if d.get("jobId") == job_id:
            drafts[i] = draft
            found = True
            break
    if not found:
        drafts.insert(0, draft)
    write_json(DRAFTS_FILE, drafts)


def main() -> int:
    try:
        write_state(
            status="running",
            phase="starting",
            progress={"current": 0, "total": 0},
            startedAt=datetime.utcnow().isoformat() + "Z",
            error=None,
            blocked_reason=None,
            message=None,
        )

        projects = read_json(PROJECTS_FILE, [])
        if not projects:
            write_state(
                status="error",
                phase="error",
                error="No projects found. Complete onboarding first.",
                finishedAt=datetime.utcnow().isoformat() + "Z",
            )
            return 1

        # Step 1: ensure archetypes exist
        archetypes = ensure_archetypes(projects)

        # Step 2: scan jobs
        scan_result = run_scan()

        blocked_reason = scan_result.get("blocked_reason")
        if blocked_reason:
            if blocked_reason == "account_restricted":
                # BOSS flagged account — not a login/verification issue
                write_state(
                    status="error",
                    phase="blocked",
                    blocked_reason=blocked_reason,
                    message=scan_result.get(
                        "message",
                        "BOSS 账号被风控，请在 BOSS 正常使用一会儿后重试",
                    ),
                    finishedAt=datetime.utcnow().isoformat() + "Z",
                )
                return 0

            # login_required / security_verification — both need user action
            msg_map = {
                "login_required": "需要登录 BOSS 账户以继续扫描",
                "security_verification": "BOSS 触发了安全验证，需要手动完成",
            }
            write_state(
                status="running",
                phase="needs_login",
                blocked_reason=blocked_reason,
                message=msg_map.get(blocked_reason, f"BOSS 阻止了访问：{blocked_reason}"),
            )
            return 0

        if scan_result.get("error"):
            write_state(
                status="error",
                phase="error",
                error=str(scan_result.get("error")),
                finishedAt=datetime.utcnow().isoformat() + "Z",
            )
            return 1

        new_jobs_raw = scan_result.get("jobs") or []

        # Step 2.5: enrich each job with full JD via `boss detail`
        # (search only returns metadata; detail has the postDescription text)
        write_state(
            phase="enriching",
            progress={"current": 0, "total": len(new_jobs_raw)},
            message=f"拉取 {len(new_jobs_raw)} 个岗位的详情...",
        )

        from agent_service.boss_tools import enrich_jobs_with_details  # lazy import

        def _enrich_progress(done: int, total_count: int) -> None:
            write_state(
                phase="enriching",
                progress={"current": done, "total": total_count},
                message=f"拉取详情 {done}/{total_count}",
            )

        # Stream each enriched job straight to disk so the dashboard can
        # show it before the whole batch finishes.
        existing_jobs = read_json(JOBS_FILE, [])

        def _on_enrich_item(enriched_job: dict) -> None:
            nonlocal existing_jobs
            normalized = normalize_scanned_job(enriched_job)
            existing_jobs = merge_job(existing_jobs, normalized)
            write_json(JOBS_FILE, existing_jobs)

        enriched_jobs = enrich_jobs_with_details(
            new_jobs_raw,
            max_count=30,
            on_progress=_enrich_progress,
            on_item_done=_on_enrich_item,
        )

        # Final merge pass (idempotent — covers any job that bypassed on_item_done)
        for raw in enriched_jobs:
            normalized = normalize_scanned_job(raw)
            existing_jobs = merge_job(existing_jobs, normalized)
        write_json(JOBS_FILE, existing_jobs)

        # Step 4: ensure candidate persona exists
        persona = read_json(PERSONA_FILE, None)
        if not persona or not persona.get("summary"):
            write_state(
                phase="building_persona",
                message="正在构建候选人画像...",
            )
            profile = read_json(PROFILE_FILE, {}) or {}
            basic_info = profile.get("basicInfo") or {}
            preferences = {
                "targetRoles": profile.get("targetRoles"),
                "cities": profile.get("cities"),
                "salaryMin": profile.get("salaryMin"),
                "salaryMax": profile.get("salaryMax"),
                "residence": profile.get("residence"),
            }
            persona = generate_persona(basic_info, projects, preferences)
            write_json(PERSONA_FILE, persona)

        # Step 5: batch analyze all unscored jobs at once
        to_analyze = [
            j for j in existing_jobs if not j.get("score") or not j.get("dimensions")
        ]
        total = len(to_analyze)
        write_state(
            phase="analyzing",
            progress={"current": 0, "total": total},
            message=f"批量分析 {total} 个岗位...",
        )

        if to_analyze:
            # Call batch analyzer — sees all jobs + persona, returns differentiated scores
            profile = read_json(PROFILE_FILE, {}) or {}
            residence = profile.get("residence") or profile.get("cities")

            def _on_chunk(done: int, total_count: int) -> None:
                write_state(
                    phase="analyzing",
                    progress={"current": done, "total": total_count},
                    message=f"批量分析 {done}/{total_count}",
                )

            def _on_chunk_results(chunk_analyses: list[dict]) -> None:
                """Stream per-chunk analyses back into JOBS_FILE so the
                dashboard can show newly-scored jobs before the whole
                batch finishes."""
                nonlocal existing_jobs
                by_id = {item.get("id"): item for item in chunk_analyses}
                jobs_current = read_json(JOBS_FILE, [])
                for i, job in enumerate(jobs_current):
                    job_id = job.get("url") or job.get("id")
                    analysis = by_id.get(job_id)
                    if not analysis:
                        continue
                    jobs_current[i] = {
                        **job,
                        "score": analysis.get("score"),
                        "dimensions": analysis.get("dimensions"),
                        "recommendation": analysis.get("recommendation"),
                        "matchedSkills": analysis.get("matched_skills", []),
                        "missingSignals": analysis.get("missing_signals", []),
                        "highlight": analysis.get("highlight"),
                        "concern": analysis.get("concern"),
                        "commuteEstimate": analysis.get("commute_estimate"),
                        "currentState": "scored",
                    }
                write_json(JOBS_FILE, jobs_current)
                existing_jobs = jobs_current

            try:
                batch_result = batch_analyze_jobs(
                    persona,
                    to_analyze,
                    residence=residence,
                    on_chunk_done=_on_chunk,
                    on_chunk_results=_on_chunk_results,
                )
            except Exception as e:
                print(f"[agent-loop] batch analysis failed: {e}", file=sys.stderr)
                write_state(
                    status="error",
                    phase="error",
                    error=f"批量分析失败: {e}",
                    finishedAt=datetime.utcnow().isoformat() + "Z",
                )
                return 1

            # Save market observation for the frontend insights card
            market_insights = {
                "market_observation": batch_result.get("market_observation"),
                "salary_range": batch_result.get("salary_range"),
                "top_demanded_skills": batch_result.get("top_demanded_skills"),
                "analyzed_at": datetime.utcnow().isoformat() + "Z",
                "job_count": total,
            }
            write_json(INSIGHTS_FILE, market_insights)

            # Merge per-job scores back into existing_jobs
            analysis_by_id = {
                item.get("id"): item for item in batch_result.get("jobs", [])
            }

            for i, job in enumerate(existing_jobs):
                job_id = job.get("url") or job.get("id")
                analysis = analysis_by_id.get(job_id)
                if not analysis:
                    continue
                existing_jobs[i] = {
                    **job,
                    "score": analysis.get("score"),
                    "dimensions": analysis.get("dimensions"),
                    "recommendation": analysis.get("recommendation"),
                    "matchedSkills": analysis.get("matched_skills", []),
                    "missingSignals": analysis.get("missing_signals", []),
                    "highlight": analysis.get("highlight"),
                    "concern": analysis.get("concern"),
                    "commuteEstimate": analysis.get("commute_estimate"),
                    "currentState": "scored",
                }

            # Enforce the 40-job cap — drop lowest-scored to keep the pool lean.
            existing_jobs = enforce_job_cap(existing_jobs)
            write_json(JOBS_FILE, existing_jobs)

            write_state(
                phase="analyzing",
                progress={"current": total, "total": total},
                message="批量分析完成，生成改写稿中...",
            )

            # Step 6: generate skill gap + resume advice for top-N high-score jobs
            top_jobs = sorted(
                [j for j in existing_jobs if (j.get("score") or 0) >= 65],
                key=lambda j: -(j.get("score") or 0),
            )[:8]

            for idx, job in enumerate(top_jobs):
                job_id = job.get("url") or job.get("id")
                analysis = analysis_by_id.get(job_id, {})

                # Skill gap advice
                try:
                    skill_gap = generate_skill_gap_advice(persona, job)
                except Exception as e:
                    print(f"[agent-loop] skill gap failed for {job_id}: {e}", file=sys.stderr)
                    skill_gap = None

                # Resume advice (includes tailored project rewrites + opener)
                try:
                    resume_advice = generate_resume_advice(persona, job, projects)
                except Exception as e:
                    print(f"[agent-loop] resume advice failed for {job_id}: {e}", file=sys.stderr)
                    resume_advice = None

                # Persist the combined advice as a draft
                if resume_advice:
                    project_rewrites = resume_advice.get("project_rewrites", [])
                    drafts = read_json(DRAFTS_FILE, [])
                    draft = {
                        "id": f"draft-{job_id}".replace("/", "-"),
                        "jobId": job_id,
                        "version": 2,  # new shape
                        "rewrittenHeadline": (resume_advice.get("headline_advice") or {}).get("suggested", ""),
                        "rewrittenSummary": "",  # no longer generated; use project rewrites
                        "selfIntroduction": "",
                        "opener": resume_advice.get("opener_draft", ""),
                        "rewrittenProjects": [
                            {
                                "title": pr.get("tailored_title") or "",
                                "summary": pr.get("tailored_summary") or "",
                                "outcomes": pr.get("emphasized_outcomes") or [],
                            }
                            for pr in project_rewrites
                        ],
                        "generationNotes": {
                            "resumeAdvice": resume_advice,
                            "skillGap": skill_gap,
                        },
                    }
                    found = False
                    for i, d in enumerate(drafts):
                        if d.get("jobId") == job_id:
                            drafts[i] = draft
                            found = True
                            break
                    if not found:
                        drafts.insert(0, draft)
                    write_json(DRAFTS_FILE, drafts)

                # Also persist skill_gap + resume_advice onto the job record
                # so the frontend can read them without loading drafts
                jobs_current = read_json(JOBS_FILE, [])
                for i, j in enumerate(jobs_current):
                    if (j.get("url") or j.get("id")) == job_id:
                        jobs_current[i] = {
                            **j,
                            "skillGap": skill_gap,
                            "resumeAdvice": resume_advice,
                        }
                        break
                write_json(JOBS_FILE, jobs_current)

                write_state(
                    phase="writing_drafts",
                    progress={"current": idx + 1, "total": len(top_jobs)},
                    message=f"生成决策建议 {idx + 1}/{len(top_jobs)}",
                )

        # Final cap: ensure we never exceed MAX_JOBS after the full pipeline.
        final_jobs = enforce_job_cap(read_json(JOBS_FILE, []))
        write_json(JOBS_FILE, final_jobs)

        write_state(
            status="done",
            phase="done",
            message=f"完成 — 分析 {total} 个岗位，保留 top {len(final_jobs)}",
            finishedAt=datetime.utcnow().isoformat() + "Z",
        )
        return 0

    except Exception as e:
        write_state(
            status="error",
            phase="error",
            error=f"{type(e).__name__}: {e}\n{traceback.format_exc()[:1000]}",
            finishedAt=datetime.utcnow().isoformat() + "Z",
        )
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
