import { NextResponse } from "next/server";
import { spawn } from "node:child_process";
import path from "node:path";
import { readAgentState, resetAgentState } from "@/lib/agent/state-store";

export async function POST() {
  const current = await readAgentState();
  // Block only if a fresh scan/analysis is actively in progress.
  // needs_login is a waiting state — allowing restart is the whole point
  // of the login flow resuming the loop.
  const isActivelyWorking =
    current.status === "running" &&
    current.phase !== "needs_login" &&
    current.phase !== "blocked" &&
    current.phase !== "idle";
  if (isActivelyWorking) {
    return NextResponse.json(current, { status: 409 });
  }

  const state = await resetAgentState();

  // Fire-and-forget: spawn detached Python process, don't wait
  const scriptPath = path.join(process.cwd(), "scripts", "agent_loop.py");
  const child = spawn("python3", [scriptPath], {
    cwd: process.cwd(),
    detached: true,
    stdio: "ignore",
    env: { ...process.env },
  });
  child.unref();

  return NextResponse.json(state);
}
