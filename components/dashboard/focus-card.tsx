import React from "react";
import Link from "next/link";
import type { DashboardJob } from "@/lib/types";

function scoreClass(score?: number) {
  if (score == null) return "";
  if (score >= 80) return "score--high";
  if (score >= 60) return "score--medium";
  return "score--low";
}

type FocusCardProps = {
  job: DashboardJob | null;
};

export function FocusCard({ job }: FocusCardProps) {
  if (!job) {
    return (
      <section className="glass--secondary" style={{ alignItems: "center", justifyContent: "center", minHeight: "180px" }}>
        <p style={{ color: "var(--ink-tertiary)", fontSize: "13px" }}>Select a job to see details</p>
      </section>
    );
  }

  return (
    <section className="glass--focus">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <span className="eyebrow">Current Focus</span>
          <h2 style={{ fontSize: "32px", margin: "4px 0 10px", letterSpacing: "-0.03em" }}>{job.title}</h2>
          <p style={{ color: "var(--focus-text-dim)", fontSize: "14px" }}>
            {job.company}
            {job.city ? ` · ${job.city}` : ""}
            {job.compensationText ? ` · ${job.compensationText}` : ""}
          </p>
        </div>
        {job.score != null && (
          <div style={{ textAlign: "right", flexShrink: 0, marginLeft: "24px" }}>
            <span className={scoreClass(job.score)} style={{ fontSize: "52px", fontWeight: 300, fontFamily: "var(--font-display)", lineHeight: 1 }}>
              {job.score}
            </span>
            <span style={{ display: "block", fontFamily: "var(--font-mono)", fontSize: "9px", letterSpacing: "2px", color: "var(--focus-text-dim)", marginTop: "4px", textTransform: "uppercase" }}>
              match
            </span>
          </div>
        )}
      </div>

      {job.matchedSkills?.length ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "20px" }}>
          {job.matchedSkills.map((skill) => (
            <span key={skill} className="skill-tag">{skill}</span>
          ))}
        </div>
      ) : null}

      <div style={{ marginTop: "auto", paddingTop: "24px", display: "flex", alignItems: "center", gap: "12px" }}>
        {job.recommendation === "apply" ? (
          <Link href={`/jobs/${encodeURIComponent(job.id)}`} className="btn--cta">
            Apply →
          </Link>
        ) : (
          <Link href={`/jobs/${encodeURIComponent(job.id)}`} className="btn--ghost" style={{ borderColor: "var(--focus-border)", color: "var(--focus-text-dim)" }}>
            View Detail →
          </Link>
        )}
        <span className={`state-badge state-badge--${job.currentState}`}>
          {job.currentState.replace(/_/g, " ")}
        </span>
      </div>
    </section>
  );
}
