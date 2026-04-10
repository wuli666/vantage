import { NextRequest } from "next/server";
import { runJobActionRoute } from "@/app/api/jobs/[id]/_shared";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return runJobActionRoute({
    jobId: id,
    action: { type: "confirm_rewrite", jobId: id },
    requiresConfirmation: true,
  });
}
