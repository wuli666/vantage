import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { findLocalJob, updateLocalJob } from "@/lib/jobs/local-store";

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
 * User confirms submission → actually call `boss greet` on BOSS,
 * then update job state to `submitted` on success.
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const job = await findLocalJob(id);

  if (!job) {
    return NextResponse.json(
      { ok: false, error: { code: "not_found", message: "Job not found" } },
      { status: 404 },
    );
  }

  const securityId = job.sourceJobId;
  if (!securityId) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "missing_security_id",
          message: "This job has no BOSS securityId — cannot send greet.",
        },
      },
      { status: 400 },
    );
  }

  // Call `boss greet <securityId>` via CLI
  try {
    const { stdout } = await exec("boss", ["greet", securityId, "--json"], {
      env: cleanEnv(),
      timeout: 30_000,
    });
    const envelope = JSON.parse(stdout.trim());

    if (!envelope.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: envelope.error || { message: "greet failed" },
        },
        { status: 409 },
      );
    }

    // Success — transition state to submitted
    await updateLocalJob(id, (current) => ({
      ...current,
      currentState: "submitted",
    }));

    return NextResponse.json({
      ok: true,
      result: { jobId: id, submitted: true, greetResponse: envelope.data },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, error: { code: "cli_error", message } },
      { status: 500 },
    );
  }
}
