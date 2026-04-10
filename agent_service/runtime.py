from typing import Any

from agent_service.audit import append_timeline_entry
from agent_service.executor import execute_action
from agent_service.planner import build_execution_plan
from agent_service.policy import decide_next_transition, decision_for_permission_denial
from agent_service.permissions import CONFIRMATION_ACTIONS, evaluate_action_permission


def _run_single_action(action: dict[str, Any], context: dict[str, Any]) -> dict[str, Any]:
    plan = build_execution_plan(action, context)

    permission = evaluate_action_permission(
        action,
        job_state=context.get("jobState"),
        confirmed_by_user=context.get("confirmedByUser"),
    )

    if not permission["allowed"]:
        decision = decision_for_permission_denial(
            action,
            reason=permission["reason"],
            requires_confirmation=permission["requires_confirmation"],
            plan=plan,
        )
        timeline_entry = append_timeline_entry(
            {
                "jobId": action.get("jobId"),
                "actionType": action["type"],
                "status": (
                    "confirmation_required"
                    if permission["requires_confirmation"]
                    else "blocked"
                ),
                "decision": decision["type"],
                "reason": decision["reason"],
                "goal": plan["goal"],
                "steps": decision["steps"],
            }
        )
        return {
            "status": (
                "confirmation_required"
                if permission["requires_confirmation"]
                else "blocked"
            ),
            "reason": permission["reason"],
            "plan": plan,
            "decision": decision,
            "timelineEntry": timeline_entry,
        }

    output = execute_action(action)

    if isinstance(output, dict) and output.get("blocked_reason"):
        decision = {
            "type": "PIVOT",
            "reason": output.get("message", "Action blocked"),
            "nextAction": None,
            "steps": [{"action": step["action"], **{k: v for k, v in step.items() if k != "action"}} for step in plan["steps"]],
        }
        if decision["steps"]:
            decision["steps"][0]["status"] = "blocked"
        timeline_entry = append_timeline_entry(
            {
                "jobId": action.get("jobId"),
                "actionType": action["type"],
                "status": "blocked",
                "decision": decision["type"],
                "reason": decision["reason"],
                "goal": plan["goal"],
                "steps": decision["steps"],
            }
        )
        return {
            "status": "blocked",
            "reason": output.get("message", "Action blocked"),
            "plan": plan,
            "decision": decision,
            "timelineEntry": timeline_entry,
        }

    decision = decide_next_transition(action, output, plan=plan)
    timeline_entry = append_timeline_entry(
        {
            "jobId": action.get("jobId"),
            "actionType": action["type"],
            "status": "completed",
            "decision": decision["type"],
            "reason": decision["reason"],
            "goal": plan["goal"],
            "steps": decision["steps"],
            "nextAction": decision["nextAction"],
        }
    )

    return {
        "status": "completed",
        "output": output,
        "plan": plan,
        "decision": decision,
        "timelineEntry": timeline_entry,
    }


def run_agent_action(payload: dict[str, Any]) -> dict[str, Any]:
    action = payload["action"]
    context = payload.get("context", {})
    timeline_entries: list[dict[str, Any]] = []

    while True:
        result = _run_single_action(action, context)

        if "timelineEntry" in result:
            timeline_entries.append(result["timelineEntry"])

        if result["status"] != "completed":
            return {
                **result,
                "timelineEntries": timeline_entries,
            }

        if result["decision"].get("type") != "PROCEED":
            return {
                **result,
                "timelineEntries": timeline_entries,
            }

        next_action_type = result["decision"].get("nextAction")
        if not next_action_type:
            return {
                **result,
                "timelineEntries": timeline_entries,
            }

        if next_action_type in CONFIRMATION_ACTIONS:
            return {
                **result,
                "pendingGate": {
                    "action": next_action_type,
                    "reason": "Human confirmation required",
                },
                "timelineEntries": timeline_entries,
            }

        next_job_state = context.get("jobState")
        if isinstance(result["output"], dict):
            next_job_state = result["output"].get("currentState", next_job_state)

        next_action: dict[str, Any] = {"type": next_action_type}
        if action.get("jobId"):
            next_action["jobId"] = action["jobId"]

        action = next_action
        context = {"jobState": next_job_state}
