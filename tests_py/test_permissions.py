from agent_service.permissions import evaluate_action_permission


def test_scan_jobs_is_allowed_without_confirmation():
    assert evaluate_action_permission({"type": "scan_jobs"}) == {
        "allowed": True,
        "requires_confirmation": False,
        "reason": "Allowed",
    }


def test_confirm_submit_requires_confirmation():
    assert evaluate_action_permission(
        {"type": "confirm_submit", "jobId": "job-1"},
        job_state="awaiting_apply_confirmation",
    ) == {
        "allowed": False,
        "requires_confirmation": True,
        "reason": "Human confirmation required",
    }
