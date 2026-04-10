import React from "react";
import type { ResumeAdvice } from "@/lib/types";

type ResumeAdviceCardProps = {
  advice: ResumeAdvice;
};

const POSITION_COLORS: Record<string, string> = {
  前置: "var(--score-high)",
  保留: "var(--ink-secondary)",
  弱化: "var(--ink-tertiary)",
};

export function ResumeAdviceCard({ advice }: ResumeAdviceCardProps) {
  return (
    <section className="glass--secondary advice-card">
      <span className="eyebrow">Resume Advice</span>

      {/* Headline */}
      {advice.headline_advice && (
        <div className="advice-card__section">
          <span className="form-label__text">Headline 建议</span>
          <div
            style={{
              marginTop: 8,
              padding: "12px 14px",
              background: "rgba(255, 255, 255, 0.04)",
              borderLeft: "2px solid var(--score-high)",
              borderRadius: 4,
              fontSize: 14,
              lineHeight: 1.6,
              color: "var(--ink)",
            }}
          >
            {advice.headline_advice.suggested}
          </div>
          {advice.headline_advice.why && (
            <p style={{ fontSize: 12, color: "var(--ink-tertiary)", marginTop: 6 }}>
              理由：{advice.headline_advice.why}
            </p>
          )}
        </div>
      )}

      {/* Must-add keywords */}
      {advice.summary_keywords?.must_add && advice.summary_keywords.must_add.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text">必须出现的关键词</span>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {advice.summary_keywords.must_add.map((k) => (
              <span
                key={k}
                className="tag"
                style={{ background: "rgba(78, 202, 122, 0.12)", color: "var(--score-high)" }}
              >
                + {k}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Project ordering */}
      {advice.project_ordering && advice.project_ordering.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text">项目顺序建议</span>
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            {advice.project_ordering.map((p) => (
              <div
                key={p.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 12px",
                  background: "rgba(255, 255, 255, 0.03)",
                  borderRadius: 6,
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{p.title}</div>
                  <div style={{ fontSize: 11, color: "var(--ink-tertiary)", marginTop: 2 }}>
                    {p.why}
                  </div>
                </div>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 11,
                    padding: "3px 8px",
                    borderRadius: 4,
                    background: "rgba(255, 255, 255, 0.05)",
                    color: POSITION_COLORS[p.suggested_position] || "var(--ink-secondary)",
                    flexShrink: 0,
                    marginLeft: 12,
                  }}
                >
                  {p.suggested_position}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Project rewrites */}
      {advice.project_rewrites && advice.project_rewrites.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text">针对此岗位的项目描述</span>
          <div style={{ marginTop: 8 }}>
            {advice.project_rewrites.map((p, i) => (
              <div
                key={i}
                style={{
                  padding: "14px 0",
                  borderBottom: i < advice.project_rewrites.length - 1 ? "1px solid var(--border)" : "none",
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 6 }}>
                  {p.tailored_title}
                </div>
                <p style={{ fontSize: 13, lineHeight: 1.7, color: "var(--ink-secondary)", margin: 0 }}>
                  {p.tailored_summary}
                </p>
                {p.emphasized_outcomes && p.emphasized_outcomes.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    {p.emphasized_outcomes.map((o, j) => (
                      <div
                        key={j}
                        style={{
                          fontSize: 12,
                          color: "var(--score-high)",
                          marginTop: 2,
                        }}
                      >
                        ↗ {o}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Opener draft */}
      {advice.opener_draft && (
        <div className="advice-card__section">
          <span className="form-label__text">HR 招呼语</span>
          <div
            style={{
              marginTop: 8,
              padding: "12px 14px",
              background: "rgba(255, 255, 255, 0.03)",
              borderLeft: "2px solid var(--accent, #d4872a)",
              borderRadius: 4,
              fontSize: 13,
              lineHeight: 1.8,
              color: "var(--ink)",
            }}
          >
            {advice.opener_draft}
          </div>
        </div>
      )}
    </section>
  );
}
