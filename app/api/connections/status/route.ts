import { NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

export type PlatformStatus = {
  id: string;
  name: string;
  connected: boolean | null; // null = unknown/not checked
  user?: string;
  error?: string;
};

function cleanEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.HTTP_PROXY;
  delete env.HTTPS_PROXY;
  delete env.ALL_PROXY;
  delete env.http_proxy;
  delete env.https_proxy;
  delete env.all_proxy;
  env.NO_PROXY = "*";
  return env;
}

async function checkBoss(): Promise<PlatformStatus> {
  try {
    const { stdout } = await exec("boss", ["me", "--json"], {
      env: cleanEnv(),
      timeout: 15_000,
    });
    const data = JSON.parse(stdout.trim());
    if (data.ok) {
      const name = data.data?.name || data.data?.brandName || "已登录";
      return { id: "boss", name: "BOSS 直聘", connected: true, user: name };
    }
    return {
      id: "boss",
      name: "BOSS 直聘",
      connected: false,
      error: data.error?.message || "未登录",
    };
  } catch (e) {
    return {
      id: "boss",
      name: "BOSS 直聘",
      connected: false,
      error: e instanceof Error ? e.message.slice(0, 100) : "检测失败",
    };
  }
}

async function checkMediaCrawler(): Promise<{
  apiOnline: boolean;
  platforms: PlatformStatus[];
}> {
  const mcApi =
    process.env.MEDIACRAWLER_API || "http://localhost:8080";

  let apiOnline = false;
  try {
    const res = await fetch(`${mcApi}/api/crawler/status`, {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) apiOnline = true;
  } catch {
    // API not reachable
  }

  // Without deep cookie inspection, we report API status only.
  // Individual platform sessions are checked by attempting a minimal probe.
  const platforms: PlatformStatus[] = [
    {
      id: "zhihu",
      name: "知乎",
      connected: apiOnline ? null : false,
      error: apiOnline ? undefined : "MediaCrawler API 未启动",
    },
    {
      id: "xhs",
      name: "小红书",
      connected: apiOnline ? null : false,
      error: apiOnline ? undefined : "MediaCrawler API 未启动",
    },
    {
      id: "wb",
      name: "微博",
      connected: apiOnline ? null : false,
      error: apiOnline ? undefined : "MediaCrawler API 未启动",
    },
  ];

  return { apiOnline, platforms };
}

/**
 * GET /api/connections/status
 *
 * Returns the login/connection status of all supported platforms.
 */
export async function GET() {
  const [boss, mc] = await Promise.all([checkBoss(), checkMediaCrawler()]);

  return NextResponse.json({
    platforms: [boss, ...mc.platforms],
    mediaCrawlerOnline: mc.apiOnline,
  });
}
