import React from "react";
import Link from "next/link";
import type { DashboardJob } from "@/lib/types";

function scoreClass(score?: number) {
  if (score == null) return "";
  if (score >= 80) return "score--high";
  if (score >= 60) return "score--medium";
  return "score--low";
}

type JobCardProps = {
  job: DashboardJob;
};

export function JobCard({ job }: JobCardProps) {
  return (
    <Link href={`/jobs/${encodeURIComponent(job.id)}`} style={{ textDecoration: "none", color: "inherit" }}>
      <article className="glass--tertiary" style={{ cursor: "pointer", height: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h3 style={{ fontSize: "15px", fontWeight: 600, margin: 0 }}>{job.title}</h3>
            <p style={{ margin: "4px 0 0", color: "var(--ink-secondary)", fontSize: "13px" }}>
              {job.company}{job.city ? ` · ${job.city}` : ""}
            </p>
          </div>

          {job.score != null && (
            <span
              className={scoreClass(job.score)}
              style={{ fontFamily: "var(--font-display)", fontSize: "22px", fontWeight: 600, lineHeight: 1, flexShrink: 0, marginLeft: "16px" }}
            >
              {job.score}
            </span>
          )}
        </div>

        {job.matchedSkills?.length ? (
          <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "12px" }}>
            {job.matchedSkills.slice(0, 4).map((s) => (
              <span key={s} className="skill-tag">{s}</span>
            ))}
          </div>
        ) : null}

        <div style={{ marginTop: "auto", paddingTop: "12px" }}>
          <span className={`state-badge state-badge--${job.currentState}`}>
            {job.currentState.replace(/_/g, " ")}
          </span>
        </div>
      </article>
    </Link>
  );
}
