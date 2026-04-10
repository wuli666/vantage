import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const dataDir = path.join(process.cwd(), "data");
  await mkdir(dataDir, { recursive: true });
  await writeFile(
    path.join(dataDir, "profile.json"),
    JSON.stringify(body, null, 2),
    "utf8",
  );
  return NextResponse.json({ ok: true });
}
