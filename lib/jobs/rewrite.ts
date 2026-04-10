import { db } from "@/lib/db";
import {
  loadLocalJobs,
  upsertLocalDraft,
  updateLocalJob,
} from "@/lib/jobs/local-store";
import { rankProjectsForJob } from "@/lib/jobs/retrieval";
import { scoreJobFromText } from "@/lib/jobs/scoring";

export async function generateRewriteDraft(jobId: string) {
  if (!process.env.DATABASE_URL) {
    return generateLocalRewriteDraft(jobId);
  }

  const job = await db.jobPosting.findUniqueOrThrow({
    where: { id: jobId }
  });
  const topProjects = await rankProjectsForJob(job);
  const scoring = scoreJobFromText(job.jdRaw);

  await db.jobEvaluation.upsert({
    where: { jobId },
    update: {
      score: scoring.score,
      recommendation: scoring.recommendation,
      reasons: topProjects.slice(0, 3).map((project) => project.title),
      riskPoints: [],
      matchedSkills: [],
      missingSignals: []
    },
    create: {
      jobId,
      score: scoring.score,
      recommendation: scoring.recommendation,
      reasons: topProjects.slice(0, 3).map((project) => project.title),
      riskPoints: [],
      matchedSkills: [],
      missingSignals: []
    }
  });

  return db.resumeDraft.create({
    data: {
      jobId,
      version: 1,
      rewrittenHeadline: `${job.title}方向候选人`,
      rewrittenSummary: `聚焦 ${job.company} 这类岗位需要的 Agent、RAG 与后端工程能力。`,
      rewrittenProjects: topProjects.slice(0, 3).map((project) => ({
        title: project.title,
        summary: project.summary,
        outcomes: project.outcomes
      })),
      selfIntroduction: "我过去的项目重点在 Agent 工作流、RAG 检索与后端系统落地。",
      opener: "您好，我对这个岗位很感兴趣，相关经验集中在 Agent 工作流与检索增强系统。",
      generationNotes: {
        basedOnProjects: topProjects.slice(0, 3).map((project) => project.id)
      }
    }
  });
}

function normalizeDraftId(jobId: string) {
  const normalized = jobId.trim().replace(/\/+$/, "");
  const slug = normalized.split("/").pop() || normalized;
  return `draft-${slug.replace(/[^a-zA-Z0-9_-]+/g, "-")}`.replace(/-+/g, "-");
}

async function generateLocalRewriteDraft(jobId: string) {
  const jobs = await loadLocalJobs();
  const job = jobs.find((entry) => entry.url === jobId);

  if (!job) {
    throw new Error(`Unknown local job: ${jobId}`);
  }

  const scoring = scoreJobFromText(job.jdRaw);
  const topProjects = await rankProjectsForJob(job);
  const draft = {
    id: normalizeDraftId(jobId),
    jobId,
    version: 1,
    rewrittenHeadline: `${job.title}方向候选人`,
    rewrittenSummary: `聚焦 ${job.company} 这类岗位所需的 Agent、RAG 与后端工程能力，当前匹配分 ${scoring.score}。`,
    rewrittenProjects: topProjects.slice(0, 3).map((project) => ({
      title: project.title,
      summary: project.summary,
      outcomes: project.outcomes,
    })),
    selfIntroduction: "我过去的项目重点在 Agent 工作流、RAG 检索与后端系统落地。",
    opener: `您好，我对贵司 ${job.title} 岗位很感兴趣，相关经验集中在 Agent 工作流与检索增强系统。`,
    generationNotes: {
      basedOnProjects: topProjects.slice(0, 3).map((project) => project.id),
      recommendation: scoring.recommendation,
      score: scoring.score,
      reasons: scoring.reasons,
      riskPoints: scoring.riskPoints,
      matchedSkills: scoring.matchedSkills,
      missingSignals: scoring.missingSignals,
    },
  };

  await upsertLocalDraft(draft);
  await updateLocalJob(jobId, (current) => ({
    ...current,
    currentState: "rewrite_ready",
    score: scoring.score,
    recommendation: scoring.recommendation,
    reasons: scoring.reasons,
    riskPoints: scoring.riskPoints,
    matchedSkills: scoring.matchedSkills,
    missingSignals: scoring.missingSignals,
  }));

  return draft;
}
