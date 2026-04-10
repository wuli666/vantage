from types import SimpleNamespace

from agent_service.executor import execute_action


def test_executor_prefers_boss_tools_for_scan_jobs(monkeypatch):
    monkeypatch.setattr(
        "agent_service.executor.search_jobs_via_boss_tools",
        lambda keyword, city, pages, detail: {
            "inserted": 1,
            "jobs": [{"id": "boss-tool-1", "title": "AI应用后端工程师"}],
        },
    )
    monkeypatch.setattr(
        "agent_service.executor.search_jobs_via_playwright",
        lambda keyword, city: (_ for _ in ()).throw(AssertionError("playwright fallback should not run")),
    )

    result = execute_action({"type": "scan_jobs"})

    assert result["inserted"] == 1
    assert result["jobs"][0]["title"] == "AI应用后端工程师"


def test_executor_falls_back_to_playwright_when_boss_tools_fails(monkeypatch):
    monkeypatch.setattr(
        "agent_service.executor.search_jobs_via_boss_tools",
        lambda keyword, city, pages, detail: (_ for _ in ()).throw(RuntimeError("boss-tools unavailable")),
    )
    monkeypatch.setattr(
        "agent_service.executor.search_jobs_via_playwright",
        lambda keyword, city: {
            "inserted": 1,
            "jobs": [{"id": "boss://job/1", "title": "AI应用后端工程师"}],
        },
    )

    result = execute_action({"type": "scan_jobs"})

    assert result["inserted"] == 1
    assert result["jobs"][0]["id"] == "boss://job/1"


def test_executor_prefers_latest_boss_tools_export_when_present(monkeypatch):
    monkeypatch.setattr(
        "agent_service.executor.resolve_latest_boss_export",
        lambda: "/tmp/boss-tools/latest.csv",
    )
    monkeypatch.setattr(
        "agent_service.executor.load_jobs_from_boss_export",
        lambda export_path: {
            "inserted": 1,
            "jobs": [{"id": "enc-1", "title": "AI应用后端工程师", "source": export_path}],
        },
    )
    monkeypatch.setattr(
        "agent_service.executor.search_jobs_via_boss_tools",
        lambda keyword, city, pages, detail: (_ for _ in ()).throw(RuntimeError("boss-tools script unavailable")),
    )
    monkeypatch.setattr(
        "agent_service.executor.search_jobs_via_playwright",
        lambda keyword, city: (_ for _ in ()).throw(AssertionError("playwright fallback should not run")),
    )

    result = execute_action({"type": "scan_jobs"})

    assert result["inserted"] == 1
    assert result["jobs"][0]["source"] == "/tmp/boss-tools/latest.csv"


def test_executor_prefers_live_boss_tools_over_export_files(monkeypatch):
    monkeypatch.setattr(
        "agent_service.executor.search_jobs_via_boss_tools",
        lambda keyword, city, pages, detail: {
            "inserted": 1,
            "jobs": [{"id": "sec-live-1", "title": "实时岗位"}],
        },
    )
    monkeypatch.setattr(
        "agent_service.executor.resolve_latest_boss_export",
        lambda: (_ for _ in ()).throw(AssertionError("export fallback should not run")),
    )

    result = execute_action({"type": "scan_jobs"})

    assert result["jobs"][0]["title"] == "实时岗位"


def test_executor_delegates_to_node_tool_runner(monkeypatch):
    captured = {}

    def fake_run(args, capture_output, text, check):
        captured["args"] = args
        return SimpleNamespace(stdout='{"ok": true, "jobId": "job-1"}\n', stderr="")

    monkeypatch.setattr("agent_service.executor.subprocess.run", fake_run)

    result = execute_action({"type": "confirm_rewrite", "jobId": "job-1"})

    assert result == {"ok": True, "jobId": "job-1"}
    assert captured["args"][0] == "npx"
