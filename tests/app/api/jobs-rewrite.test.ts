import { describe, expect, it, vi } from "vitest";

const { runAgentAction } = vi.hoisted(() => ({
  runAgentAction: vi.fn().mockResolvedValue({
    status: "completed",
    output: {
      id: "draft-1",
      rewrittenHeadline: "AI应用后端工程师方向候选人"
    }
  })
}));

vi.mock("@/lib/agent/python-client", () => ({
  runAgentAction
}));

import { POST } from "@/app/api/jobs/[id]/rewrite/route";

describe("jobs rewrite API", () => {
  it("returns a generated draft", async () => {
    const response = await POST(new Request("http://localhost"), {
      params: Promise.resolve({ id: "job-1" })
    });
    const payload = await response.json();

    expect(payload.draft.id).toBe("draft-1");
    expect(runAgentAction).toHaveBeenCalledWith({
      action: { type: "generate_rewrite", jobId: "job-1" },
      context: { jobState: "discovered" }
    });
  });
});
