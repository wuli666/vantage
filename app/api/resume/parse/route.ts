import { NextRequest, NextResponse } from "next/server";
import { writeFile, unlink, mkdir } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { extractResumeStructure } from "@/lib/model/extract-resume";

const exec = promisify(execFile);

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  if (file.type !== "application/pdf") {
    return NextResponse.json({ error: "Only PDF files are supported" }, { status: 400 });
  }

  const tmpDir = path.join(process.cwd(), ".tmp");
  await mkdir(tmpDir, { recursive: true });
  const tmpPath = path.join(tmpDir, `resume-${Date.now()}.pdf`);

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(tmpPath, buffer);

    // Step 1: MinerU extracts raw text from PDF
    const scriptPath = path.join(process.cwd(), "scripts", "parse-resume.py");
    const { stdout } = await exec("python3", [scriptPath, tmpPath], {
      timeout: 180_000,
      maxBuffer: 50 * 1024 * 1024, // 50MB
    });

    const mineru = JSON.parse(stdout.trim());
    if (mineru.error) {
      return NextResponse.json({ error: mineru.error }, { status: 500 });
    }

    // Step 2: Qwen structures the raw text into { basicInfo, projects }
    const structured = await extractResumeStructure(mineru.text);

    return NextResponse.json({
      rawText: mineru.text,
      basicInfo: structured.basicInfo,
      projects: structured.projects,
      chars: mineru.chars,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Parse failed";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    await unlink(tmpPath).catch(() => {});
  }
}
