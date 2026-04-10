import React from "react";
import Link from "next/link";
import type { DashboardJob } from "@/lib/types";

function scoreClass(score?: number) {
  if (score == null) return "";
  if (score >= 80) return "score--high";
  if (score >= 60) return "score--medium";
  return "score--low";
}

type QueuePreviewProps = {
  jobs: DashboardJob[];
};

export function QueuePreview({ jobs }: QueuePreviewProps) {
  const visible = jobs.slice(0, 5);

  return (
    <section className="glass--tertiary">
      <span className="eyebrow">Queue · {jobs.length}</span>

      {visible.length > 0 ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "2px", margin: "8px 0" }}>
          {visible.map((job) => (
            <Link
              key={job.id}
              href={`/?job=${encodeURIComponent(job.id)}`}
              className="queue-row"
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                <span className={`state-badge state-badge--${job.currentState}`} style={{ fontSize: 0 }} />
                <span style={{ fontSize: "13px", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{job.title}</span>
                <span style={{ fontSize: "12px", color: "var(--ink-tertiary)", flexShrink: 0 }}>{job.company}</span>
              </div>
              {job.score != null && (
                <span className={scoreClass(job.score)} style={{ fontFamily: "var(--font-mono)", fontSize: "13px", fontWeight: 500, flexShrink: 0, marginLeft: "12px" }}>
                  {job.score}
                </span>
              )}
            </Link>
          ))}
        </div>
      ) : (
        <p style={{ color: "var(--ink-tertiary)", fontSize: "13px", padding: "12px 0" }}>No jobs in queue</p>
      )}

      <div style={{ marginTop: "auto", paddingTop: "8px" }}>
        <Link href="/jobs" style={{ fontFamily: "var(--font-mono)", fontSize: "11px", letterSpacing: "1px", textTransform: "uppercase", color: "var(--ink-tertiary)" }}>
          All Jobs →
        </Link>
      </div>
    </section>
  );
}
