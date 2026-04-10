import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";

export async function GET() {
  const stateFile = path.join(process.cwd(), "data", "boss-login-state.json");
  try {
    const raw = await readFile(stateFile, "utf8");
    return NextResponse.json(JSON.parse(raw));
  } catch {
    return NextResponse.json({
      status: "idle",
      message: "未启动",
      updatedAt: null,
    });
  }
}
