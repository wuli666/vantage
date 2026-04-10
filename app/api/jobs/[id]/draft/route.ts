import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { updateLocalDraft } from "@/lib/jobs/local-store";

const updateDraftSchema = z.object({
  rewrittenHeadline: z.string().min(1),
  rewrittenSummary: z.string().min(1),
  selfIntroduction: z.string().min(1),
  opener: z.string().min(1),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const payload = updateDraftSchema.parse(await request.json());

  const draft = await updateLocalDraft(id, (current) => ({
    ...current,
    rewrittenHeadline: payload.rewrittenHeadline,
    rewrittenSummary: payload.rewrittenSummary,
    selfIntroduction: payload.selfIntroduction,
    opener: payload.opener,
  }));

  return NextResponse.json({ draft }, { status: 200 });
}
