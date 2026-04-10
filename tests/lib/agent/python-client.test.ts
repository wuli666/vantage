import { describe, expect, it, vi } from "vitest";

const { execFile } = vi.hoisted(() => ({
  execFile: vi.fn()
}));

vi.mock("node:child_process", () => ({
  execFile,
  default: { execFile }
}));

import { runAgentAction } from "@/lib/agent/python-client";

describe("runAgentAction", () => {
  it("invokes the Python agent CLI and parses the JSON result", async () => {
    execFile.mockImplementation(
      (
        _command: string,
        _args: string[],
        _options: object,
        callback: (error: Error | null, stdout: string, stderr: string) => void,
      ) => {
        callback(
          null,
          JSON.stringify({
            status: "completed",
            output: { inserted: 1 }
          }),
          "",
        );
      },
    );

    const result = await runAgentAction({
      action: { type: "scan_jobs" },
      context: {}
    });

    expect(execFile).toHaveBeenCalledOnce();
    expect(result).toEqual({
      status: "completed",
      output: { inserted: 1 }
    });
  });
});
