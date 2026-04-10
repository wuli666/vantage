import { describe, expect, it } from "vitest";

import { POST } from "@/app/api/memory/projects/route";

describe("memory projects API", () => {
  it("stores a local candidate project card", async () => {
    const response = await POST(
      new Request("http://localhost/api/memory/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: "Agent workflow platform",
          summary: "Built an agent workflow harness",
          context: "LLM orchestration",
          stack: ["TypeScript", "LLM"],
          outcomes: ["Reduced manual ops"],
          metrics: ["50% faster triage"],
          tags: ["agent", "workflow"],
        }),
      }),
    );

    const payload = await response.json();

    expect(response.status).toBe(201);
    expect(payload.project.title).toBe("Agent workflow platform");
  });
});
