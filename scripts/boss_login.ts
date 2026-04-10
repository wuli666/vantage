/**
 * Open a headed Chrome window for the user to complete BOSS login or
 * security verification. Polls the page state in a loop and writes
 * progress to data/boss-login-state.json.
 *
 * Usage:
 *   npx tsx scripts/boss_login.ts
 *
 * Environment:
 *   PLAYWRIGHT_BOSS_PROFILE_DIR — custom profile directory
 *   BOSS_LOGIN_TIMEOUT_MS        — default 300_000 (5 minutes)
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { classifyBossPage } from "@/lib/boss/playwright-page";

type LoginState = {
  status: "starting" | "waiting" | "success" | "failed" | "timeout";
  message: string;
  updatedAt: string;
};

const DATA_DIR = path.join(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIR, "boss-login-state.json");

function writeState(state: Omit<LoginState, "updatedAt">) {
  mkdirSync(DATA_DIR, { recursive: true });
  const payload: LoginState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };
  writeFileSync(STATE_FILE, JSON.stringify(payload, null, 2), "utf8");
}

function resolveProfileDir() {
  return (
    process.env.PLAYWRIGHT_BOSS_PROFILE_DIR ||
    path.join(process.cwd(), ".playwright", "boss-profile")
  );
}

async function main(): Promise<void> {
  const timeoutMs = Number(process.env.BOSS_LOGIN_TIMEOUT_MS ?? 300_000);
  const profileDir = resolveProfileDir();
  mkdirSync(profileDir, { recursive: true });

  writeState({ status: "starting", message: "正在启动浏览器..." });

  const context = await chromium.launchPersistentContext(profileDir, {
    channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL || "chrome",
    headless: false,
    viewport: { width: 1440, height: 1024 },
  });

  const page = context.pages()[0] ?? (await context.newPage());

  try {
    await page.goto("https://www.zhipin.com/web/geek/job?query=后端&city=101020100", {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });

    writeState({
      status: "waiting",
      message: "请在打开的浏览器中扫码登录或完成安全验证",
    });

    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      await page.waitForTimeout(2500);

      // page might have been navigated / closed; recover gracefully
      let url: string;
      let bodyText: string;
      try {
        url = page.url();
        bodyText = await page.locator("body").innerText({ timeout: 3000 });
      } catch {
        continue;
      }

      const state = classifyBossPage({ url, bodyText });
      if (state.kind === "ready") {
        writeState({
          status: "success",
          message: "登录成功，Profile 已保存",
        });
        return;
      }
    }

    writeState({
      status: "timeout",
      message: "等待超时，请重试",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    writeState({ status: "failed", message });
  } finally {
    await context.close().catch(() => {});
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  writeState({ status: "failed", message });
  process.exit(1);
});
