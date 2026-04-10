import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type LocalStoredJob = {
  sourceJobId: string;
  url: string;
  company: string;
  title: string;
  city?: string;
  compensationText?: string;
  jdRaw: string;
  structuredFields?: Record<string, unknown>;
  currentState?: string;
  score?: number;
  recommendation?: string;
  reasons?: string[];
  riskPoints?: string[];
  matchedSkills?: string[];
  missingSignals?: string[];
};

export type LocalStoredDraft = {
  id: string;
  jobId: string;
  version?: number;
  rewrittenHeadline: string;
  rewrittenSummary: string;
  rewrittenProjects?: unknown;
  selfIntroduction?: string;
  opener?: string;
  generationNotes?: unknown;
  confirmedAt?: string;
};

export type LocalCandidateProject = {
  id: string;
  title: string;
  summary: string;
  context: string;
  stack: string[];
  outcomes: string[];
  metrics: string[];
  tags: string[];
};

export type LocalTimelineStep = {
  action: string;
  status: string;
};

export type LocalTimelineEntry = {
  id: string;
  timestamp: string;
  jobId?: string;
  actionType: string;
  status: string;
  decision: string;
  reason: string;
  nextAction?: string | null;
  steps?: LocalTimelineStep[];
};

const dataDir = path.join(process.cwd(), "data");
const jobsFilePath = path.join(dataDir, "boss-jobs.json");
const draftsFilePath = path.join(dataDir, "boss-drafts.json");
const projectsFilePath = path.join(dataDir, "candidate-projects.json");

function getTimelineFilePath() {
  return process.env.BOSS_AGENT_TIMELINE_PATH || path.join(dataDir, "agent-timeline.json");
}

async function ensureDataDir() {
  await mkdir(dataDir, { recursive: true });
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await readFile(filePath, "utf8")) as T;
  } catch {
    return fallback;
  }
}

async function writeJsonFile(filePath: string, value: unknown) {
  await ensureDataDir();
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function loadLocalJobs() {
  return readJsonFile<LocalStoredJob[]>(jobsFilePath, []);
}

export async function saveLocalJobs(jobs: LocalStoredJob[]) {
  await writeJsonFile(jobsFilePath, jobs);
}

export async function upsertLocalJobs(
  jobs: LocalStoredJob[],
  options?: { preserveExistingState?: boolean },
) {
  const existing = await loadLocalJobs();
  const byUrl = new Map(existing.map((job) => [job.url, job]));
  let inserted = 0;

  for (const job of jobs) {
    const current = byUrl.get(job.url);
    if (current) {
      byUrl.set(job.url, {
        ...job,
        currentState:
          options?.preserveExistingState === false
            ? job.currentState
            : current.currentState ?? job.currentState,
        score: current.score ?? job.score,
        recommendation: current.recommendation ?? job.recommendation,
      });
      continue;
    }

    byUrl.set(job.url, job);
    inserted += 1;
  }

  await saveLocalJobs(Array.from(byUrl.values()));
  return { inserted };
}

export async function updateLocalJob(
  jobId: string,
  updater: (job: LocalStoredJob) => LocalStoredJob,
) {
  const jobs = await loadLocalJobs();
  const next = jobs.map((job) => (job.url === jobId ? updater(job) : job));
  await saveLocalJobs(next);
}

export async function findLocalJob(jobId: string) {
  const jobs = await loadLocalJobs();
  return jobs.find((job) => job.url === jobId) ?? null;
}

export async function loadLocalDrafts() {
  return readJsonFile<LocalStoredDraft[]>(draftsFilePath, []);
}

export async function upsertLocalDraft(draft: LocalStoredDraft) {
  const drafts = await loadLocalDrafts();
  const existingIndex = drafts.findIndex((entry) => entry.jobId === draft.jobId);

  if (existingIndex >= 0) {
    drafts[existingIndex] = draft;
  } else {
    drafts.unshift(draft);
  }

  await writeJsonFile(draftsFilePath, drafts);
  return draft;
}

export async function findLocalDraft(jobId: string) {
  const drafts = await loadLocalDrafts();
  return drafts.find((draft) => draft.jobId === jobId) ?? null;
}

export async function updateLocalDraft(
  jobId: string,
  updater: (draft: LocalStoredDraft) => LocalStoredDraft,
) {
  const drafts = await loadLocalDrafts();
  const target = drafts.find((draft) => draft.jobId === jobId);

  if (!target) {
    throw new Error(`Unknown local draft: ${jobId}`);
  }

  const next = drafts.map((draft) => (draft.jobId === jobId ? updater(draft) : draft));
  await writeJsonFile(draftsFilePath, next);
  return next.find((draft) => draft.jobId === jobId)!;
}

export async function loadLocalProjects() {
  return readJsonFile<LocalCandidateProject[]>(projectsFilePath, []);
}

export async function upsertLocalProject(project: LocalCandidateProject) {
  const projects = await loadLocalProjects();
  const existingIndex = projects.findIndex((entry) => entry.id === project.id);

  if (existingIndex >= 0) {
    projects[existingIndex] = project;
  } else {
    projects.unshift(project);
  }

  await writeJsonFile(projectsFilePath, projects);
  return project;
}

export async function loadLocalTimeline() {
  return readJsonFile<Record<string, LocalTimelineEntry[]>>(getTimelineFilePath(), {});
}
