#!/usr/bin/env python3
"""
Apply to a BOSS job with a custom opener message via Playwright.

Adapted from boss-agent's ApplyJobAction. Uses the persistent browser
profile at .playwright/boss-profile (shared with boss_login.ts), so
login state is automatically reused.

Usage:
    python3 scripts/boss_apply.py --url "https://www.zhipin.com/job_detail/xxx.html" --opener "您好，..."

Output (JSON to stdout):
    {"ok": true, "message": "..."}
    {"ok": false, "error": "..."}
"""
import argparse
import json
import os
import sys
import time
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print(json.dumps({"ok": False, "error": "playwright not installed (pip install playwright)"}))
    sys.exit(1)


PROJECT_ROOT = Path(__file__).parent.parent
PROFILE_DIR = PROJECT_ROOT / ".playwright" / "boss-profile"


# Anti-detection init script
STEALTH_JS = r"""
Object.defineProperty(navigator, 'webdriver', {get: () => undefined});
Object.defineProperty(navigator, 'plugins', {
    get: () => [
        {name: 'Chrome PDF Plugin'},
        {name: 'Chrome PDF Viewer'},
        {name: 'Native Client'}
    ]
});
Object.defineProperty(navigator, 'languages', {get: () => ['zh-CN', 'zh', 'en']});
window.chrome = {
    runtime: {id: undefined},
    loadTimes: function(){return {}},
    csi: function(){return {}},
    app: {isInstalled: false}
};
"""


def log(msg: str) -> None:
    """Log to stderr so it doesn't pollute JSON output."""
    print(f"[boss_apply] {msg}", file=sys.stderr, flush=True)


def resolve_job_url(job_id_or_url: str) -> str:
    """
    Convert our internal job id (boss://job/<securityId>) to a real BOSS URL.
    If the input is already a full URL, return as-is.
    """
    if job_id_or_url.startswith("http"):
        return job_id_or_url
    if job_id_or_url.startswith("boss://job/"):
        security_id = job_id_or_url.replace("boss://job/", "")
        return f"https://www.zhipin.com/job_detail/{security_id}.html"
    return job_id_or_url


