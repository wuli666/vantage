import { readFile } from "node:fs/promises";
import path from "node:path";

export type StructuredObservation = {
  quality?: string;
  key_findings?: string[];
  red_flags?: string[];
  top_picks?: string[];
};

export type MarketInsights = {
  // Either the new structured shape or the legacy concatenated string
  market_observation?: StructuredObservation | string;
  salary_range?: { min_k?: number; max_k?: number; median_k?: number };
  top_demanded_skills?: string[];
  analyzed_at?: string;
  job_count?: number;
};

export type CandidatePersona = {
  summary?: string;
  seniority?: string;
  core_competencies?: string[];
  tech_stack?: Array<{ name: string; level: string; evidence?: string }>;
  strengths?: string[];
  gaps?: string[];
  salary_baseline?: { min_k?: number; max_k?: number; reason?: string };
  career_direction?: string[] | string;
  green_flags_for_user?: string[];
  red_flags_for_user?: string[];
};

const dataDir = path.join(process.cwd(), "data");

export async function loadMarketInsights(): Promise<MarketInsights | null> {
  try {
    const raw = await readFile(path.join(dataDir, "market-insights.json"), "utf8");
    return JSON.parse(raw) as MarketInsights;
  } catch {
    return null;
  }
}

export async function loadCandidatePersona(): Promise<CandidatePersona | null> {
  try {
    const raw = await readFile(path.join(dataDir, "candidate-persona.json"), "utf8");
    return JSON.parse(raw) as CandidatePersona;
  } catch {
    return null;
  }
}
