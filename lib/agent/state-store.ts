import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type AgentPhase =
  | "idle"
  | "scanning"
  | "needs_login"
  | "blocked"
  | "analyzing"
  | "done"
  | "error";

export type AgentState = {
  status: "idle" | "running" | "done" | "error";
  phase: AgentPhase;
  progress: { current: number; total: number };
  message?: string;
  error?: string;
  blocked_reason?:
    | "login_required"
    | "security_verification"
    | "account_restricted"
    | string;
  startedAt?: string;
  finishedAt?: string;
};

const dataDir = path.join(process.cwd(), "data");
const stateFile = path.join(dataDir, "agent-state.json");

const DEFAULT_STATE: AgentState = {
  status: "idle",
  phase: "idle",
  progress: { current: 0, total: 0 },
};

export async function readAgentState(): Promise<AgentState> {
  try {
    const raw = await readFile(stateFile, "utf8");
    return JSON.parse(raw) as AgentState;
  } catch {
    return DEFAULT_STATE;
  }
}

export async function writeAgentState(state: AgentState): Promise<void> {
  await mkdir(dataDir, { recursive: true });
  await writeFile(stateFile, JSON.stringify(state, null, 2), "utf8");
}

export async function resetAgentState(): Promise<AgentState> {
  const state: AgentState = {
    ...DEFAULT_STATE,
    status: "running",
    phase: "scanning",
    startedAt: new Date().toISOString(),
  };
  await writeAgentState(state);
  return state;
}
