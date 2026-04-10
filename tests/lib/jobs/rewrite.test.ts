import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const {
  findUniqueOrThrow,
  upsert,
  create,
  findMany
} = vi.hoisted(() => ({
  findUniqueOrThrow: vi.fn(),
  upsert: vi.fn(),
  create: vi.fn(),
  findMany: vi.fn()
}));

vi.mock("@/lib/db", () => ({
  db: {
    jobPosting: { findUniqueOrThrow },
    jobEvaluation: { upsert },
    resumeDraft: { create },
    candidateProject: { findMany }
  }
}));

import { generateRewriteDraft } from "@/lib/jobs/rewrite";

describe("generateRewriteDraft", () => {
  const dataDir = path.join(process.cwd(), "data");
  const filePath = path.join(dataDir, "boss-jobs.json");
  const memoryPath = path.join(dataDir, "candidate-projects.json");
  const originalDatabaseUrl = process.env.DATABASE_URL;

  beforeEach(() => {
    findUniqueOrThrow.mockReset();
    upsert.mockReset();
    create.mockReset();
    findMany.mockReset();
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  afterEach(async () => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    await rm(filePath, { force: true });
    await rm(memoryPath, { force: true });
  });

  it("creates a rewrite draft grounded in retrieved projects", async () => {
    findUniqueOrThrow.mockResolvedValue({
      id: "job-1",
      title: "AI应用后端工程师",
      company: "Demo AI",
      jdRaw: "负责 Agent 工作流和 RAG 系统"
    });
    findMany.mockResolvedValue([
      {
        id: "p-agent",
        title: "Agent workflow platform",
        summary: "Built an agent workflow harness",
        context: "LLM orchestration",
        tags: ["agent", "workflow"],
        stack: ["TypeScript", "LLM"],
        outcomes: ["Reduced manual ops"]
      }
    ]);
    create.mockImplementation(async ({ data }) => data);

    const draft = await generateRewriteDraft("job-1");

    expect(upsert).toHaveBeenCalledOnce();
    expect(draft.rewrittenHeadline).toContain("AI应用后端工程师");
    expect(draft.opener).toContain("岗位");
  });

  it("creates a local rewrite draft when DATABASE_URL is unset", async () => {
    delete process.env.DATABASE_URL;
    await mkdir(dataDir, { recursive: true });
    await writeFile(
      filePath,
      JSON.stringify([
        {
          sourceJobId: "manual-demo-ai-backend",
          url: "manual://job/demo-ai-backend",
          company: "Demo AI",
          title: "AI应用后端工程师",
          city: "上海",
          compensationText: "30-45K",
          jdRaw: "负责 Agent 工作流和 RAG 系统",
          structuredFields: {},
          currentState: "discovered",
        },
      ]),
      "utf8",
    );
    await writeFile(
      memoryPath,
      JSON.stringify([
        {
          id: "proj-1",
          title: "Agent workflow platform",
          summary: "Built an agent workflow harness",
          context: "LLM orchestration",
          stack: ["TypeScript", "LLM"],
          outcomes: ["Reduced manual ops"],
          metrics: ["50% faster triage"],
          tags: ["agent", "workflow"],
        },
      ]),
      "utf8",
    );

    const draft = await generateRewriteDraft("manual://job/demo-ai-backend");

    expect(draft.id).toBe("draft-demo-ai-backend");
    expect(draft.rewrittenHeadline).toContain("AI应用后端工程师");
    expect(draft.selfIntroduction).toContain("Agent");
    expect(draft.rewrittenProjects).toHaveLength(1);
    expect(draft.rewrittenProjects[0]?.title).toBe("Agent workflow platform");
    expect(draft.generationNotes.score).toBe(90);
    expect(draft.generationNotes.basedOnProjects).toContain("proj-1");
    expect(draft.generationNotes.reasons).toContain("Agent / RAG 匹配度高");
    expect(draft.generationNotes.riskPoints).toContain("缺少明确的 BOSS 平台运营信号");
  });
});
