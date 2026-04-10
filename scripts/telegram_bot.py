#!/usr/bin/env python3
"""
Vantage Telegram Bot — inbox + notification layer.

Commands:
  /start      — welcome + list commands
  /analyze    — send a JD (text or link) to analyze
  /company    — send a company name to collect intel
  /status     — show agent state + recent timeline
  /help       — same as /start

Environment:
  TELEGRAM_BOT_TOKEN — from @BotFather
  DASHSCOPE_API_KEY  — reused for Qwen calls
"""
import asyncio
import json
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path

PROJECT_ROOT = Path(__file__).parent.parent
os.chdir(PROJECT_ROOT)
sys.path.insert(0, str(PROJECT_ROOT))

# httpx doesn't accept the bare `socks://` scheme. Telegram is blocked in
# mainland China so we need a proxy — keep HTTP_PROXY/HTTPS_PROXY but clear
# ALL_PROXY which causes the "Unknown scheme" crash.
for k in ("ALL_PROXY", "all_proxy"):
    os.environ.pop(k, None)

# Load env from .env.local (if present)
env_file = PROJECT_ROOT / ".env.local"
if env_file.exists():
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))

import html
import re
from urllib.parse import urlparse

from telegram import Update  # noqa: E402
from telegram.constants import ParseMode  # noqa: E402
from telegram.ext import (  # noqa: E402
    Application,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)

from agent_service.archetype_ops import (  # noqa: E402
    _call_qwen,
    MODEL_SMART,
)
from agent_service.boss_tools import get_job_detail  # noqa: E402


DATA_DIR = PROJECT_ROOT / "data"
STATE_FILE = DATA_DIR / "agent-state.json"
JOBS_FILE = DATA_DIR / "boss-jobs.json"
PERSONA_FILE = DATA_DIR / "candidate-persona.json"
TG_INBOX_FILE = DATA_DIR / "tg-inbox.json"


# ============================================================
# Helpers
# ============================================================


def read_json(path: Path, default):
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def write_json(path: Path, data) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


def append_to_inbox(entry: dict) -> None:
    inbox = read_json(TG_INBOX_FILE, [])
    if not isinstance(inbox, list):
        inbox = []
    inbox.insert(0, {
        **entry,
        "timestamp": datetime.utcnow().isoformat() + "Z",
    })
    # keep last 50
    write_json(TG_INBOX_FILE, inbox[:50])


# ============================================================
# Quick JD analysis via Qwen (lightweight, no persona required)
# ============================================================

JD_QUICK_ANALYZE_PROMPT = """你是一个求职顾问。快速分析以下岗位描述（JD），用中文给出一份精简的决策卡。

返回严格 JSON：

{
  "title": "岗位标题（如果能识别）",
  "company": "公司（如果能识别）",
  "verdict": "建议投 / 谨慎投 / 暂不投 之一",
  "verdict_reason": "1-2 句话说明",
  "key_requirements": ["3-5 个核心硬性要求"],
  "red_flags": ["JD 里的风险信号，最多 3 条"],
  "questions_to_ask_hr": ["值得在面试时问 HR 的 3 个具体问题"]
}

只返回 JSON。"""


def quick_analyze_jd(jd_text: str, persona: dict | None = None) -> dict:
    """Quick JD analysis without full persona context (for TG inbound)."""
    persona_bit = ""
    if persona:
        persona_bit = f"\n# 候选人画像（参考）\n{json.dumps({k: persona.get(k) for k in ['summary', 'seniority', 'core_competencies']}, ensure_ascii=False)}\n"

    user_content = f"{persona_bit}# JD 内容\n{jd_text[:4000]}"

    return _call_qwen(
        JD_QUICK_ANALYZE_PROMPT,
        user_content,
        model=MODEL_SMART,
        temperature=0.3,
        max_input_chars=6000,
        timeout=90,
    )


# ============================================================
# Command handlers
# ============================================================

WELCOME_MSG = """🎯 <b>Vantage Job Copilot</b>

你的 AI 求职决策助手。

<b>你可以直接发：</b>
• 一段 JD 文本 → 我会分析匹配度和风险
• 一个 BOSS 直聘链接 → 自动抓取并分析
• 一个公司名 → 我会获取公司情报
• 任何问题 → 直接问我

<b>命令：</b>
/analyze — 分析岗位
/company — 查公司情报
/status — 看当前状态
/help — 帮助

Dashboard: http://localhost:3001"""


