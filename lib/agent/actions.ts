export type AgentAction =
  | { type: "scan_jobs" }
  | { type: "generate_rewrite"; jobId: string }
  | { type: "confirm_rewrite"; jobId: string }
  | { type: "open_apply"; jobId: string }
  | { type: "confirm_submit"; jobId: string };

export type AgentActionContext = {
  jobState?: string;
  confirmedByUser?: boolean;
};

export type AgentPlanStep = {
  action: string;
  title?: string;
  status: string;
  requires_confirmation?: boolean;
};

export type AgentExecutionPlan = {
  goal: string;
  jobId?: string;
  jobState?: string;
  requires_confirmation: boolean;
  steps: AgentPlanStep[];
};

export type AgentDecision = {
  type: "PROCEED" | "REFINE" | "PIVOT";
  reason: string;
  nextAction?: string | null;
  steps: AgentPlanStep[];
  blockedReason?: string;
};

export type AgentTimelineEntry = {
  id: string;
  timestamp: string;
  jobId?: string;
  actionType: string;
  status: string;
  decision: string;
  reason: string;
  goal: string;
  nextAction?: string | null;
  steps: AgentPlanStep[];
};

export type AgentPendingGate = {
  action: string;
  reason: string;
};

export type AgentActionResult =
  | {
      status: "completed";
      output: unknown;
      plan: AgentExecutionPlan;
      decision: AgentDecision;
      timelineEntry: AgentTimelineEntry;
      timelineEntries?: AgentTimelineEntry[];
      pendingGate?: AgentPendingGate;
    }
  | {
      status: "blocked";
      reason: string;
      plan: AgentExecutionPlan;
      decision: AgentDecision;
      timelineEntry: AgentTimelineEntry;
      timelineEntries?: AgentTimelineEntry[];
    }
  | {
      status: "confirmation_required";
      reason: string;
      plan: AgentExecutionPlan;
      decision: AgentDecision;
      timelineEntry: AgentTimelineEntry;
      timelineEntries?: AgentTimelineEntry[];
    };
