import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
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
 * POST /api/jobs/[id]/intel
 *
 * Trigger company intel collection for this job's company.
 * Calls the Python company_intel module via a tiny CLI wrapper,
 * waits for the result, and persists it onto the job record.
 */
export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);

  const job = await findLocalJob(decodedId);
  if (!job || !job.company) {
    return NextResponse.json(
      { ok: false, error: { code: "not_found", message: "Job or company not found" } },
      { status: 404 },
    );
  }

  const scriptPath = path.join(process.cwd(), "scripts", "collect_intel.py");

  try {
    const { stdout } = await exec(
      "python3",
      [scriptPath, "--company", job.company],
      {
        env: cleanEnv(),
        timeout: 15 * 60 * 1000, // 15 minutes (two platforms @ 5-7 min each)
        maxBuffer: 20 * 1024 * 1024,
      },
    );

    const intel = JSON.parse(stdout.trim());

    // Persist onto the job record
    await updateLocalJob(decodedId, (current) => ({
      ...current,
      companyIntel: intel,
    }));

    return NextResponse.json({ ok: true, intel });
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string; message?: string };
    const msg = (e.stderr || e.message || "unknown").slice(-400);
    return NextResponse.json(
      { ok: false, error: { code: "script_error", message: msg } },
      { status: 500 },
    );
  }
}
