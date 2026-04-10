import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { findLocalDraft, findLocalJob, updateLocalJob } from "@/lib/jobs/local-store";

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
 * POST /api/jobs/[id]/apply
 *
 * Resolve the job's URL + the draft's custom opener, then spawn
 * scripts/boss_apply.py to perform a Playwright-driven apply with
 * the custom message. Updates job state to "submitted" on success.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);

  const job = await findLocalJob(decodedId);
  if (!job) {
    return NextResponse.json(
      { ok: false, error: { code: "not_found", message: "Job not found" } },
      { status: 404 },
    );
  }

  // Extract the custom opener from the job's draft, or from the request body
  const body = await request.json().catch(() => ({}));
  let opener: string | undefined = body.opener;

  if (!opener) {
    const draft = await findLocalDraft(decodedId);
    opener = draft?.opener || draft?.rewrittenSummary;
  }

  if (!opener) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "no_opener",
          message: "没有可用的 opener — 请先生成改写稿或手动传入 opener",
        },
      },
      { status: 400 },
    );
  }

  // Resolve the job URL (stored as boss://job/<securityId>)
  const jobUrl = job.url || "";
  if (!jobUrl) {
    return NextResponse.json(
      { ok: false, error: { code: "no_url", message: "Job has no URL" } },
      { status: 400 },
    );
  }

  const scriptPath = path.join(process.cwd(), "scripts", "boss_apply.py");

  try {
    const { stdout } = await exec(
      "python3",
      [scriptPath, "--url", jobUrl, "--opener", opener],
      {
        env: cleanEnv(),
        timeout: 120_000, // 2 minutes — Playwright + BOSS can be slow
        maxBuffer: 10 * 1024 * 1024,
      },
    );

    const result = JSON.parse(stdout.trim());

    if (result.ok) {
      await updateLocalJob(decodedId, (current) => ({
        ...current,
        currentState: "submitted",
      }));
    }

    return NextResponse.json(result, { status: result.ok ? 200 : 409 });
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    // Try to parse stdout if present — the script always returns JSON
    if (e.stdout) {
      try {
        const parsed = JSON.parse(e.stdout.trim());
        return NextResponse.json(parsed, { status: 409 });
      } catch {
        // fall through
      }
    }
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "script_error",
          message: (e.stderr || e.message || "unknown error").slice(-500),
        },
      },
      { status: 500 },
    );
  }
}
