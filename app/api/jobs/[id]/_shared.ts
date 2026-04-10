import { NextResponse } from "next/server";
import type { AgentAction } from "@/lib/agent/actions";
import { runAgentAction } from "@/lib/agent/python-client";
import { findLocalJob } from "@/lib/jobs/local-store";

async function resolveJobState(jobId: string) {
  if (!process.env.DATABASE_URL) {
    const job = await findLocalJob(jobId);
    return job?.currentState ?? undefined;
  }

  return undefined;
}

export async function runJobActionRoute(options: {
  jobId: string;
  action: AgentAction;
  requiresConfirmation?: boolean;
}) {
  const jobState = await resolveJobState(options.jobId);
  const result = await runAgentAction({
    action: options.action,
    context: {
      jobState,
      confirmedByUser: options.requiresConfirmation ? true : undefined,
    },
  });

  if (result.status !== "completed") {
    return NextResponse.json(result, { status: 409 });
  }

  return NextResponse.json({ result: result.output }, { status: 200 });
}
