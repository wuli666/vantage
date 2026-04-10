export type SkillLearningItem = {
  skill: string;
  why: string;
  time_estimate: string;
  resources?: string[];
};

export type SkillGapAdvice = {
  verdict: "ready" | "need_light_prep" | "need_serious_prep" | "not_worth";
  verdict_reason: string;
  must_learn: SkillLearningItem[];
  nice_to_learn: SkillLearningItem[];
  skip: Array<{ skill: string; why: string }>;
  strong_points_to_emphasize: string[];
};

export type ResumeAdvice = {
  headline_advice: {
    current: string;
    suggested: string;
    why: string;
  };
  summary_keywords: {
    must_add: string[];
    can_remove: string[];
  };
  project_ordering: Array<{
    id: string;
    title: string;
    suggested_position: "前置" | "保留" | "弱化";
    why: string;
  }>;
  project_rewrites: Array<{
    id: string;
    tailored_title: string;
    tailored_summary: string;
    emphasized_outcomes: string[];
    why: string;
  }>;
  opener_draft: string;
};

export type CompanyIntel = {
  company: string;
  sources?: Array<{ platform: string; count: number; url?: string; error?: string }>;
  confidence?: "low" | "medium" | "high";
  confidence_reason?: string;
  reputation_summary?: string;
  interview_experience?: string;
  work_intensity?: string;
  management_style?: string;
  red_flags?: string[];
  green_flags?: string[];
  insider_tips?: string[];
  evidence?: Array<{
    idx?: number;
    title?: string;
    text?: string;
    source?: string;
    url?: string;
    upvote?: number;
  }>;
  fetched_at?: string;
};

export type DashboardJob = {
  id: string;
  title: string;
  company: string;
  city?: string;
  compensationText?: string;
  currentState: string;
  jdRaw: string;
  score?: number;
  recommendation?: string;
  reasons?: string[];
  riskPoints?: string[];
  matchedSkills?: string[];
  missingSignals?: string[];
  skillGap?: SkillGapAdvice;
  resumeAdvice?: ResumeAdvice;
  companyIntel?: CompanyIntel;
};

export type DraftData = {
  jobId: string;
  rewrittenHeadline?: string;
  rewrittenSummary?: string;
  rewrittenProjects?: Array<{
    title: string;
    summary: string;
    outcomes?: string[];
  }>;
  selfIntroduction?: string;
  opener?: string;
};

export type CandidateProject = {
  id: string;
  title: string;
  summary: string;
  context: string;
  stack: string[];
  outcomes: string[];
  metrics: string[];
  tags: string[];
};
