import { NextResponse } from "next/server";
import { runAgentAction } from "@/lib/agent/python-client";
import { ingestBossSearchResults } from "@/lib/boss/scan";

export async function POST() {
  const result = await runAgentAction({
    action: { type: "scan_jobs" },
    context: {}
  });

  if (result.status !== "completed") {
    return NextResponse.json(result, { status: 409 });
  }

  const output = result.output as {
    inserted?: number;
    jobs?: Array<{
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
    }>;
  };

  const ingestion = output.jobs?.length
    ? await ingestBossSearchResults(output.jobs)
    : { inserted: 0 };

  return NextResponse.json({
    ...output,
    inserted: ingestion.inserted
  });
}
