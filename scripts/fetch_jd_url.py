#!/usr/bin/env python3
"""
Fetch a job description from any URL via Playwright.

Reuses the existing .playwright/boss-profile so BOSS Zhipin links work
without re-login.

Usage:
    python3 scripts/fetch_jd_url.py "<url>"

Output (JSON to stdout):
    {"ok": true, "title": "...", "jd": "...", "url": "..."}
    {"ok": false, "error": "..."}
"""
import argparse
import json
import os
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).parent.parent
PROFILE_DIR = PROJECT_ROOT / ".playwright" / "boss-profile"


def fetch_jd(url: str, timeout_s: int = 30) -> dict:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return {"ok": False, "error": "playwright not installed"}

    PROFILE_DIR.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        try:
            context = p.chromium.launch_persistent_context(
                user_data_dir=str(PROFILE_DIR),
                headless=True,
                viewport={"width": 414, "height": 896},  # mobile viewport
                user_agent=(
                    "Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X) "
                    "AppleWebKit/605.1.15 (KHTML, like Gecko) "
                    "Version/14.0 Mobile/15E148 Safari/604.1"
                ),
                args=[
                    "--disable-blink-features=AutomationControlled",
                    "--no-sandbox",
                ],
            )
        except Exception as e:
            return {"ok": False, "error": f"launch failed: {e}"}

        page = context.pages[0] if context.pages else context.new_page()
        page.set_default_timeout(timeout_s * 1000)

        try:
            page.goto(url, wait_until="networkidle", timeout=timeout_s * 1000)
        except Exception as e:
            try:
                # Try with just domcontentloaded
                page.goto(url, wait_until="domcontentloaded", timeout=10_000)
            except Exception:
                context.close()
                return {"ok": False, "error": f"navigation failed: {e}"}

        # Give SPA time to render
        page.wait_for_timeout(2500)

        # Try to extract JD content from common BOSS DOM structures
        title = ""
        jd = ""

        # Title selectors
        title_selectors = [
            ".job-name",
            ".job-detail-title",
            "h1",
            "[class*='job-title']",
            "[class*='jobName']",
        ]
        for sel in title_selectors:
            try:
                el = page.query_selector(sel)
                if el:
                    text = (el.inner_text() or "").strip()
                    if text and len(text) < 100:
                        title = text
                        break
            except Exception:
                continue

        # JD body selectors (BOSS-specific + fallbacks)
        jd_selectors = [
            ".job-detail-section",
            ".text",
            ".job-sec-text",
            "[class*='job-detail']",
            "[class*='postDescription']",
            ".desc",
        ]
        for sel in jd_selectors:
            try:
                els = page.query_selector_all(sel)
                for el in els:
                    text = (el.inner_text() or "").strip()
                    if text and len(text) > 100:
                        jd = text
                        break
                if jd:
                    break
            except Exception:
                continue

        # Try to extract company name from BOSS-specific elements
        company = ""
        company_selectors = [
            ".company-name",
            "[class*='company-name']",
            "[class*='brandName']",
            "a[ka*='brand']",
        ]
        for sel in company_selectors:
            try:
                el = page.query_selector(sel)
                if el:
                    text = (el.inner_text() or "").strip()
                    if text and len(text) < 50:
                        company = text
                        break
            except Exception:
                continue

        # Fallback: try to find company in body text via heuristic patterns
        if not company:
            try:
                body_text = page.inner_text("body")
                # BOSS pages often have lines like "公司名 已上市" or "公司名 - HR"
                import re as _re
                m = _re.search(r"\n([\u4e00-\u9fa5A-Za-z][^\n]{2,30})\s+(已上市|未融资|[A-D]轮|不需要融资)", body_text)
                if m:
                    company = m.group(1).strip()
            except Exception:
                pass

        # Last-resort: grab the whole body text
        if not jd:
            try:
                body_text = page.inner_text("body")
                # Filter out nav/footer noise
                if body_text and len(body_text) > 200:
                    jd = body_text[:5000]
            except Exception:
                pass

        final_url = page.url
        context.close()

        if not jd:
            return {"ok": False, "error": "could not extract JD content from page"}

        return {
            "ok": True,
            "title": title,
            "company": company,
            "jd": jd,
            "url": final_url,
        }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("url")
    args = parser.parse_args()

    result = fetch_jd(args.url)
    print(json.dumps(result, ensure_ascii=False))
    return 0 if result.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
