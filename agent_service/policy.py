from __future__ import annotations

from copy import deepcopy
from typing import Any


def _complete_steps(plan: dict[str, Any]) -> list[dict[str, Any]]:
    steps = deepcopy(plan["steps"])
    for step in steps:
        step["status"] = "completed"
    return steps


def _blocked_steps(plan: dict[str, Any]) -> list[dict[str, Any]]:
    steps = deepcopy(plan["steps"])
    if steps:
        steps[0]["status"] = "blocked"
    return steps


def _refine_steps(plan: dict[str, Any]) -> list[dict[str, Any]]:
    steps = deepcopy(plan["steps"])
    if steps:
        steps[-1]["status"] = "needs_refinement"
    return steps


def decision_for_permission_denial(
    action: dict[str, Any],
    *,
    reason: str,
    requires_confirmation: bool,
    plan: dict[str, Any],
) -> dict[str, Any]:
    if requires_confirmation:
        return {
            "type": "REFINE",
            "reason": "Human confirmation is required before the agent can proceed",
            "nextAction": action["type"],
            "steps": _refine_steps(plan),
            "blockedReason": reason,
        }

    return {
        "type": "PIVOT",
        "reason": "The requested action does not match the current workflow state",
        "nextAction": "generate_rewrite" if action["type"] == "open_apply" else None,
        "steps": _blocked_steps(plan),
        "blockedReason": reason,
    }


def decide_next_transition(
    action: dict[str, Any],
    output: dict[str, Any],
    *,
    plan: dict[str, Any],
) -> dict[str, Any]:
    action_type = action["type"]

    if action_type == "scan_jobs":
        jobs = output.get("jobs", [])
        if jobs:
            return {
                "type": "PROCEED",
                "reason": "Jobs were discovered and are ready for triage",
                "nextAction": "generate_rewrite",
                "steps": _complete_steps(plan),
            }
        return {
            "type": "REFINE",
            "reason": "No jobs were found; adjust the query or rerun the scan",
            "nextAction": "scan_jobs",
            "steps": _refine_steps(plan),
        }

    if action_type == "generate_rewrite":
        projects = output.get("rewrittenProjects") or []
        if projects:
            return {
                "type": "PROCEED",
                "reason": "A grounded draft is ready for human review",
                "nextAction": "confirm_rewrite",
                "steps": _complete_steps(plan),
            }
        return {
            "type": "REFINE",
            "reason": "The draft was generated but is not grounded in candidate memory yet",
            "nextAction": "generate_rewrite",
            "steps": _refine_steps(plan),
        }

    if action_type == "confirm_rewrite":
        return {
            "type": "PROCEED",
            "reason": "The rewrite is confirmed and the application can be prepared",
            "nextAction": "open_apply",
            "steps": _complete_steps(plan),
        }

    if action_type == "open_apply":
        if output.get("stopBeforeSubmit"):
            return {
                "type": "PROCEED",
                "reason": "The apply flow is prepared and paused before final submit",
                "nextAction": "confirm_submit",
                "steps": _complete_steps(plan),
            }
        return {
            "type": "REFINE",
            "reason": "The apply flow did not reach the confirmation gate",
            "nextAction": "open_apply",
            "steps": _refine_steps(plan),
        }

    if action_type == "confirm_submit":
        if output.get("submitted"):
            return {
                "type": "PROCEED",
                "reason": "The application was submitted successfully",
                "nextAction": None,
                "steps": _complete_steps(plan),
            }
        return {
            "type": "REFINE",
            "reason": "Submit did not complete; keep the application in review",
            "nextAction": "confirm_submit",
            "steps": _refine_steps(plan),
        }

    return {
        "type": "PROCEED",
        "reason": "The requested action completed",
        "nextAction": None,
        "steps": _complete_steps(plan),
    }
