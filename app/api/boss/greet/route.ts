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
 * Send a "greet" (apply) to a BOSS job.
 * Body: { securityId: string, lid?: string }
 */
export async function POST(request: NextRequest) {
  const { securityId, lid } = await request.json();

  if (!securityId) {
    return NextResponse.json(
      { ok: false, error: { code: "bad_request", message: "securityId is required" } },
      { status: 400 },
    );
  }

  const args = ["greet", securityId];
  if (lid) args.push("--lid", lid);
  args.push("--json");

  try {
    const { stdout } = await exec("boss", args, {
      env: cleanEnv(),
      timeout: 30_000,
    });
    const envelope = JSON.parse(stdout.trim());
    return NextResponse.json(envelope);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, error: { code: "cli_error", message } },
      { status: 500 },
    );
  }
}
