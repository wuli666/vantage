import { NextResponse } from "next/server";
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export async function POST() {
  // Reset state file to "starting" so polling picks up immediately
  const dataDir = path.join(process.cwd(), "data");
  await mkdir(dataDir, { recursive: true });
  await writeFile(
    path.join(dataDir, "boss-login-state.json"),
    JSON.stringify(
      {
        status: "starting",
        message: "正在启动浏览器...",
        updatedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
    "utf8",
  );

  // Fire-and-forget: spawn the login script with headed Chrome
  const child = spawn(
    "npx",
    ["tsx", "scripts/boss_login.ts"],
    {
      cwd: process.cwd(),
      detached: true,
      stdio: "ignore",
      env: { ...process.env },
    },
  );
  child.unref();

  return NextResponse.json({ status: "starting" });
}
