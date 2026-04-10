import { NextResponse } from "next/server";
import { readAgentState } from "@/lib/agent/state-store";

export async function GET() {
  const state = await readAgentState();
  return NextResponse.json(state);
}
