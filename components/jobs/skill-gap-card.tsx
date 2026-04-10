import React from "react";
import type { SkillGapAdvice, SkillLearningItem } from "@/lib/types";

type SkillGapCardProps = {
  gap: SkillGapAdvice;
};

const VERDICT_LABELS: Record<string, { label: string; color: string; icon: string }> = {
  ready: { label: "准备就绪", color: "var(--score-high)", icon: "✓" },
  need_light_prep: { label: "轻度准备", color: "var(--score-high)", icon: "△" },
  need_serious_prep: { label: "需要认真准备", color: "var(--score-mid)", icon: "◐" },
  not_worth: { label: "不建议投递", color: "var(--score-low)", icon: "✕" },
};

function timeBadgeClass(estimate: string): string {
  if (estimate.includes("3 天") || estimate.includes("3天")) return "3天";
  if (estimate.includes("1 周") || estimate.includes("1周")) return "1周";
  if (estimate.includes("1 个月") || estimate.includes("1个月")) return "1个月";
  if (estimate.includes("3 个月") || estimate.includes("3个月")) return "3个月";
  return "1周";
}

function SkillItem({ item }: { item: SkillLearningItem }) {
  const badgeClass = timeBadgeClass(item.time_estimate);
  return (
    <div className="advice-item">
      <span className={`advice-item__badge advice-item__badge--${badgeClass}`}>
        {item.time_estimate}
      </span>
      <div className="advice-item__content">
        <div className="advice-item__skill">{item.skill}</div>
        <div className="advice-item__why">{item.why}</div>
        {item.resources && item.resources.length > 0 && (
          <div className="advice-item__resources">
            {item.resources.map((r, i) => (
              <span key={i} className="advice-item__resource">{r}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function SkillGapCard({ gap }: SkillGapCardProps) {
  const verdictInfo = VERDICT_LABELS[gap.verdict] ?? VERDICT_LABELS.need_light_prep;

  return (
    <section className="glass--secondary advice-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <span className="eyebrow">Skill Gap</span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "4px 12px",
            borderRadius: 999,
            background: "rgba(255, 255, 255, 0.05)",
            color: verdictInfo.color,
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          <span>{verdictInfo.icon}</span>
          {verdictInfo.label}
        </span>
      </div>

      <p style={{ color: "var(--ink-secondary)", fontSize: 13, marginBottom: 16, lineHeight: 1.7 }}>
        {gap.verdict_reason}
      </p>

      {gap.must_learn && gap.must_learn.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text" style={{ color: "var(--score-low)" }}>必补技能</span>
          <div style={{ marginTop: 8 }}>
            {gap.must_learn.map((item, i) => (
              <SkillItem key={i} item={item} />
            ))}
          </div>
        </div>
      )}

      {gap.nice_to_learn && gap.nice_to_learn.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text" style={{ color: "var(--score-mid)" }}>加分项</span>
          <div style={{ marginTop: 8 }}>
            {gap.nice_to_learn.map((item, i) => (
              <SkillItem key={i} item={item} />
            ))}
          </div>
        </div>
      )}

      {gap.skip && gap.skip.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text">不建议短期补</span>
          <ul style={{ marginTop: 8, paddingLeft: 18, fontSize: 12, color: "var(--ink-tertiary)", lineHeight: 1.8 }}>
            {gap.skip.map((item, i) => (
              <li key={i}>
                <strong style={{ color: "var(--ink-secondary)" }}>{item.skill}</strong> — {item.why}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
