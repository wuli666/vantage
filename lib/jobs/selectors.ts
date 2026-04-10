import {
  loadLocalDrafts,
  loadLocalJobs,
  loadLocalProjects,
} from "@/lib/jobs/local-store";
import type { DashboardJob, DraftData, CandidateProject } from "@/lib/types";

type DashboardData = {
  jobs: DashboardJob[];
  selectedJob: DashboardJob | null;
  latestDraft: DraftData | null;
  memoryProjects: Array<{ id: string; title: string; summary: string; tags: string[] }>;
};

async function loadJobsFromFile(): Promise<DashboardJob[]> {
  const jobs = await loadLocalJobs();

  return jobs.map((job) => {
    // The local store may contain extra fields added by the agent loop
    // (skillGap, resumeAdvice, companyIntel). They're stored as extra keys
    // so we need to forward them explicitly.
    const raw = job as unknown as Record<string, unknown>;
    return {
      id: job.url,
      title: job.title,
      company: job.company,
      city: job.city,
      compensationText: job.compensationText,
      currentState: job.currentState ?? "discovered",
      jdRaw: job.jdRaw,
      score: job.score,
      recommendation: job.recommendation,
      reasons: job.reasons ?? [],
      riskPoints: job.riskPoints ?? [],
      matchedSkills: job.matchedSkills ?? [],
      missingSignals: job.missingSignals ?? [],
      skillGap: raw.skillGap as DashboardJob["skillGap"],
      resumeAdvice: raw.resumeAdvice as DashboardJob["resumeAdvice"],
      companyIntel: raw.companyIntel as DashboardJob["companyIntel"],
    };
  });
}

export async function getDashboardData(selectedJobId?: string): Promise<DashboardData> {
  const jobs = await loadJobsFromFile();
  const drafts = await loadLocalDrafts();
  const memoryProjects = await loadLocalProjects();
  const selectedJob =
    jobs.find((job) => job.id === selectedJobId) ??
    jobs[0] ??
    null;
  const latestDraft: DraftData | null = (() => {
    if (!selectedJob) return null;
    const raw = drafts.find((d) => d.jobId === selectedJob.id);
    if (!raw) return null;
    return {
      jobId: raw.jobId,
      rewrittenHeadline: raw.rewrittenHeadline,
      rewrittenSummary: raw.rewrittenSummary,
      rewrittenProjects: raw.rewrittenProjects as DraftData["rewrittenProjects"],
      selfIntroduction: raw.selfIntroduction,
      opener: raw.opener,
    };
  })();

  return {
    jobs,
    selectedJob,
    latestDraft,
    memoryProjects: memoryProjects.map((project) => ({
      id: project.id,
      title: project.title,
      summary: project.summary,
      tags: project.tags,
    })),
  };
}

export async function getJobList(options?: { sort?: string; filter?: string }): Promise<DashboardJob[]> {
  let jobs = await loadJobsFromFile();
  if (options?.filter) {
    jobs = jobs.filter((j) => j.currentState === options.filter);
  }
  const sort = options?.sort ?? "score";
  if (sort === "score") {
    jobs.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  } else if (sort === "company") {
    jobs.sort((a, b) => a.company.localeCompare(b.company));
  }
  return jobs;
}

export async function getJobDetail(jobId: string): Promise<{
  job: DashboardJob | null;
  draft: DraftData | null;
}> {
  const jobs = await loadJobsFromFile();
  const drafts = await loadLocalDrafts();
  const job = jobs.find((j) => j.id === jobId) ?? null;
  const rawDraft = job ? drafts.find((d) => d.jobId === job.id) ?? null : null;
  const draft: DraftData | null = rawDraft ? {
    jobId: rawDraft.jobId,
    rewrittenHeadline: rawDraft.rewrittenHeadline,
    rewrittenSummary: rawDraft.rewrittenSummary,
    rewrittenProjects: rawDraft.rewrittenProjects as DraftData["rewrittenProjects"],
    selfIntroduction: rawDraft.selfIntroduction,
    opener: rawDraft.opener,
  } : null;
  return { job, draft };
}
