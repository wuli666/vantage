from agent_service.runtime import run_agent_action


def test_runtime_returns_confirmation_required_for_submit_without_confirmation():
    result = run_agent_action(
        {
            "action": {"type": "confirm_submit", "jobId": "job-1"},
            "context": {"jobState": "awaiting_apply_confirmation"},
        }
    )

    assert result["status"] == "confirmation_required"
    assert result["reason"] == "Human confirmation required"
    assert result["decision"]["type"] == "REFINE"
    assert result["plan"]["requires_confirmation"] is True
    assert result["timelineEntry"]["actionType"] == "confirm_submit"


def test_runtime_blocks_scan_action_when_security_verification_is_detected(monkeypatch):
    monkeypatch.setattr(
        "agent_service.runtime.execute_action",
        lambda _action: {
            "inserted": 0,
            "jobs": [],
            "blocked_reason": "security_verification",
            "message": "BOSS security verification page detected",
        },
    )

    result = run_agent_action({"action": {"type": "scan_jobs"}, "context": {}})

    assert result["status"] == "blocked"
    assert result["reason"] == "BOSS security verification page detected"
    assert result["decision"]["type"] == "PIVOT"
    assert result["timelineEntry"]["actionType"] == "scan_jobs"


def test_runtime_returns_plan_decision_and_timeline_for_completed_actions(monkeypatch):
    monkeypatch.setattr(
        "agent_service.runtime.execute_action",
        lambda _action: {
            "id": "draft-job-1",
            "jobId": "job-1",
            "rewrittenHeadline": "AI应用后端工程师方向候选人",
            "rewrittenProjects": [{"title": "Agent workflow platform"}],
        },
    )

    result = run_agent_action(
        {
            "action": {"type": "generate_rewrite", "jobId": "job-1"},
            "context": {"jobState": "discovered"},
        }
    )

    assert result["status"] == "completed"
    assert result["decision"]["type"] == "PROCEED"
    assert result["plan"]["goal"] == "Prepare a grounded BOSS resume rewrite draft"
    assert result["timelineEntry"]["jobId"] == "job-1"
    assert result["timelineEntry"]["actionType"] == "generate_rewrite"


def test_runtime_refines_when_rewrite_is_not_grounded(monkeypatch):
    monkeypatch.setattr(
        "agent_service.runtime.execute_action",
        lambda _action: {
            "id": "draft-job-1",
            "jobId": "job-1",
            "rewrittenHeadline": "AI应用后端工程师方向候选人",
            "rewrittenProjects": [],
        },
    )

    result = run_agent_action(
        {
            "action": {"type": "generate_rewrite", "jobId": "job-1"},
            "context": {"jobState": "discovered"},
        }
    )

    assert result["status"] == "completed"
    assert result["decision"]["type"] == "REFINE"


def test_runtime_pivots_when_action_is_invalid_for_current_state():
    result = run_agent_action(
        {
            "action": {"type": "open_apply", "jobId": "job-1"},
            "context": {"jobState": "discovered"},
        }
    )

    assert result["status"] == "blocked"
    assert result["decision"]["type"] == "PIVOT"


def test_runtime_auto_advances_until_the_next_confirmation_gate(monkeypatch):
    executed_actions = []

    def fake_execute(action):
        executed_actions.append(action["type"])
        if action["type"] == "confirm_rewrite":
            return {
                "ok": True,
                "jobId": "job-1",
                "currentState": "writing_resume_to_boss",
            }
        if action["type"] == "open_apply":
            return {
                "ok": True,
                "jobId": "job-1",
                "stopBeforeSubmit": True,
                "currentState": "awaiting_apply_confirmation",
            }
        raise AssertionError(f"Unexpected action: {action['type']}")

    monkeypatch.setattr("agent_service.runtime.execute_action", fake_execute)

    result = run_agent_action(
        {
            "action": {"type": "confirm_rewrite", "jobId": "job-1"},
            "context": {"jobState": "rewrite_ready", "confirmedByUser": True},
        }
    )

    assert result["status"] == "completed"
    assert executed_actions == ["confirm_rewrite", "open_apply"]
    assert result["output"]["currentState"] == "awaiting_apply_confirmation"
    assert result["decision"]["type"] == "PROCEED"
    assert result["pendingGate"]["action"] == "confirm_submit"
    assert result["pendingGate"]["reason"] == "Human confirmation required"
    assert [entry["actionType"] for entry in result["timelineEntries"]] == [
        "confirm_rewrite",
        "open_apply",
    ]


def test_runtime_stops_before_auto_executing_a_confirmation_gate(monkeypatch):
    executed_actions = []

    monkeypatch.setattr(
        "agent_service.runtime.execute_action",
        lambda action: executed_actions.append(action["type"]) or {
            "id": "draft-job-1",
            "jobId": "job-1",
            "rewrittenHeadline": "AI应用后端工程师方向候选人",
            "rewrittenProjects": [{"title": "Agent workflow platform"}],
            "currentState": "rewrite_ready",
        },
    )

    result = run_agent_action(
        {
            "action": {"type": "generate_rewrite", "jobId": "job-1"},
            "context": {"jobState": "discovered"},
        }
    )

    assert result["status"] == "completed"
    assert executed_actions == ["generate_rewrite"]
    assert result["pendingGate"]["action"] == "confirm_rewrite"
