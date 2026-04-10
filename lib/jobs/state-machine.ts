const transitions: Record<string, string[]> = {
  discovered: ["scored", "failed", "rejected_by_user"],
  scored: ["rewrite_ready", "failed", "rejected_by_user"],
  rewrite_ready: ["awaiting_resume_confirmation", "writing_resume_to_boss", "failed"],
  awaiting_resume_confirmation: ["writing_resume_to_boss", "rejected_by_user"],
  writing_resume_to_boss: ["awaiting_apply_confirmation", "failed"],
  awaiting_apply_confirmation: ["submitted", "rejected_by_user", "failed"],
  submitted: ["follow_up", "failed"],
  follow_up: ["failed"],
  failed: [],
  rejected_by_user: []
};

export function assertTransition(from: string, to: string) {
  const allowed = transitions[from] ?? [];

  if (!allowed.includes(to)) {
    throw new Error(`Invalid transition: ${from} -> ${to}`);
  }

  return true;
}
