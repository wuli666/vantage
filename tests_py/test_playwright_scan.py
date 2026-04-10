import json
from types import SimpleNamespace

from agent_service.playwright_scan import extract_scan_result, search_jobs_via_playwright


def test_extract_scan_result_parses_completed_payload():
    payload = json.dumps(
        {
            "status": "completed",
            "jobs": [
                {
                    "id": "boss://job/1",
                    "title": "AI应用后端工程师",
                    "company": "Demo AI",
                    "city": "上海",
                    "salary": "30-45K",
                }
            ],
        }
    )

    result = extract_scan_result(payload)

    assert result["inserted"] == 1
    assert result["jobs"][0]["title"] == "AI应用后端工程师"


def test_extract_scan_result_parses_blocked_payload():
    payload = json.dumps(
        {
            "status": "blocked",
            "reason": "security_verification",
            "message": "BOSS security verification page detected",
        }
    )

    result = extract_scan_result(payload)

    assert result["inserted"] == 0
    assert result["blocked_reason"] == "security_verification"
    assert result["message"] == "BOSS security verification page detected"


def test_extract_scan_result_parses_login_required_payload():
    payload = json.dumps(
        {
            "status": "blocked",
            "reason": "login_required",
            "message": "BOSS login required before scanning",
        }
    )

    result = extract_scan_result(payload)

    assert result["inserted"] == 0
    assert result["blocked_reason"] == "login_required"
    assert result["message"] == "BOSS login required before scanning"


def test_search_jobs_via_playwright_runs_script_with_keyword_and_city(monkeypatch):
    captured = {}

    def fake_run(args, capture_output, text, check):
        captured["args"] = args
        return SimpleNamespace(
            stdout='{"status":"completed","jobs":[{"id":"boss://job/1","title":"AI应用后端工程师","company":"Demo AI"}]}\n',
            stderr="",
        )

    monkeypatch.setattr("agent_service.playwright_scan.subprocess.run", fake_run)

    result = search_jobs_via_playwright(keyword="后端", city="上海")

    assert result["inserted"] == 1
    assert result["jobs"][0]["company"] == "Demo AI"
    assert captured["args"][:4] == ["npx", "tsx", "scripts/playwright_scan.ts", "--keyword"]
    assert captured["args"][4] == "后端"
    assert captured["args"][5:7] == ["--city", "上海"]


def test_search_jobs_via_playwright_returns_blocked_payload(monkeypatch):
    def fake_run(args, capture_output, text, check):
        return SimpleNamespace(
            stdout='{"status":"blocked","reason":"security_verification","message":"BOSS security verification page detected"}\n',
            stderr="",
        )

    monkeypatch.setattr("agent_service.playwright_scan.subprocess.run", fake_run)

    result = search_jobs_via_playwright(keyword="后端", city="上海")

    assert result["inserted"] == 0
    assert result["blocked_reason"] == "security_verification"
