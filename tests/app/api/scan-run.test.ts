import { describe, expect, it, vi } from "vitest";

const { runAgentAction, ingestBossSearchResults } = vi.hoisted(() => ({
  runAgentAction: vi.fn().mockResolvedValue({
    status: "completed",
    output: {
      inserted: 1,
      jobs: [
        {
          id: "sec-1",
          title: "AI应用后端工程师",
          company: "Demo AI",
          city: "上海",
          salary: "30-45K"
        }
      ]
    }
  }),
  ingestBossSearchResults: vi.fn().mockResolvedValue({ inserted: 1 })
}));

vi.mock("@/lib/agent/python-client", () => ({
  runAgentAction
}));

vi.mock("@/lib/boss/scan", () => ({
  ingestBossSearchResults
}));

import { POST } from "@/app/api/scan/run/route";

describe("scan run API", () => {
  it("creates task output with discovered jobs", async () => {
    const response = await POST();
    const payload = await response.json();

    expect(payload.inserted).toBeGreaterThanOrEqual(1);
    expect(ingestBossSearchResults).toHaveBeenCalledWith([
      {
        id: "sec-1",
        title: "AI应用后端工程师",
        company: "Demo AI",
        city: "上海",
        salary: "30-45K"
      }
    ]);
    expect(runAgentAction).toHaveBeenCalledWith({
      action: { type: "scan_jobs" },
      context: {}
    });
  });
});
