import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { upsertLocalProject } from "@/lib/jobs/local-store";

const memoryProjectSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  context: z.string().min(1),
  stack: z.array(z.string()).default([]),
  outcomes: z.array(z.string()).default([]),
  metrics: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
});

function slugify(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function POST(request: NextRequest) {
  const payload = memoryProjectSchema.parse(await request.json());
  const project = await upsertLocalProject({
    id: slugify(payload.title) || `proj-${Date.now()}`,
    title: payload.title,
    summary: payload.summary,
    context: payload.context,
    stack: payload.stack,
    outcomes: payload.outcomes,
    metrics: payload.metrics,
    tags: payload.tags,
  });

  return NextResponse.json({ project }, { status: 201 });
}
