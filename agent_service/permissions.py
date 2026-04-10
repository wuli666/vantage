from typing import Any


ALLOWED_STATES = {
    "generate_rewrite": {"discovered", "scored", "rewrite_ready"},
    "confirm_rewrite": {"rewrite_ready", "awaiting_resume_confirmation"},
    "open_apply": {"writing_resume_to_boss", "awaiting_apply_confirmation"},
    "confirm_submit": {"awaiting_apply_confirmation"},
}

CONFIRMATION_ACTIONS = {"confirm_rewrite", "confirm_submit"}


def evaluate_action_permission(
    action: dict[str, Any],
    *,
    job_state: str | None = None,
    confirmed_by_user: bool | None = None,
) -> dict[str, Any]:
    action_type = action["type"]
    required_states = ALLOWED_STATES.get(action_type)

    if required_states and job_state not in required_states:
      return {
          "allowed": False,
          "requires_confirmation": False,
          "reason": f"Action {action_type} is not valid from state {job_state or 'unknown'}",
      }

    if action_type in CONFIRMATION_ACTIONS and not confirmed_by_user:
        return {
            "allowed": False,
            "requires_confirmation": True,
            "reason": "Human confirmation required",
        }

    return {
        "allowed": True,
        "requires_confirmation": False,
        "reason": "Allowed",
    }
