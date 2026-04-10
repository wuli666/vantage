import { demoScanJobs } from "@/lib/boss/scan";
import { generateRewriteDraft } from "@/lib/jobs/rewrite";
import {
  confirmLocalRewrite,
  confirmLocalSubmit,
  openLocalApply,
} from "@/lib/jobs/workflow";

type Action =
  | { type: "scan_jobs" }
  | { type: "generate_rewrite"; jobId: string }
  | { type: "confirm_rewrite"; jobId: string }
  | { type: "open_apply"; jobId: string }
  | { type: "confirm_submit"; jobId: string };

function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL);
}

function fallbackResult(action: Action) {
  switch (action.type) {
    case "scan_jobs":
      return {
        inserted: 1,
        jobs: [
          {
            id: "boss-demo-1",
            company: "Demo AI",
            title: "AI应用后端工程师",
            city: "上海"
          }
        ]
      };
    case "generate_rewrite":
      return {
        id: `draft-${action.jobId}`,
        jobId: action.jobId,
        rewrittenHeadline: "AI应用后端工程师方向候选人",
        rewrittenSummary: "聚焦 Agent、RAG 与后端工程能力。",
        selfIntroduction:
          "我过去的项目重点在 Agent 工作流、RAG 检索与后端系统落地。",
        opener:
          "您好，我对这个岗位很感兴趣，相关经验集中在 Agent 工作流与检索增强系统。"
      };
    case "confirm_rewrite":
      return { ok: true, jobId: action.jobId };
    case "open_apply":
      return { ok: true, jobId: action.jobId, stopBeforeSubmit: true };
    case "confirm_submit":
      return { ok: true, jobId: action.jobId, submitted: true };
    default: {
      const exhaustiveCheck: never = action;
      return exhaustiveCheck;
    }
  }
}

async function runAction(action: Action) {
  switch (action.type) {
    case "scan_jobs":
      return hasDatabaseUrl() ? demoScanJobs() : fallbackResult(action);
    case "generate_rewrite":
      return generateRewriteDraft(action.jobId);
    case "confirm_rewrite":
      return hasDatabaseUrl() ? fallbackResult(action) : confirmLocalRewrite(action.jobId);
    case "open_apply":
      return hasDatabaseUrl() ? fallbackResult(action) : openLocalApply(action.jobId);
    case "confirm_submit":
      return hasDatabaseUrl() ? fallbackResult(action) : confirmLocalSubmit(action.jobId);
    default: {
      const exhaustiveCheck: never = action;
      return exhaustiveCheck;
    }
  }
}

async function main() {
  const payload = process.argv[2];
  if (!payload) {
    throw new Error("Missing action payload");
  }

  const action = JSON.parse(payload) as Action;
  const result = await runAction(action);
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
