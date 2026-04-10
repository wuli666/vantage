import { NextRequest, NextResponse } from "next/server";
import { runAgentAction } from "@/lib/agent/python-client";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const result = await runAgentAction({
    action: { type: "generate_rewrite", jobId: id },
    context: { jobState: "discovered" }
  });

  if (result.status !== "completed") {
    return NextResponse.json(result, { status: 409 });
  }

  return NextResponse.json({ draft: result.output }, { status: 201 });
}
