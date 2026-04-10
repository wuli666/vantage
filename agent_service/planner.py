from __future__ import annotations

from typing import Any


def _step(
    action: str,
    *,
    title: str,
    status: str = "pending",
    requires_confirmation: bool = False,
) -> dict[str, Any]:
    return {
        "action": action,
        "title": title,
        "status": status,
        "requires_confirmation": requires_confirmation,
    }


def build_execution_plan(
    action: dict[str, Any],
    context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    context = context or {}
    action_type = action["type"]
    job_id = action.get("jobId")
    job_state = context.get("jobState")

    if action_type == "scan_jobs":
        return {
            "goal": "Discover fresh BOSS job opportunities for triage",
            "jobId": job_id,
            "jobState": job_state,
            "requires_confirmation": False,
            "steps": [
                _step("scan_jobs", title="Scan BOSS job search results", status="in_progress"),
            ],
        }

    if action_type == "generate_rewrite":
        return {
            "goal": "Prepare a grounded BOSS resume rewrite draft",
            "jobId": job_id,
            "jobState": job_state,
            "requires_confirmation": False,
            "steps": [
                _step("retrieve_memory", title="Retrieve relevant candidate memory"),
                _step("score_job", title="Score the job against candidate profile"),
                _step("generate_rewrite", title="Generate the BOSS resume rewrite draft", status="in_progress"),
            ],
        }

    if action_type == "confirm_rewrite":
        return {
            "goal": "Approve the rewrite draft and move it into application prep",
            "jobId": job_id,
            "jobState": job_state,
            "requires_confirmation": True,
            "steps": [
                _step(
                    "confirm_rewrite",
                    title="Confirm the rewrite draft for BOSS resume update",
                    status="in_progress",
                    requires_confirmation=True,
                ),
            ],
        }

    if action_type == "open_apply":
        return {
            "goal": "Prepare the application flow and pause before final submit",
            "jobId": job_id,
            "jobState": job_state,
            "requires_confirmation": False,
            "steps": [
                _step("open_apply", title="Open apply flow and stop before final submit", status="in_progress"),
            ],
        }

    if action_type == "confirm_submit":
        return {
            "goal": "Submit the application after final human confirmation",
            "jobId": job_id,
            "jobState": job_state,
            "requires_confirmation": True,
            "steps": [
                _step(
                    "confirm_submit",
                    title="Confirm and submit the prepared application",
                    status="in_progress",
                    requires_confirmation=True,
                ),
            ],
        }

    return {
        "goal": "Execute the requested agent action",
        "jobId": job_id,
        "jobState": job_state,
        "requires_confirmation": False,
        "steps": [
            _step(action_type, title=f"Execute {action_type}", status="in_progress"),
        ],
    }
