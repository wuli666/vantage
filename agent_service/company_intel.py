"""
Company Intelligence — multi-source scraping + LLM summarization.

Flow:
  1. Call MediaCrawler HTTP API (POST /api/crawler/start) for a platform+keyword
  2. Poll /api/crawler/status until idle
  3. Read the platform-specific JSONL output
  4. Feed snippets to Qwen → structured intel card with confidence + citations

MediaCrawler must be running on http://localhost:8080 (uvicorn api.main).
"""
from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any


MEDIACRAWLER_API = os.environ.get("MEDIACRAWLER_API", "http://localhost:8080")
MEDIACRAWLER_DIR = os.environ.get(
    "MEDIACRAWLER_DIR",
    "/home/djj/Downloads/MediaCrawler",
)

# Platform → output file glob under MediaCrawler/data/
PLATFORM_OUTPUT: dict[str, str] = {
    "zhihu": "zhihu/jsonl/search_contents_*.jsonl",
    "xhs": "xhs/jsonl/search_contents_*.jsonl",
    "wb": "weibo/jsonl/search_contents_*.jsonl",
    "dy": "dy/jsonl/search_contents_*.jsonl",
}


# ============================================================
# MediaCrawler client
# ============================================================


def _http_json(method: str, path: str, body: dict | None = None) -> dict:
    url = f"{MEDIACRAWLER_API}{path}"
    data = json.dumps(body).encode("utf-8") if body else None
    req = urllib.request.Request(
        url,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")
        return {"error": f"HTTP {e.code}: {body[:200]}"}
    except Exception as e:
        return {"error": f"{type(e).__name__}: {e}"}


def _get_status() -> dict:
    return _http_json("GET", "/api/crawler/status")


def _start_crawl(
    platform: str,
    keywords: str,
    *,
    crawler_type: str = "search",
    start_page: int = 1,
    login_type: str = "qrcode",
    save_option: str = "jsonl",
    headless: bool = False,
    enable_comments: bool = False,
) -> dict:
    return _http_json(
        "POST",
        "/api/crawler/start",
        {
            "platform": platform,
            "login_type": login_type,
            "crawler_type": crawler_type,
            "keywords": keywords,
            "start_page": start_page,
            "enable_comments": enable_comments,
            "enable_sub_comments": False,
            "save_option": save_option,
            "headless": headless,
        },
    )


def _wait_for_idle(timeout_s: int = 300, poll_s: int = 3) -> dict:
    """Poll /api/crawler/status until status != running. Returns the final status."""
    deadline = time.time() + timeout_s
    last = {}
    while time.time() < deadline:
        last = _get_status()
        status = last.get("status")
        if status != "running":
            return last
        time.sleep(poll_s)
    return {"status": "timeout", **last}


def _latest_output_file(platform: str) -> Path | None:
    import glob
    pattern = PLATFORM_OUTPUT.get(platform)
    if not pattern:
        return None
    matches = glob.glob(str(Path(MEDIACRAWLER_DIR) / "data" / pattern))
    if not matches:
        return None
    return Path(max(matches, key=os.path.getmtime))


def _read_jsonl(path: Path, limit: int = 30) -> list[dict]:
    if not path.exists():
        return []
    records = []
    with path.open("r", encoding="utf-8") as f:
        for i, line in enumerate(f):
            if i >= limit:
                break
            line = line.strip()
            if line:
                try:
                    records.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
    return records


# ============================================================
# Snippet extraction per platform
# ============================================================


def _extract_snippets(platform: str, records: list[dict]) -> list[dict]:
    """Normalize platform-specific records into uniform { title, text, url, upvote, comment_count }."""
    snippets = []
    for r in records:
        if platform == "zhihu":
            snippets.append({
                "title": r.get("title", ""),
                "text": r.get("content_text", "") or r.get("desc", ""),
                "url": r.get("content_url", ""),
                "upvote": r.get("voteup_count", 0),
                "comments": r.get("comment_count", 0),
                "source": "zhihu",
            })
        elif platform == "xhs":
            snippets.append({
                "title": r.get("title", ""),
                "text": r.get("desc", "") or r.get("content", ""),
                "url": r.get("note_url", "") or r.get("note_id", ""),
                "upvote": r.get("liked_count", 0),
                "comments": r.get("comment_count", 0),
                "source": "xhs",
            })
        elif platform == "wb":
            content = (r.get("content", "") or "").strip()
            # Weibo has no title; use first ~60 chars as synthetic title
            synthetic_title = content.split("\n", 1)[0][:60] if content else ""
            snippets.append({
                "title": synthetic_title,
                "text": content,
                "url": r.get("note_url", "") or (f"https://m.weibo.cn/detail/{r.get('note_id', '')}" if r.get("note_id") else ""),
                "upvote": int(r.get("liked_count", 0) or 0),
                "comments": int(r.get("comments_count", 0) or 0),
                "source": "weibo",
            })
        elif platform == "dy":
            snippets.append({
                "title": r.get("title", ""),
                "text": r.get("desc", ""),
                "url": r.get("aweme_url", "") or r.get("aweme_id", ""),
                "upvote": r.get("digg_count", 0),
                "comments": r.get("comment_count", 0),
                "source": "douyin",
            })
    # Filter out empty
    return [s for s in snippets if (s.get("title") or s.get("text"))]


# ============================================================
# LLM summarization (Qwen-plus via archetype_ops._call_qwen)
# ============================================================


COMPANY_INTEL_PROMPT = """你是一个严谨的求职情报分析师。给定一组从知乎/小红书/微博抓取的关于某公司的真实用户帖子，
你需要提炼出一份客观、结构化的公司情报卡。

## 输出要求

返回严格 JSON：

{
  "company": "公司名",
  "confidence": "high | medium | low",
  "confidence_reason": "为什么是这个置信度（样本数量 / 信号一致性 / 时间新鲜度）",
  "reputation_summary": "2-3 句话的整体口碑总结",
  "interview_experience": "2-3 句话的面试体验摘要（几轮面、问什么、难度）",
  "work_intensity": "2-3 句话的加班/工作强度信号",
  "management_style": "1-2 句话的管理风格信号（如果有）",
  "red_flags": [
    "最多 4 条明确的风险信号，每条引用至少 1 个帖子序号，例：'技术栈老旧 [1, 3]'"
  ],
  "green_flags": [
    "最多 3 条明确的正面信号"
  ],
  "insider_tips": [
    "给候选人的具体行动建议，2-3 条"
  ]
}

## 规则

1. **只能基于给定的帖子内容**，不得引用外部知识
2. 信号必须是**多帖重复出现**的才能写进 flags；孤证要在 `insider_tips` 里提及
3. **样本少于 5 条**或**内容都是中立的**时，confidence = low；5-15 条且信号一致 = medium；15+ 条且信号强一致 = high
4. 每条 flag 后引用来源序号（[1], [2, 3]）— 序号对应输入里的帖子顺序
5. 如果帖子内容严重冲突（比如一半人说好一半人说差），在 reputation_summary 里明确说明
6. 中文输出，只返回 JSON"""


def _summarize_with_llm(company: str, all_snippets: list[dict]) -> dict:
    """Call Qwen-plus to structure the scraped snippets into an intel card."""
    from agent_service.archetype_ops import _call_qwen, MODEL_SMART

    if not all_snippets:
        return {
            "company": company,
            "confidence": "low",
            "confidence_reason": "未抓到任何帖子",
            "reputation_summary": "暂无数据",
            "red_flags": [],
            "green_flags": [],
            "insider_tips": [],
        }

    # Truncate snippet text to save tokens
    compact = []
    for i, s in enumerate(all_snippets[:20]):
        compact.append({
            "idx": i + 1,
            "source": s.get("source"),
            "title": (s.get("title") or "")[:100],
            "text": (s.get("text") or "")[:400],
            "upvote": s.get("upvote", 0),
        })

    user_content = f"""# 公司名
{company}

# 总帖子数: {len(all_snippets)}

# 帖子列表（按顺序编号）
{json.dumps(compact, ensure_ascii=False, indent=2)}"""

    return _call_qwen(
        COMPANY_INTEL_PROMPT,
        user_content,
        model=MODEL_SMART,
        temperature=0.2,
        max_input_chars=15000,
        timeout=180,
    )


# ============================================================
# Public API
# ============================================================


def collect_company_intel(
    company: str,
    *,
    platforms: list[str] | None = None,
    extra_keywords: str = "面试 工作",
    on_progress: Any = None,  # callable(stage: str)
) -> dict:
    """
    Collect intel on a company from multiple platforms via MediaCrawler.

    Returns a full intel card including:
      - company, confidence, summaries, flags, tips
      - sources (per-platform snippet counts)
      - evidence (raw snippets that were used)
    """
    platforms = platforms or ["zhihu", "xhs", "wb"]
    all_snippets: list[dict] = []
    source_counts: list[dict] = []

    for platform in platforms:
        if on_progress:
            try:
                on_progress(f"scanning {platform}")
            except Exception:
                pass

        # Check if a previous crawl is already running — if so, skip
        status = _get_status()
        if status.get("status") == "running":
            # Wait for it to finish first
            _wait_for_idle(timeout_s=60)

        keywords = f"{company} {extra_keywords}"
        start_resp = _start_crawl(platform, keywords)
        if start_resp.get("error"):
            source_counts.append({"platform": platform, "count": 0, "error": start_resp["error"]})
            continue

        # Wait for completion (5 min per platform)
        final = _wait_for_idle(timeout_s=300, poll_s=5)
        if final.get("status") == "timeout":
            source_counts.append({"platform": platform, "count": 0, "error": "timeout"})
            continue

        # Read the latest output file
        out_file = _latest_output_file(platform)
        if not out_file:
            source_counts.append({"platform": platform, "count": 0, "error": "no_output"})
            continue

        records = _read_jsonl(out_file, limit=30)
        snippets = _extract_snippets(platform, records)
        all_snippets.extend(snippets)
        source_counts.append({
            "platform": platform,
            "count": len(snippets),
            "file": str(out_file.name),
        })

    if on_progress:
        try:
            on_progress(f"summarizing {len(all_snippets)} snippets")
        except Exception:
            pass

    # Summarize with Qwen
    summary = _summarize_with_llm(company, all_snippets)

    # Return structured intel
    return {
        "company": company,
        "sources": source_counts,
        "confidence": summary.get("confidence", "low"),
        "confidence_reason": summary.get("confidence_reason", ""),
        "reputation_summary": summary.get("reputation_summary", ""),
        "interview_experience": summary.get("interview_experience", ""),
        "work_intensity": summary.get("work_intensity", ""),
        "management_style": summary.get("management_style", ""),
        "red_flags": summary.get("red_flags", []),
        "green_flags": summary.get("green_flags", []),
        "insider_tips": summary.get("insider_tips", []),
        "evidence": [
            {
                "idx": i + 1,
                "source": s.get("source"),
                "title": s.get("title", "")[:100],
                "text": (s.get("text") or "")[:300],
                "url": s.get("url", ""),
                "upvote": s.get("upvote", 0),
            }
            for i, s in enumerate(all_snippets[:20])
        ],
        "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
