import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const { findMany } = vi.hoisted(() => ({
  findMany: vi.fn()
}));

vi.mock("@/lib/db", () => ({
  db: {
    candidateProject: {
      findMany
    }
  }
}));

import { rankProjectsForJob } from "@/lib/jobs/retrieval";

const dataDir = path.join(process.cwd(), "data");
const memoryPath = path.join(dataDir, "candidate-projects.json");
const originalDatabaseUrl = process.env.DATABASE_URL;

describe("rankProjectsForJob", () => {
  beforeEach(() => {
    findMany.mockReset();
    process.env.DATABASE_URL = originalDatabaseUrl;
  });

  afterEach(async () => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    await rm(memoryPath, { force: true });
  });

  it("returns the most relevant projects first for an agent workflow JD", async () => {
    findMany.mockResolvedValue([
      {
        id: "p1",
        title: "Payment rewrite",
        summary: "High volume payment backend",
        context: "Payments",
        tags: ["payments"],
        stack: ["Java"],
        outcomes: []
      },
      {
        id: "p2",
        title: "Agent workflow platform",
        summary: "Built an agent workflow harness",
        context: "LLM orchestration",
        tags: ["agent", "workflow"],
        stack: ["TypeScript", "LLM"],
        outcomes: []
      }
    ]);

    const ranked = await rankProjectsForJob({
      title: "AI应用后端工程师",
      jdRaw: "负责 Agent 工作流和 RAG 系统"
    });

    expect(ranked[0]?.title).toContain("Agent");
  });

  it("falls back to local candidate memory when DATABASE_URL is unset", async () => {
    delete process.env.DATABASE_URL;
    await mkdir(dataDir, { recursive: true });
    await writeFile(
      memoryPath,
      JSON.stringify([
        {
          id: "p1",
          title: "Payment rewrite",
          summary: "High volume payment backend",
          context: "Payments",
          tags: ["payments"],
          stack: ["Java"],
          outcomes: [],
          metrics: [],
        },
        {
          id: "p2",
          title: "Agent workflow platform",
          summary: "Built an agent workflow harness",
          context: "LLM orchestration",
          tags: ["agent", "workflow"],
          stack: ["TypeScript", "LLM"],
          outcomes: ["Reduced manual ops"],
          metrics: ["50% faster triage"],
        },
      ]),
      "utf8",
    );

    const ranked = await rankProjectsForJob({
      title: "AI应用后端工程师",
      jdRaw: "负责 Agent 工作流和 RAG 系统",
    });

    expect(ranked[0]?.title).toContain("Agent");
  });
});
