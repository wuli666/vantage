import { execFile } from "node:child_process";
import type { AgentAction, AgentActionContext, AgentActionResult } from "@/lib/agent/actions";

export async function runAgentAction(input: {
  action: AgentAction;
  context: AgentActionContext;
}): Promise<AgentActionResult> {
  return new Promise((resolve, reject) => {
    execFile(
      "python",
      ["-m", "agent_service.cli", JSON.stringify(input)],
      { cwd: process.cwd() },
      (error, stdout, stderr) => {
        if (error) {
          reject(error);
          return;
        }

        if (stderr.trim()) {
          reject(new Error(stderr));
          return;
        }

        try {
          resolve(JSON.parse(stdout) as AgentActionResult);
        } catch (parseError) {
          reject(parseError);
        }
      },
    );
  });
}
