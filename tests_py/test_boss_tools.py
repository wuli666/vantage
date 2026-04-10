from pathlib import Path
from types import SimpleNamespace

from agent_service.boss_tools import (
    load_jobs_from_boss_export,
    parse_boss_tools_jobs,
    resolve_latest_boss_export,
    search_jobs_via_boss_tools,
)


def test_parse_boss_tools_jobs_maps_search_rows_to_agent_shape():
    result = parse_boss_tools_jobs(
        [
            {
                "securityId": "sec-1",
                "encryptJobId": "enc-1",
                "jobName": "AI应用后端工程师",
                "salaryDesc": "30-45K",
                "brandName": "Demo AI",
                "cityName": "上海",
                "areaDistrict": "浦东",
                "jobExperience": "3-5年",
                "jobDegree": "本科",
                "skills": ["Agent", "RAG"],
                "company_industry": "AI",
                "company_scale": "100-499人",
                "company_stage": "B轮",
                "address": "张江",
                "bossName": "张三",
                "bossTitle": "技术总监",
                "jd": "负责 Agent 平台和 RAG 系统",
            }
        ]
    )

    assert result["inserted"] == 1
    assert result["jobs"][0]["id"] == "sec-1"
    assert result["jobs"][0]["title"] == "AI应用后端工程师"
    assert result["jobs"][0]["salary"] == "30-45K"
    assert result["jobs"][0]["skills"] == ["Agent", "RAG"]
    assert result["jobs"][0]["jd"] == "负责 Agent 平台和 RAG 系统"
    assert result["jobs"][0]["industry"] == "AI"
    assert result["jobs"][0]["scale"] == "100-499人"
    assert result["jobs"][0]["stage"] == "B轮"
    assert result["jobs"][0]["address"] == "张江"
    assert result["jobs"][0]["hrName"] == "张三"
    assert result["jobs"][0]["hrTitle"] == "技术总监"


def test_search_jobs_via_boss_tools_executes_batch_search(monkeypatch):
    captured = {}

    def fake_run(args, capture_output, text, check):
        captured["args"] = args
        return SimpleNamespace(
            stdout='[{"securityId":"sec-1","jobName":"AI应用后端工程师","brandName":"Demo AI","cityName":"上海"}]\n',
            stderr="",
        )

    monkeypatch.setattr("agent_service.boss_tools.subprocess.run", fake_run)
    monkeypatch.setattr("agent_service.boss_tools.resolve_boss_tools_dir", lambda: "/tmp/boss-tools")

    result = search_jobs_via_boss_tools(keyword="后端", city="上海", pages=3, detail=False)

    assert captured["args"][0].endswith("python") or captured["args"][0].endswith("python3")
    assert "boss-batch-search.py" in captured["args"][1]
    assert "--json" in captured["args"]
    assert result["jobs"][0]["title"] == "AI应用后端工程师"


def test_load_jobs_from_boss_export_reads_csv_headers(tmp_path: Path):
    export_path = tmp_path / "boss-export.csv"
    export_path.write_text(
        "\n".join(
            [
                "岗位名称,薪资,公司,城市,区域,商圈,地址,经验,学历,公司规模,行业,融资阶段,HR,HR职位,在线,技能标签,职位描述(JD),链接",
                "AI应用后端工程师,30-45K,Demo AI,上海,浦东,张江,张江,3-5年,本科,100-499人,AI,B轮,张三,技术总监,是,\"Agent, RAG\",负责 Agent 平台和 RAG 系统,https://www.zhipin.com/job_detail/enc-1.html",
            ]
        ),
        "utf8",
    )

    result = load_jobs_from_boss_export(str(export_path))

    assert result["inserted"] == 1
    assert result["jobs"][0]["title"] == "AI应用后端工程师"
    assert result["jobs"][0]["jd"] == "负责 Agent 平台和 RAG 系统"
    assert result["jobs"][0]["address"] == "张江"
    assert result["jobs"][0]["stage"] == "B轮"


def test_resolve_latest_boss_export_picks_newest_csv_or_xlsx(tmp_path: Path, monkeypatch):
    older = tmp_path / "boss_old.csv"
    newer = tmp_path / "boss_new.csv"
    xlsx = tmp_path / "boss_sheet.xlsx"
    older.write_text("old", "utf8")
    newer.write_text("new", "utf8")
    xlsx.write_text("xlsx", "utf8")

    older.touch()
    newer.touch()
    xlsx.touch()

    monkeypatch.setattr("agent_service.boss_tools.resolve_boss_tools_dir", lambda: str(tmp_path))
    monkeypatch.setattr("agent_service.boss_tools.Path.stat", lambda self: SimpleNamespace(st_mtime={
        older: 100,
        newer: 300,
        xlsx: 200,
    }.get(self, 0)))

    latest = resolve_latest_boss_export()

    assert latest == str(newer)
