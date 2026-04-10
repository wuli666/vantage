import { NextResponse } from "next/server";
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

export async function GET() {
  try {
    const { stdout } = await exec("boss", ["me", "--json"], {
      env: cleanEnv(),
      timeout: 15_000,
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
