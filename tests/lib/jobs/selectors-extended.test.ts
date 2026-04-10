import { afterEach, describe, expect, it } from "vitest";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { getJobList, getJobDetail } from "@/lib/jobs/selectors";

const dataDir = path.join(process.cwd(), "data");
const jobsPath = path.join(dataDir, "boss-jobs.json");
const draftsPath = path.join(dataDir, "boss-drafts.json");

const testJobs = [
  { sourceJobId: "s1", url: "j1", company: "A Co", title: "Engineer", jdRaw: "test", currentState: "scored", score: 90 },
  { sourceJobId: "s2", url: "j2", company: "B Co", title: "Manager", jdRaw: "test", currentState: "discovered", score: 70 },
  { sourceJobId: "s3", url: "j3", company: "C Co", title: "Lead", jdRaw: "test", currentState: "scored", score: 85 },
];

describe("getJobList", () => {
  afterEach(async () => {
    await rm(jobsPath, { force: true });
    await rm(draftsPath, { force: true });
  });

  it("returns all jobs sorted by score descending by default", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(jobsPath, JSON.stringify(testJobs));
    const jobs = await getJobList();
    expect(jobs[0].score).toBe(90);
    expect(jobs[2].score).toBe(70);
  });

  it("filters by state", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(jobsPath, JSON.stringify(testJobs));
    const jobs = await getJobList({ filter: "scored" });
    expect(jobs).toHaveLength(2);
    expect(jobs.every((j) => j.currentState === "scored")).toBe(true);
  });
});

describe("getJobDetail", () => {
  afterEach(async () => {
    await rm(jobsPath, { force: true });
    await rm(draftsPath, { force: true });
  });

  it("returns job + draft for a given ID", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(jobsPath, JSON.stringify(testJobs));
    await writeFile(draftsPath, JSON.stringify([
      { id: "d1", jobId: "j1", rewrittenHeadline: "Headline", rewrittenSummary: "Summary" },
    ]));
    const detail = await getJobDetail("j1");
    expect(detail.job?.title).toBe("Engineer");
    expect(detail.draft?.rewrittenHeadline).toBe("Headline");
    expect(detail.draft?.jobId).toBe("j1");
  });

  it("returns null job for unknown ID", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(jobsPath, JSON.stringify(testJobs));
    const detail = await getJobDetail("nonexistent");
    expect(detail.job).toBeNull();
  });
});
