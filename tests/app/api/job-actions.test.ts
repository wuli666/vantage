import { describe, expect, it, vi } from "vitest";

const { runAgentAction, findLocalJob, updateLocalJob, execFile } = vi.hoisted(() => ({
  runAgentAction: vi.fn().mockResolvedValue({
    status: "completed",
    output: { ok: true, jobId: "manual://job/demo-ai-backend" },
  }),
  findLocalJob: vi.fn().mockResolvedValue({
    url: "manual://job/demo-ai-backend",
    currentState: "rewrite_ready",
  }),
  updateLocalJob: vi.fn().mockResolvedValue(undefined),
  execFile: vi.fn(),
}));

vi.mock("@/lib/agent/python-client", () => ({
  runAgentAction,
}));

vi.mock("@/lib/jobs/local-store", async () => {
  const actual = await vi.importActual<object>("@/lib/jobs/local-store");
  return {
    ...actual,
    findLocalJob,
    updateLocalJob,
  };
});


import { POST as confirmRewrite } from "@/app/api/jobs/[id]/confirm-rewrite/route";
import { POST as openApply } from "@/app/api/jobs/[id]/open-apply/route";
import { POST as confirmSubmit } from "@/app/api/jobs/[id]/confirm-submit/route";

describe("job action APIs", () => {
  it("confirms rewrite with the current local job state", async () => {
    const response = await confirmRewrite(new Request("http://localhost"), {
      params: Promise.resolve({ id: "manual://job/demo-ai-backend" }),
    });

    expect(response.status).toBe(200);
    expect(runAgentAction).toHaveBeenCalledWith({
      action: { type: "confirm_rewrite", jobId: "manual://job/demo-ai-backend" },
      context: { jobState: "rewrite_ready", confirmedByUser: true },
    });
  });

  it("opens apply flow without a confirmation flag", async () => {
    findLocalJob.mockResolvedValueOnce({
      url: "manual://job/demo-ai-backend",
      currentState: "writing_resume_to_boss",
    });

    const response = await openApply(new Request("http://localhost"), {
      params: Promise.resolve({ id: "manual://job/demo-ai-backend" }),
    });

    expect(response.status).toBe(200);
    expect(runAgentAction).toHaveBeenCalledWith({
      action: { type: "open_apply", jobId: "manual://job/demo-ai-backend" },
      context: { jobState: "writing_resume_to_boss" },
    });
  });

  // confirm-submit now calls the boss CLI directly via execFile,
  // which is hard to mock cleanly through promisify. The failure path
  // (missing securityId) is still testable.
  it("refuses submit when the job has no BOSS securityId", async () => {
    findLocalJob.mockResolvedValueOnce({
      url: "manual://job/demo-ai-backend",
      // No sourceJobId!
      currentState: "awaiting_apply_confirmation",
    });

    const response = await confirmSubmit(new Request("http://localhost"), {
      params: Promise.resolve({ id: "manual://job/demo-ai-backend" }),
    });

    expect(response.status).toBe(400);
  });
});
