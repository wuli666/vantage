import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import path from "node:path";

/**
 * POST /api/connections/login
 *
 * Body: { platform: "boss" | "zhihu" | "xhs" | "wb" }
 *
 * Triggers the appropriate login flow:
 *   - boss: spawns scripts/boss_login.ts (headed Chrome, QR scan)
 *   - zhihu/xhs/wb: calls MediaCrawler API to start a QR-code login crawl
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const platform: string = body.platform;

  if (!platform) {
    return NextResponse.json(
      { ok: false, error: "platform is required" },
      { status: 400 },
    );
  }

  // ---- BOSS: headed Chrome login ----
  if (platform === "boss") {
    const script = path.join(process.cwd(), "scripts", "boss_login.ts");
    try {
      // Fire-and-forget: the login script opens a headed Chrome window.
      // User scans QR in that window; script exits when login completes.
      execFile("npx", ["tsx", script], {
        timeout: 120_000,
        env: { ...process.env, NO_PROXY: "*" },
      });
      return NextResponse.json({
        ok: true,
        message: "BOSS 登录窗口已打开，请在浏览器中扫码",
      });
    } catch (e) {
      return NextResponse.json(
        {
          ok: false,
          error: e instanceof Error ? e.message.slice(0, 200) : "启动失败",
        },
        { status: 500 },
      );
    }
  }

  // ---- MediaCrawler platforms: QR-code login via API ----
  const mcApi = process.env.MEDIACRAWLER_API || "http://localhost:8080";
  const platformMap: Record<string, string> = {
    zhihu: "zhihu",
    xhs: "xhs",
    wb: "wb",
  };

  const mcPlatform = platformMap[platform];
  if (!mcPlatform) {
    return NextResponse.json(
      { ok: false, error: `unknown platform: ${platform}` },
      { status: 400 },
    );
  }

  try {
    const res = await fetch(`${mcApi}/api/crawler/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        platform: mcPlatform,
        login_type: "qrcode",
        crawler_type: "search",
        keywords: "test",
        start_page: 1,
        enable_comments: false,
        save_option: "jsonl",
        headless: false, // Must be visible for QR scan
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return NextResponse.json(
        { ok: false, error: `MediaCrawler error: ${text.slice(0, 200)}` },
        { status: 502 },
      );
    }

    const platformNames: Record<string, string> = {
      zhihu: "知乎",
      xhs: "小红书",
      wb: "微博",
    };

    return NextResponse.json({
      ok: true,
      message: `${platformNames[platform]} 登录窗口已打开，请扫码`,
    });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error:
          e instanceof Error
            ? e.message.includes("timeout")
              ? "MediaCrawler API 未响应 — 请确认已启动"
              : e.message.slice(0, 200)
            : "请求失败",
      },
      { status: 502 },
    );
  }
}
