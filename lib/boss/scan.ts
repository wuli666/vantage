import { db } from "@/lib/db";
import { upsertLocalJobs } from "@/lib/jobs/local-store";

export type ScannedJob = {
  sourceJobId: string;
  url: string;
  company: string;
  title: string;
  city?: string;
  compensationText?: string;
  jdRaw: string;
  structuredFields?: Record<string, unknown>;
  currentState?: string;
};

export type BossSearchJob = {
  id: string;
  title: string;
  company: string;
  city?: string;
  salary?: string;
  labels?: string[];
  skills?: string[];
  experience?: string;
  degree?: string;
  area?: string;
  industry?: string;
  scale?: string;
  stage?: string;
  address?: string;
  hrName?: string;
  hrTitle?: string;
  jd?: string;
};

export async function ingestScannedJobs(jobs: ScannedJob[]) {
  if (!process.env.DATABASE_URL) {
    return ingestScannedJobsToFile(jobs);
  }

  let inserted = 0;

  for (const job of jobs) {
    const existing = await db.jobPosting.findUnique({
      where: { url: job.url }
    });

    if (existing) {
      continue;
    }

    await db.jobPosting.create({
      data: {
        source: "boss",
        sourceJobId: job.sourceJobId,
        url: job.url,
        company: job.company,
        title: job.title,
        city: job.city,
        compensationText: job.compensationText,
        jdRaw: job.jdRaw,
        structuredFields: job.structuredFields ?? {},
        currentState: "discovered"
      }
    });

    inserted += 1;
  }

  return { inserted };
}

async function ingestScannedJobsToFile(jobs: ScannedJob[]) {
  return upsertLocalJobs(
    jobs.map((job) => ({
      ...job,
      currentState: job.currentState ?? "discovered",
    })),
  );
}

export function mapBossSearchJob(job: BossSearchJob): ScannedJob {
  const jdRaw = [
    job.title,
    job.company,
    job.city,
    job.salary,
    job.experience,
    job.degree,
    job.labels?.join(" / "),
    job.skills?.join(" / "),
    job.jd,
  ]
    .filter(Boolean)
    .join(" | ");

  return {
    sourceJobId: job.id,
    url: `boss://job/${job.id}`,
    company: job.company,
    title: job.title,
    city: job.city,
    compensationText: job.salary,
    jdRaw,
    structuredFields: {
      source: "boss-search",
      jd: job.jd ?? null,
      labels: job.labels ?? [],
      skills: job.skills ?? [],
      experience: job.experience ?? null,
      degree: job.degree ?? null,
      area: job.area ?? null,
      industry: job.industry ?? null,
      scale: job.scale ?? null,
      stage: job.stage ?? null,
      address: job.address ?? null,
      hrName: job.hrName ?? null,
      hrTitle: job.hrTitle ?? null,
    },
    currentState: "discovered",
  };
}

export async function ingestBossSearchResults(jobs: BossSearchJob[]) {
  return ingestScannedJobs(jobs.map(mapBossSearchJob));
}

export async function demoScanJobs() {
  return ingestScannedJobs([
    {
      sourceJobId: "boss-demo-1",
      url: "https://www.zhipin.com/job_detail/demo-1.html",
      company: "Demo AI",
      title: "AI应用后端工程师",
      city: "上海",
      compensationText: "30-45K",
      jdRaw: "负责 AI Agent 平台、RAG、工作流编排与后端服务建设。",
      currentState: "discovered",
    }
  ]);
}