async def cmd_start(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(WELCOME_MSG, parse_mode=ParseMode.HTML)


async def cmd_help(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    await cmd_start(update, ctx)


async def cmd_status(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    state = read_json(STATE_FILE, {})
    jobs = read_json(JOBS_FILE, [])

    if not state:
        await update.message.reply_text("Agent 还没有启动。去 Dashboard 触发一次扫描。")
        return

    def esc(s: str) -> str:
        return html.escape(str(s or ""))

    phase = state.get("phase", "unknown")
    status = state.get("status", "unknown")
    progress = state.get("progress") or {}
    message = state.get("message", "")

    lines = [
        "<b>Agent 状态</b>",
        f"• 阶段: <code>{esc(phase)}</code>",
        f"• 状态: <code>{esc(status)}</code>",
    ]
    if progress.get("total"):
        lines.append(f"• 进度: {progress.get('current', 0)} / {progress.get('total', 0)}")
    if message:
        lines.append(f"• 消息: {esc(message)}")

    lines.append("")
    lines.append(f"<b>岗位库</b>: 共 {len(jobs)} 个")

    if jobs:
        scored = [j for j in jobs if j.get("score") is not None]
        if scored:
            top = sorted(scored, key=lambda j: -(j.get("score") or 0))[:3]
            lines.append("")
            lines.append("<b>Top 3 匹配岗位</b>")
            for j in top:
                lines.append(f"• {j.get('score', '?')} — {esc(str(j.get('title', '?'))[:30])} @ {esc(str(j.get('company', '?'))[:15])}")

    await update.message.reply_text("\n".join(lines), parse_mode=ParseMode.HTML)


async def cmd_analyze(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    text = " ".join(ctx.args) if ctx.args else ""
    if not text:
        await update.message.reply_text(
            "请把 JD 文本或链接作为参数发过来：\n`/analyze 你的 JD 文本...`\n或者直接把 JD 文本作为普通消息发给我。",
            parse_mode=ParseMode.MARKDOWN,
        )
        return
    await _do_analyze(update, text)


async def cmd_company(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    company = " ".join(ctx.args) if ctx.args else ""
    if not company:
        await update.message.reply_text(
            "请提供公司名：\n`/company 浙江大华`",
            parse_mode=ParseMode.MARKDOWN,
        )
        return
    await _do_company(update, company)


# ============================================================
# Core workflows
# ============================================================


def _extract_boss_security_id(url: str) -> str | None:
    """Extract the securityId from a BOSS Zhipin job URL.

    Supports several URL formats:
      - Web:    https://www.zhipin.com/job_detail/<id>.html
      - Mobile: https://m.zhipin.com/mpa/html/weijd/weijd-job/<id>?...
      - Mobile: https://m.zhipin.com/mpa/html/get/.../job_detail/<id>?...
    """
    # Web format
    match = re.search(r"job_detail/([^./?&]+)", url)
    if match:
        return match.group(1)
    # Mobile format
    match = re.search(r"weijd-job/([^./?&]+)", url)
    if match:
        return match.group(1)
    return None


def _fetch_jd_from_url(url: str) -> tuple[str | None, dict | None]:
    """
    Try to fetch the actual JD text from a URL.
    Returns (jd_text, metadata_dict) or (None, None) if can't.

    Strategy:
      1. For BOSS Zhipin URLs with a standard securityId → boss CLI detail (fast)
      2. Fallback (any URL): spawn fetch_jd_url.py Playwright fetcher
    """
    parsed = urlparse(url)

    # Strategy 1: BOSS detail API via securityId
    if "zhipin.com" in parsed.netloc:
        sec_id = _extract_boss_security_id(url)
        if sec_id:
            try:
                result = get_job_detail(sec_id)
                if result.get("ok"):
                    d = result.get("data", {})
                    jd_text = d.get("postDescription", "")
                    if jd_text:
                        return jd_text, {
                            "title": d.get("positionName", ""),
                            "salary": d.get("salaryDesc", ""),
                            "experience": d.get("experienceName", ""),
                            "degree": d.get("degreeName", ""),
                            "location": d.get("locationName", ""),
                            "boss_active": d.get("bossActiveTime", ""),
                        }
            except Exception:
                pass

    # Strategy 2: Playwright fetcher (handles SPA pages, mobile URLs, etc.)
    try:
        script = str(PROJECT_ROOT / "scripts" / "fetch_jd_url.py")
        clean_env = {k: v for k, v in os.environ.items() if "proxy" not in k.lower()}
        clean_env["NO_PROXY"] = "*"
        proc = subprocess.run(
            ["python3", script, url],
            capture_output=True,
            text=True,
            timeout=120,
            env=clean_env,
        )
        if proc.returncode == 0:
            data = json.loads(proc.stdout.strip())
            if data.get("ok") and data.get("jd"):
                return data["jd"], {
                    "title": data.get("title", ""),
                    "company": data.get("company", ""),
                }
    except Exception:
        pass

    return None, None


async def _do_analyze(update: Update, text: str) -> None:
    """Quick JD analysis via Qwen. Handles both raw JD text and BOSS URLs."""
    msg = await update.message.reply_text("🔍 正在分析岗位...")

    # If the text looks like a URL, try to fetch the real JD
    text_stripped = text.strip()
    is_url = text_stripped.startswith("http://") or text_stripped.startswith("https://")
    metadata = None

    if is_url:
        try:
            await msg.edit_text("🔗 检测到链接，正在抓取岗位详情...")
        except Exception:
            pass
        jd_text, meta = await asyncio.to_thread(_fetch_jd_from_url, text_stripped)
        if jd_text:
            text = jd_text
            metadata = meta
            try:
                await msg.edit_text("🔍 已拿到 JD，正在分析...")
            except Exception:
                pass
        else:
            try:
                await msg.edit_text(
                    "❌ 无法从这个链接抓取 JD\n\n"
                    "目前只支持 BOSS 直聘链接（zhipin.com/job_detail/xxx.html）。\n"
                    "请直接把 JD 文本复制过来给我。"
                )
            except Exception:
                pass
            return

    persona = read_json(PERSONA_FILE, None)

    try:
        result = await asyncio.to_thread(quick_analyze_jd, text, persona)
    except Exception as e:
        try:
            await msg.edit_text(f"❌ 分析失败: {e}")
        except Exception:
            pass
        return

    title = result.get("title") or (metadata.get("title") if metadata else "") or "未识别标题"
    company = result.get("company", "")
    verdict = result.get("verdict", "")
    reason = result.get("verdict_reason", "")

    icon = "✅" if "建议投" in verdict else ("⚠️" if "谨慎" in verdict else "❌")

    # Build HTML output (Telegram HTML mode is more permissive than Markdown)
    def esc(s: str) -> str:
        return html.escape(str(s or ""))

    lines = [f"<b>{esc(title)}</b>"]
    if company:
        lines.append(f"<i>{esc(company)}</i>")
    if metadata:
        meta_bits = []
        if metadata.get("salary"):
            meta_bits.append(esc(metadata["salary"]))
        if metadata.get("location"):
            meta_bits.append(esc(metadata["location"]))
        if metadata.get("experience"):
            meta_bits.append(esc(metadata["experience"]))
        if meta_bits:
            lines.append(f"<i>{' · '.join(meta_bits)}</i>")
    lines.append("")
    lines.append(f"{icon} <b>{esc(verdict)}</b>")
    lines.append(esc(reason))
    lines.append("")

    reqs = result.get("key_requirements") or []
    if reqs:
        lines.append("<b>核心要求</b>")
        for r in reqs:
            lines.append(f"• {esc(r)}")
        lines.append("")

    reds = result.get("red_flags") or []
    if reds:
        lines.append("⚠️ <b>风险信号</b>")
        for r in reds:
            lines.append(f"• {esc(r)}")
        lines.append("")

    qs = result.get("questions_to_ask_hr") or []
    if qs:
        lines.append("❓ <b>面试可问 HR</b>")
        for q in qs:
            lines.append(f"• {esc(q)}")

    append_to_inbox({"type": "analyze", "text": text[:500], "result": result})

    output = "\n".join(lines)
    try:
        await msg.edit_text(output[:4000], parse_mode=ParseMode.HTML)
    except Exception as e:
        # Fallback to plain text if HTML parsing fails
        plain = re.sub(r"<[^>]+>", "", output)
        try:
            await msg.edit_text(plain[:4000])
        except Exception:
            print(f"[telegram-bot] failed to send analyze result: {e}", file=sys.stderr)

    # Auto-trigger company intel as a follow-up if we know the company
    detected_company = company or (metadata.get("company", "") if metadata else "")
    if not detected_company and result.get("company"):
        detected_company = result["company"]

    if detected_company and len(detected_company) > 1 and detected_company != "未识别标题":
        await update.message.reply_text(
            f"🔄 检测到公司 <b>{html.escape(detected_company)}</b>，正在后台获取公司情报，3-5 分钟后追加...",
            parse_mode=ParseMode.HTML,
        )
        # Fire-and-forget company intel
        asyncio.create_task(_do_company(update, detected_company))


async def _do_company(update: Update, company: str) -> None:
    """Collect company intel by spawning the collect_intel.py script."""
    msg = await update.message.reply_text(
        f"🔍 正在获取 <b>{html.escape(company)}</b> 的情报，大约需要 3-5 分钟...",
        parse_mode=ParseMode.HTML,
    )

    try:
        script = str(PROJECT_ROOT / "scripts" / "collect_intel.py")
        clean_env = {k: v for k, v in os.environ.items() if "proxy" not in k.lower()}
        clean_env["NO_PROXY"] = "*"

        proc = await asyncio.create_subprocess_exec(
            "python3",
            script,
            "--company",
            company,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            env=clean_env,
        )
        stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=900)
    except asyncio.TimeoutError:
        await msg.edit_text("❌ 情报收集超时（超过 15 分钟）")
        return
    except Exception as e:
        await msg.edit_text(f"❌ 调用失败: {e}")
        return

    try:
        intel = json.loads(stdout.decode("utf-8").strip())
    except Exception:
        err = stderr.decode("utf-8", errors="ignore")[-500:]
        await msg.edit_text(f"❌ 解析结果失败\n\n{err}")
        return

    def esc(s: str) -> str:
        return html.escape(str(s or ""))

    # Format intel for Telegram (HTML mode)
    lines = [
        f"📊 <b>{esc(intel.get('company', company))}</b>",
        f"置信度: <code>{esc(intel.get('confidence', 'low'))}</code>",
        "",
    ]

    sources = intel.get("sources") or []
    if sources:
        source_str = " · ".join(f"{s['platform']}: {s.get('count', 0)}" for s in sources)
        lines.append(f"<i>数据来源: {esc(source_str)}</i>")
        lines.append("")

    rep = intel.get("reputation_summary", "")
    if rep:
        lines.append(f"<b>口碑</b>\n{esc(rep)}\n")

    intv = intel.get("interview_experience", "")
    if intv:
        lines.append(f"<b>面试</b>\n{esc(intv)}\n")

    wrk = intel.get("work_intensity", "")
    if wrk:
        lines.append(f"<b>加班</b>\n{esc(wrk)}\n")

    reds = intel.get("red_flags") or []
    if reds:
        lines.append("⚠️ <b>风险信号</b>")
        for r in reds:
            lines.append(f"• {esc(r)}")
        lines.append("")

    greens = intel.get("green_flags") or []
    if greens:
        lines.append("✅ <b>正面信号</b>")
        for g in greens:
            lines.append(f"• {esc(g)}")
        lines.append("")

    tips = intel.get("insider_tips") or []
    if tips:
        lines.append("💡 <b>内部建议</b>")
        for t in tips:
            lines.append(f"• {esc(t)}")

    append_to_inbox({"type": "company", "company": company, "intel": intel})

    output = "\n".join(lines)
    try:
        await msg.edit_text(output[:4000], parse_mode=ParseMode.HTML)
    except Exception:
        plain = re.sub(r"<[^>]+>", "", output)
        try:
            await msg.edit_text(plain[:4000])
        except Exception as e:
            print(f"[telegram-bot] failed to send intel: {e}", file=sys.stderr)


# ============================================================
# Single-LLM-call routing via Qwen tool calling
# ============================================================

ASSISTANT_SYSTEM_PROMPT = """你是 Vantage Job Copilot，一个用户的 AI 求职决策助手。

你能做的事：
1. 分析岗位 (analyze_jd 工具) — 当用户给你一段 JD 文本时调用
2. 查公司情报 (get_company_intel 工具) — 当用户想了解某家公司的口碑、面试、加班时调用
3. 看 agent 状态 (get_agent_status 工具) — 当用户问"现在状态"或"扫描进度"时调用
4. 直接对话 — 当用户在闲聊、问候、求帮助时不调用任何工具，直接回复

行为规则：
- 对话用中文，简洁友好
- 不要主动猜测用户意图，模糊时直接问
- 一次只调一个工具
- 如果用户的消息既像 JD 又像问题，优先 analyze_jd
- 用户说"分析下 X 公司"或类似的，调 get_company_intel
- 短问候（你好/在吗/谢谢/?）不调任何工具，直接回复"""

ASSISTANT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "analyze_jd",
            "description": "Analyze a job description text. Use when the user provides JD content directly or implies they want to analyze a posting.",
            "parameters": {
                "type": "object",
                "properties": {
                    "jd_text": {
                        "type": "string",
                        "description": "The full job description text",
                    },
                },
                "required": ["jd_text"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_company_intel",
            "description": "Collect public reviews and intel about a company from Zhihu/Xiaohongshu. Use when user wants to know what working at a specific company is like.",
            "parameters": {
                "type": "object",
                "properties": {
                    "company": {
                        "type": "string",
                        "description": "The company name to look up",
                    },
                },
                "required": ["company"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_agent_status",
            "description": "Show the current agent status, recent activity, and top scored jobs. Use when user asks about progress or current state.",
            "parameters": {"type": "object", "properties": {}},
        },
    },
]


def _qwen_tool_call(messages: list[dict]) -> dict:
    """Call Qwen with tool definitions. Returns the raw assistant message."""
    import json as _json
    import urllib.request
    from agent_service.archetype_ops import _load_env_local

    _load_env_local()
    api_key = os.environ.get("DASHSCOPE_API_KEY")
    if not api_key:
        raise RuntimeError("DASHSCOPE_API_KEY not configured")

    body = _json.dumps({
        "model": "qwen-plus",
        "messages": messages,
        "tools": ASSISTANT_TOOLS,
        "tool_choice": "auto",
        "temperature": 0.3,
    }).encode("utf-8")

    req = urllib.request.Request(
        "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = _json.loads(resp.read().decode("utf-8"))
    return data["choices"][0]["message"]


async def on_message(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    """
    Single Qwen call sees the user message + tool definitions, decides
    whether to call a tool or reply directly. No intent classification step.
    """
    text = (update.message.text or "").strip()
    if not text:
        return

    # Cheap shortcuts to skip the LLM call entirely
    if text.startswith("http://") or text.startswith("https://"):
        await _do_analyze(update, text)
        return
    if len(text) > 200 and any(
        k in text for k in ("岗位职责", "任职要求", "工作职责", "学历要求", "薪资", "招聘")
    ):
        await _do_analyze(update, text)
        return

    # Single LLM call with tools available
    try:
        msg = await asyncio.to_thread(
            _qwen_tool_call,
            [
                {"role": "system", "content": ASSISTANT_SYSTEM_PROMPT},
                {"role": "user", "content": text},
            ],
        )
    except Exception as e:
        print(f"[telegram-bot] qwen tool call failed: {e}", file=sys.stderr)
        await update.message.reply_text("嗯，告诉我具体想做什么？可以发 JD 文本、岗位链接、公司名。")
        return

    tool_calls = msg.get("tool_calls") or []

    if not tool_calls:
        # Free-form reply
        reply = (msg.get("content") or "").strip()
        if reply:
            await update.message.reply_text(reply)
        return

    # Dispatch the first tool call
    call = tool_calls[0]
    func = call.get("function", {})
    name = func.get("name")
    try:
        args = json.loads(func.get("arguments", "{}"))
    except json.JSONDecodeError:
        args = {}

    if name == "analyze_jd":
        await _do_analyze(update, args.get("jd_text", text))
    elif name == "get_company_intel":
        company = args.get("company") or text
        await _do_company(update, company)
    elif name == "get_agent_status":
        await cmd_status(update, ctx)
    else:
        await update.message.reply_text(
            "不太明白你的意思，可以发 JD 文本、岗位链接、或者公司名。"
        )


# ============================================================
# Main
# ============================================================


def main() -> None:
    token = os.environ.get("TELEGRAM_BOT_TOKEN")
    if not token:
        print(
            "ERROR: TELEGRAM_BOT_TOKEN not set. Add it to .env.local:\n"
            "  TELEGRAM_BOT_TOKEN=<your_bot_token_from_@BotFather>",
            file=sys.stderr,
        )
        sys.exit(1)

    # Telegram is blocked in mainland China — pass HTTP proxy explicitly.
    # python-telegram-bot does NOT auto-pick up HTTP_PROXY env vars.
    proxy_url = os.environ.get("HTTPS_PROXY") or os.environ.get("HTTP_PROXY")
    builder = Application.builder().token(token)
    if proxy_url:
        print(f"[telegram-bot] using proxy: {proxy_url}", file=sys.stderr)
        builder = builder.proxy(proxy_url).get_updates_proxy(proxy_url)
    app = builder.build()

    app.add_handler(CommandHandler("start", cmd_start))
    app.add_handler(CommandHandler("help", cmd_help))
    app.add_handler(CommandHandler("status", cmd_status))
    app.add_handler(CommandHandler("analyze", cmd_analyze))
    app.add_handler(CommandHandler("company", cmd_company))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_message))

    print("[telegram-bot] starting polling...", file=sys.stderr)
    app.run_polling(drop_pending_updates=True)


if __name__ == "__main__":
    main()
