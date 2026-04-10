import json

from agent_service.audit import append_timeline_entry


def test_append_timeline_entry_persists_per_job_history(tmp_path, monkeypatch):
    timeline_path = tmp_path / "agent-timeline.json"
    monkeypatch.setenv("BOSS_AGENT_TIMELINE_PATH", str(timeline_path))

    entry = append_timeline_entry(
        {
            "jobId": "job-1",
            "actionType": "generate_rewrite",
            "status": "completed",
            "decision": "PROCEED",
            "reason": "Draft is ready for review",
            "goal": "Prepare a grounded BOSS resume rewrite draft",
            "steps": [{"action": "generate_rewrite", "status": "completed"}],
        }
    )

    assert entry["jobId"] == "job-1"

    payload = json.loads(timeline_path.read_text("utf8"))
    assert payload["job-1"][0]["actionType"] == "generate_rewrite"
    assert payload["job-1"][0]["decision"] == "PROCEED"
