from typing import Any, TypedDict, Literal


ActionType = Literal[
    "scan_jobs",
    "generate_rewrite",
    "confirm_rewrite",
    "open_apply",
    "confirm_submit",
]


class Action(TypedDict, total=False):
    type: ActionType
    jobId: str


class ActionContext(TypedDict, total=False):
    jobState: str
    confirmedByUser: bool


class AgentInput(TypedDict):
    action: Action
    context: ActionContext


class PlanStep(TypedDict, total=False):
    action: str
    title: str
    status: str
    requires_confirmation: bool


class ExecutionPlan(TypedDict, total=False):
    goal: str
    jobId: str
    jobState: str
    requires_confirmation: bool
    steps: list[PlanStep]


class Decision(TypedDict, total=False):
    type: Literal["PROCEED", "REFINE", "PIVOT"]
    reason: str
    nextAction: str | None
    steps: list[PlanStep]
    blockedReason: str


class TimelineEntry(TypedDict, total=False):
    id: str
    timestamp: str
    jobId: str
    actionType: str
    status: str
    decision: str
    reason: str
    goal: str
    nextAction: str | None
    steps: list[PlanStep]


class PendingGate(TypedDict):
    action: str
    reason: str


class CompletedResult(TypedDict, total=False):
    status: Literal["completed"]
    output: Any
    plan: ExecutionPlan
    decision: Decision
    timelineEntry: TimelineEntry
    timelineEntries: list[TimelineEntry]
    pendingGate: PendingGate


class BlockedResult(TypedDict, total=False):
    status: Literal["blocked", "confirmation_required"]
    reason: str
    plan: ExecutionPlan
    decision: Decision
    timelineEntry: TimelineEntry
    timelineEntries: list[TimelineEntry]