def apply_to_job(url: str, opener: str, *, headless: bool = True, timeout_s: int = 60) -> dict:
    """
    Open the job URL, click '立即沟通', fill the opener message, and send.

    Returns a dict with keys: ok, message, screenshot (on failure)
    """
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        context = p.chromium.launch_persistent_context(
            user_data_dir=str(PROFILE_DIR),
            channel=os.environ.get("PLAYWRIGHT_BROWSER_CHANNEL", "chrome"),
            headless=headless,
            viewport={"width": 1440, "height": 900},
            args=[
                "--disable-blink-features=AutomationControlled",
                "--no-sandbox",
            ],
        )

        context.add_init_script(STEALTH_JS)

        page = context.pages[0] if context.pages else context.new_page()
        page.set_default_timeout(timeout_s * 1000)

        try:
            log(f"navigating to {url}")
            page.goto(url, wait_until="domcontentloaded", timeout=timeout_s * 1000)
            time.sleep(2)

            # Check for security verification
            current_url = page.url.lower()
            if (
                "security.html" in current_url
                or "_security_check" in current_url
                or "/passport/zp/security" in current_url
            ):
                return {
                    "ok": False,
                    "error": "blocked_security_verification",
                    "message": "BOSS 触发了安全验证，需要在浏览器里手动完成",
                }

            body_text = ""
            try:
                body_text = page.inner_text("body", timeout=3000)
            except Exception:
                pass

            if "安全验证" in body_text:
                return {
                    "ok": False,
                    "error": "blocked_security_verification",
                    "message": "BOSS 安全验证页",
                }

            # Find the "立即沟通" / "投递简历" button
            apply_btn = None
            selectors = [
                'a:has-text("立即沟通")',
                'button:has-text("立即沟通")',
                'a:has-text("投递简历")',
                'button:has-text("投递简历")',
                '.btn-startchat',
                '.job-detail-header .btn',
                'a:has-text("继续沟通")',  # already greeted before
                'button:has-text("继续沟通")',
            ]
            for selector in selectors:
                try:
                    el = page.query_selector(selector)
                    if el and el.is_visible():
                        apply_btn = el
                        log(f"found apply button via: {selector}")
                        break
                except Exception:
                    continue

            if not apply_btn:
                # Maybe already in chat (from previous greet)
                chat_conv = page.query_selector('.chat-conversation, .chat-message-list')
                if chat_conv:
                    return {
                        "ok": False,
                        "error": "already_greeted",
                        "message": "这个岗位已经打过招呼了",
                    }
                return {
                    "ok": False,
                    "error": "apply_button_not_found",
                    "message": "找不到『立即沟通/投递简历』按钮",
                }

            apply_btn.scroll_into_view_if_needed()
            time.sleep(0.5)

            # Click — use JS evaluate to avoid target overlap issues
            try:
                apply_btn.evaluate("el => el.click()")
                log("clicked apply button via JS")
            except Exception:
                apply_btn.click(force=True)
                log("clicked apply button forced")

            time.sleep(2)

            # Look for the message dialog / chat input for the opener
            msg_input = None
            input_selectors = [
                'textarea[placeholder*="打招呼"]',
                'textarea[placeholder*="留言"]',
                'textarea[placeholder*="输入"]',
                '.chat-input textarea',
                '.dialog textarea',
                '.boss-popup textarea',
                '.message-input textarea',
                'textarea',
            ]
            for sel in input_selectors:
                try:
                    el = page.query_selector(sel)
                    if el and el.is_visible():
                        msg_input = el
                        log(f"found message input via: {sel}")
                        break
                except Exception:
                    continue

            if not msg_input:
                return {
                    "ok": True,
                    "message": "打招呼成功（未弹出自定义消息框，使用 BOSS 默认招呼语）",
                    "custom_opener_sent": False,
                }

            # Clear existing content and fill in the opener
            try:
                msg_input.click()
                time.sleep(0.3)
                msg_input.fill("")  # clear
                msg_input.fill(opener)
                log(f"filled opener ({len(opener)} chars)")
            except Exception as e:
                return {
                    "ok": False,
                    "error": "fill_failed",
                    "message": f"无法填入消息: {e}",
                }

            time.sleep(0.5)

            # Find and click the send button
            send_btn = None
            send_selectors = [
                'button:has-text("发送")',
                'button:has-text("确认")',
                'button:has-text("确定")',
                '.btn-send',
                '.dialog button:has-text("发送")',
                '.boss-popup button:has-text("发送")',
            ]
            for sel in send_selectors:
                try:
                    el = page.query_selector(sel)
                    if el and el.is_visible() and el.is_enabled():
                        send_btn = el
                        log(f"found send button via: {sel}")
                        break
                except Exception:
                    continue

            if not send_btn:
                return {
                    "ok": False,
                    "error": "send_button_not_found",
                    "message": "填入了消息但找不到『发送』按钮",
                }

            send_btn.click()
            time.sleep(2)

            # Verify success
            page_text = ""
            try:
                page_text = page.inner_text("body", timeout=2000)
            except Exception:
                pass

            if any(sig in page_text for sig in ["已发送", "发送成功", "已投递", "沟通成功"]):
                return {
                    "ok": True,
                    "message": "自定义招呼语已成功发送",
                    "custom_opener_sent": True,
                }

            return {
                "ok": True,
                "message": "操作完成（未检测到成功标志，建议在 BOSS APP 确认）",
                "custom_opener_sent": True,
            }

        except Exception as e:
            return {
                "ok": False,
                "error": "exception",
                "message": f"{type(e).__name__}: {e}",
            }
        finally:
            try:
                context.close()
            except Exception:
                pass


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", required=True, help="Job detail URL or boss://job/<id>")
    parser.add_argument("--opener", required=True, help="Custom opener message to send")
    parser.add_argument(
        "--headed",
        action="store_true",
        help="Show the Chrome window (default is headless). Useful for debugging captchas.",
    )
    args = parser.parse_args()

    # Env var override — BOSS_APPLY_HEADED=1 forces visible browser even without --headed.
    headed = args.headed or os.environ.get("BOSS_APPLY_HEADED") == "1"

    url = resolve_job_url(args.url)
    result = apply_to_job(url, args.opener, headless=not headed)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
