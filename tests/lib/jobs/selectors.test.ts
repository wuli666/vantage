import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getDashboardData } from "@/lib/jobs/selectors";

const dataDir = path.join(process.cwd(), "data");
const filePath = path.join(dataDir, "boss-jobs.json");
const draftPath = path.join(dataDir, "boss-drafts.json");
const memoryPath = path.join(dataDir, "candidate-projects.json");
describe("getDashboardData", () => {
  afterEach(async () => {
    await rm(filePath, { force: true });
    await rm(draftPath, { force: true });
    await rm(memoryPath, { force: true });
  });

  it("loads jobs and latest draft from the local store when DATABASE_URL is unset", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(
      filePath,
      JSON.stringify([
        {
          sourceJobId: "sec-1",
          url: "boss://job/sec-1",
          company: "Demo AI",
          title: "AI应用后端工程师",
          city: "上海",
          compensationText: "30-45K",
          jdRaw: "Agent / RAG / 后端",
          structuredFields: {},
          currentState: "rewrite_ready",
          score: 90,
          recommendation: "apply",
          reasons: ["Agent workflow", "RAG experience"],
          riskPoints: ["缺少 ToB 业务背景"],
          matchedSkills: ["Agent", "RAG", "后端"],
          missingSignals: ["BOSS 平台运营"]
        }
      ]),
      "utf8",
    );
    await writeFile(
      draftPath,
      JSON.stringify([
        {
          id: "draft-sec-1",
          jobId: "boss://job/sec-1",
          rewrittenHeadline: "AI应用后端工程师方向候选人",
          rewrittenSummary: "聚焦 Agent 与 RAG 方向能力。",
          rewrittenProjects: [
            {
              title: "Agent workflow platform",
              summary: "Built an agent workflow harness",
              outcomes: ["Reduced manual ops"],
            },
          ],
          selfIntroduction: "我过去的项目重点在 Agent 工作流、RAG 检索与后端系统落地。",
          opener: "您好，我对这个岗位很感兴趣。",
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

    const data = await getDashboardData();

    expect(data.jobs).toHaveLength(1);
    expect(data.selectedJob?.title).toBe("AI应用后端工程师");
    expect(data.selectedJob?.currentState).toBe("rewrite_ready");
    expect(data.selectedJob?.score).toBe(90);
    expect(data.selectedJob?.reasons).toContain("Agent workflow");
    expect(data.selectedJob?.riskPoints).toContain("缺少 ToB 业务背景");
    expect(data.latestDraft?.rewrittenHeadline).toBe("AI应用后端工程师方向候选人");
    expect(data.latestDraft?.jobId).toBe("boss://job/sec-1");
    expect(data.latestDraft?.rewrittenProjects?.[0]?.title).toBe("Agent workflow platform");
    expect(data.latestDraft?.selfIntroduction).toContain("Agent 工作流");
    expect(data.memoryProjects).toHaveLength(1);
    expect(data.memoryProjects[0]?.title).toBe("Agent workflow platform");
  });

  it("selects the requested job from query state", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(
      filePath,
      JSON.stringify([
        {
          sourceJobId: "sec-1",
          url: "boss://job/sec-1",
          company: "Demo AI",
          title: "AI应用后端工程师",
          city: "上海",
          compensationText: "30-45K",
          jdRaw: "Agent / RAG / 后端",
          structuredFields: {},
          currentState: "rewrite_ready",
        },
        {
          sourceJobId: "sec-2",
          url: "boss://job/sec-2",
          company: "Infra AI",
          title: "平台工程师",
          city: "杭州",
          compensationText: "35-50K",
          jdRaw: "平台 / 基础设施 / workflow",
          structuredFields: {},
          currentState: "awaiting_apply_confirmation",
        },
      ]),
      "utf8",
    );
    await writeFile(
      draftPath,
      JSON.stringify([
        {
          id: "draft-sec-2",
          jobId: "boss://job/sec-2",
          rewrittenHeadline: "平台工程师方向候选人",
          rewrittenSummary: "聚焦平台基础设施与工作流能力。",
        },
      ]),
      "utf8",
    );

    const data = await getDashboardData("boss://job/sec-2");

    expect(data.selectedJob?.id).toBe("boss://job/sec-2");
    expect(data.selectedJob?.title).toBe("平台工程师");
    expect(data.latestDraft?.rewrittenHeadline).toBe("平台工程师方向候选人");
  });
});
