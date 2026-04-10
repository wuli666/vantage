import { afterEach, describe, expect, it } from "vitest";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  confirmLocalRewrite,
  confirmLocalSubmit,
  openLocalApply,
} from "@/lib/jobs/workflow";
import { loadLocalDrafts, loadLocalJobs } from "@/lib/jobs/local-store";

const dataDir = path.join(process.cwd(), "data");
const jobsPath = path.join(dataDir, "boss-jobs.json");
const draftsPath = path.join(dataDir, "boss-drafts.json");

describe("local workflow", () => {
  afterEach(async () => {
    await rm(jobsPath, { force: true });
    await rm(draftsPath, { force: true });
  });

  it("advances a local job through confirmation and submit states", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(
      jobsPath,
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
          currentState: "rewrite_ready",
        },
      ]),
      "utf8",
    );
    await writeFile(
      draftsPath,
      JSON.stringify([
        {
          id: "draft-demo-ai-backend",
          jobId: "manual://job/demo-ai-backend",
          rewrittenHeadline: "AI应用后端工程师方向候选人",
          rewrittenSummary: "聚焦 Agent 与 RAG 方向能力。",
        },
      ]),
      "utf8",
    );

    await confirmLocalRewrite("manual://job/demo-ai-backend");
    await openLocalApply("manual://job/demo-ai-backend");
    await confirmLocalSubmit("manual://job/demo-ai-backend");

    const jobs = await loadLocalJobs();
    const drafts = await loadLocalDrafts();

    expect(jobs[0]?.currentState).toBe("submitted");
    expect(drafts[0]?.confirmedAt).toBeTruthy();
  });
});
