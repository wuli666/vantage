import React from "react";
import type { DashboardJob } from "@/lib/types";
import { FeedbackButtons } from "@/components/jobs/feedback-buttons";

type DecisionCardProps = {
  job: DashboardJob;
};

/**
 * The top-level summary card shown above the Job Detail fold.
 * Aggregates: match score, verdict, why (match/not match), must-learn count,
 * company intel confidence — into one at-a-glance decision panel.
 */
export function DecisionCard({ job }: DecisionCardProps) {
  const score = job.score ?? 0;
  const gap = job.skillGap;
  const intel = job.companyIntel;

  // Derive the final recommendation
  const verdict = deriveVerdict(score, gap?.verdict, intel);

  return (
    <section className="decision-card glass--focus">
      <div className="decision-card__header">
        <div>
          <span className="eyebrow">Decision</span>
          <h1 className="decision-card__title">{job.title}</h1>
          <p className="decision-card__subtitle">
            {[job.company, job.city, job.compensationText].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="decision-card__score-block">
          <span className={`decision-card__score decision-card__score--${scoreTier(score)}`}>
            {score}
          </span>
          <span className="decision-card__score-label">Match</span>
        </div>
      </div>

      <div className={`decision-card__verdict decision-card__verdict--${verdict.level}`}>
        <span className="decision-card__verdict-icon">{verdict.icon}</span>
        <div>
          <div className="decision-card__verdict-label">{verdict.label}</div>
          <div className="decision-card__verdict-reason">{verdict.reason}</div>
        </div>
      </div>

      <div className="decision-card__stats">
        {gap && (
          <div className="decision-card__stat">
            <span className="decision-card__stat-value">{gap.must_learn?.length ?? 0}</span>
            <span className="decision-card__stat-label">必补技能</span>
          </div>
        )}
        {gap && (
          <div className="decision-card__stat">
            <span className="decision-card__stat-value">{gap.nice_to_learn?.length ?? 0}</span>
            <span className="decision-card__stat-label">加分项</span>
          </div>
        )}
        {intel && (
          <div className="decision-card__stat">
            <span className={`decision-card__stat-value decision-card__stat-value--${intel.confidence || "low"}`}>
              {intel.confidence === "high" ? "高" : intel.confidence === "medium" ? "中" : "低"}
            </span>
            <span className="decision-card__stat-label">情报置信度</span>
          </div>
        )}
        {intel?.red_flags && intel.red_flags.length > 0 && (
          <div className="decision-card__stat">
            <span className="decision-card__stat-value decision-card__stat-value--danger">
              {intel.red_flags.length}
            </span>
            <span className="decision-card__stat-label">公司风险</span>
          </div>
        )}
      </div>

      {gap?.strong_points_to_emphasize && gap.strong_points_to_emphasize.length > 0 && (
        <div className="decision-card__strong">
          <span className="form-label__text">你在这个岗位上的强项</span>
          <ul className="decision-card__list">
            {gap.strong_points_to_emphasize.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Feedback: train the system to understand your preferences */}
      <div className="decision-card__feedback">
        <span className="form-label__text">这个评估准不准？</span>
        <FeedbackButtons jobId={job.id} />
      </div>
    </section>
  );
}

function scoreTier(score: number): "high" | "medium" | "low" {
  if (score >= 80) return "high";
  if (score >= 60) return "medium";
  return "low";
}

type Verdict = {
  level: "apply" | "review" | "skip";
  label: string;
  icon: string;
  reason: string;
};

function deriveVerdict(
  score: number,
  gapVerdict: string | undefined,
  intel: { red_flags?: string[]; confidence?: string } | undefined,
): Verdict {
  const redFlags = intel?.red_flags?.length ?? 0;

  // Strong signals against
  if (gapVerdict === "not_worth" || score < 55) {
    return {
      level: "skip",
      label: "暂不推荐投递",
      icon: "✕",
      reason:
        gapVerdict === "not_worth"
          ? "技能差距过大，短期内难以补齐"
          : "综合匹配度过低，建议寻找更合适的岗位",
    };
  }

  // Strong signals for
  if (score >= 78 && gapVerdict !== "need_serious_prep" && redFlags < 2) {
    return {
      level: "apply",
      label: "建议投递",
      icon: "✓",
      reason:
        gapVerdict === "ready"
          ? "技术栈高度匹配，几乎不需要准备"
          : "核心能力对口，小幅准备即可应对",
    };
  }

  // Middle ground
  return {
    level: "review",
    label: "谨慎评估",
    icon: "?",
    reason:
      redFlags >= 2
        ? `公司有 ${redFlags} 条风险信号，建议先看情报再定`
        : gapVerdict === "need_serious_prep"
          ? "需要较长准备时间，要看你的补齐意愿"
          : "综合信号中等，人工判断会更稳",
  };
}
