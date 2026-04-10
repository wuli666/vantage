import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const SIGNALS_FILE = path.join(process.cwd(), "data", "user-signals.json");

type Signal = {
  jobId: string;
  signal: "up" | "down";
  reason?: string;
  timestamp: string;
};

async function readSignals(): Promise<Signal[]> {
  try {
    const raw = await readFile(SIGNALS_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function appendSignal(entry: Signal): Promise<void> {
  await mkdir(path.dirname(SIGNALS_FILE), { recursive: true });
  const signals = await readSignals();
  // Replace existing signal for same job (user changed their mind)
  const filtered = signals.filter((s) => s.jobId !== entry.jobId);
  filtered.push(entry);
  await writeFile(SIGNALS_FILE, JSON.stringify(filtered, null, 2), "utf8");
}

/**
 * POST /api/jobs/[id]/feedback
 * Body: { signal: "up" | "down", reason?: string }
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const signal = body.signal;

  if (signal !== "up" && signal !== "down") {
    return NextResponse.json(
      { error: "signal must be 'up' or 'down'" },
      { status: 400 },
    );
  }

  await appendSignal({
    jobId: decodeURIComponent(id),
    signal,
    reason: typeof body.reason === "string" ? body.reason : undefined,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true });
}

/**
 * GET /api/jobs/[id]/feedback
 * Returns the user's signal for this job (if any).
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const jobId = decodeURIComponent(id);
  const signals = await readSignals();
  const signal = signals.find((s) => s.jobId === jobId) ?? null;
  return NextResponse.json({ signal });
}
