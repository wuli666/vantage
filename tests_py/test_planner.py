from agent_service.planner import build_execution_plan


def test_planner_builds_multi_step_plan_for_rewrite_generation():
    plan = build_execution_plan(
        {"type": "generate_rewrite", "jobId": "job-1"},
        {"jobState": "discovered"},
    )

    assert plan["goal"] == "Prepare a grounded BOSS resume rewrite draft"
    assert plan["requires_confirmation"] is False
    assert [step["action"] for step in plan["steps"]] == [
        "retrieve_memory",
        "score_job",
        "generate_rewrite",
    ]
    assert plan["steps"][-1]["status"] == "in_progress"


def test_planner_marks_submit_as_confirmation_gated():
    plan = build_execution_plan(
        {"type": "confirm_submit", "jobId": "job-1"},
        {"jobState": "awaiting_apply_confirmation"},
    )

    assert plan["requires_confirmation"] is True
    assert plan["steps"][0]["action"] == "confirm_submit"
    assert plan["steps"][0]["requires_confirmation"] is True
