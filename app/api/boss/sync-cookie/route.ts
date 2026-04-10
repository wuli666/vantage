import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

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

/**
 * Import BOSS cookies from a local browser into the `boss` CLI session.
 * Runs `boss login --cookie-source <source>`. This command does NOT
 * support --json, so we inspect stdout text for "成功" / "登录成功".
 */
export async function POST(request: NextRequest) {
  const { source = "chrome" } = await request.json().catch(() => ({}));

  try {
    const { stdout, stderr } = await exec(
      "boss",
      ["login", "--cookie-source", source],
      { env: cleanEnv(), timeout: 30_000 },
    );

    const combined = `${stdout}\n${stderr}`;
    if (/登录成功|已登录|成功/.test(combined)) {
      // Parse cookie count if present
      const match = combined.match(/\((\d+)\s*cookies?\)/);
      return NextResponse.json({
        ok: true,
        data: {
          message: combined.trim().split("\n")[0] || "登录成功",
          cookieCount: match ? Number(match[1]) : undefined,
          source,
        },
      });
    }

    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "login_failed",
          message: combined.trim() || "boss login 未返回成功信号",
        },
      },
      { status: 409 },
    );
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    const combined = `${e.stdout || ""}\n${e.stderr || ""}`.trim();
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "cli_error",
          message: combined || e.message || "boss login failed",
        },
      },
      { status: 500 },
    );
  }
}
