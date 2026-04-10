import { describe, expect, it, vi } from "vitest";

const { ingestScannedJobs, runAgentAction } = vi.hoisted(() => ({
  ingestScannedJobs: vi.fn().mockResolvedValue({ inserted: 1 }),
  runAgentAction: vi.fn().mockResolvedValue({
    status: "completed",
    output: {
      id: "draft-manual-1",
      rewrittenHeadline: "AI应用后端工程师方向候选人",
    },
  }),
}));

vi.mock("@/lib/boss/scan", () => ({
  ingestScannedJobs,
}));

vi.mock("@/lib/agent/python-client", () => ({
  runAgentAction,
}));

import { POST } from "@/app/api/jobs/import/route";

describe("jobs import API", () => {
  it("imports a manual JD and generates a rewrite draft", async () => {
    const response = await POST(
      new Request("http://localhost/api/jobs/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "AI应用后端工程师",
          company: "Demo AI",
          city: "上海",
          compensationText: "30-45K",
          jdRaw: "负责 Agent 工作流和 RAG 系统",
          url: "manual://job/demo-ai-backend",
        }),
      }),
    );
    const payload = await response.json();

    expect(response.status).toBe(201);
    expect(payload.job.url).toBe("manual://job/demo-ai-backend");
    expect(payload.draft.id).toBe("draft-manual-1");
    expect(ingestScannedJobs).toHaveBeenCalledWith([
      expect.objectContaining({
        sourceJobId: "manual-demo-ai-backend",
        url: "manual://job/demo-ai-backend",
        title: "AI应用后端工程师",
        company: "Demo AI",
      }),
    ]);
    expect(runAgentAction).toHaveBeenCalledWith({
      action: { type: "generate_rewrite", jobId: "manual://job/demo-ai-backend" },
      context: { jobState: "discovered" },
    });
  });
});
