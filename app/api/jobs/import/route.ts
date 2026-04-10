import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { runAgentAction } from "@/lib/agent/python-client";
import { ingestScannedJobs, type ScannedJob } from "@/lib/boss/scan";

const manualImportSchema = z.object({
  title: z.string().min(1),
  company: z.string().min(1),
  city: z.string().optional(),
  compensationText: z.string().optional(),
  jdRaw: z.string().min(1),
  url: z.string().optional(),
});

function slugify(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function extractUrlSlug(url: string) {
  const normalized = url.trim().replace(/\/+$/, "");
  const segments = normalized.split("/");
  return segments[segments.length - 1] || normalized;
}

function buildManualJob(input: z.infer<typeof manualImportSchema>): ScannedJob {
  const providedUrl = input.url?.trim();
  const slugBase =
    (providedUrl ? slugify(extractUrlSlug(providedUrl)) : "") ||
    slugify(`${input.company}-${input.title}`) ||
    `job-${Date.now()}`;
  const url = providedUrl || `manual://job/${slugBase}`;

  return {
    sourceJobId: `manual-${slugBase}`,
    url,
    company: input.company.trim(),
    title: input.title.trim(),
    city: input.city?.trim() || undefined,
    compensationText: input.compensationText?.trim() || undefined,
    jdRaw: input.jdRaw.trim(),
    structuredFields: {
      source: "manual-import",
    },
    currentState: "discovered",
  };
}

export async function POST(request: NextRequest) {
  const payload = manualImportSchema.parse(await request.json());
  const job = buildManualJob(payload);

  await ingestScannedJobs([job]);

  const draftResult = await runAgentAction({
    action: { type: "generate_rewrite", jobId: job.url },
    context: { jobState: "discovered" },
  });

  if (draftResult.status !== "completed") {
    return NextResponse.json({ job, agent: draftResult }, { status: 409 });
  }

  return NextResponse.json(
    {
      job,
      draft: draftResult.output,
    },
    { status: 201 },
  );
}
