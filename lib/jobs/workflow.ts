import { assertTransition } from "@/lib/jobs/state-machine";
import {
  findLocalDraft,
  findLocalJob,
  upsertLocalDraft,
  updateLocalJob,
} from "@/lib/jobs/local-store";

async function requireLocalJob(jobId: string) {
  const job = await findLocalJob(jobId);
  if (!job) {
    throw new Error(`Unknown local job: ${jobId}`);
  }
  return job;
}

export async function confirmLocalRewrite(jobId: string) {
  const job = await requireLocalJob(jobId);
  const currentState = job.currentState ?? "discovered";

  if (currentState === "awaiting_resume_confirmation") {
    await updateLocalJob(jobId, (current) => ({
      ...current,
      currentState: "writing_resume_to_boss",
    }));
  } else {
    assertTransition(currentState, "writing_resume_to_boss");
    await updateLocalJob(jobId, (current) => ({
      ...current,
      currentState: "writing_resume_to_boss",
    }));
  }

  const draft = await findLocalDraft(jobId);
  if (draft) {
    await upsertLocalDraft({
      ...draft,
      confirmedAt: new Date().toISOString(),
    });
  }

  return { ok: true, jobId, currentState: "writing_resume_to_boss" };
}

export async function openLocalApply(jobId: string) {
  const job = await requireLocalJob(jobId);
  assertTransition(job.currentState ?? "discovered", "awaiting_apply_confirmation");

  await updateLocalJob(jobId, (current) => ({
    ...current,
    currentState: "awaiting_apply_confirmation",
  }));

  return {
    ok: true,
    jobId,
    stopBeforeSubmit: true,
    currentState: "awaiting_apply_confirmation",
  };
}

export async function confirmLocalSubmit(jobId: string) {
  const job = await requireLocalJob(jobId);
  assertTransition(job.currentState ?? "discovered", "submitted");

  await updateLocalJob(jobId, (current) => ({
    ...current,
    currentState: "submitted",
  }));

  return { ok: true, jobId, submitted: true, currentState: "submitted" };
}
