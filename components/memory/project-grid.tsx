import React from "react";
import type { CandidateProject } from "@/lib/types";

type ProjectGridProps = {
  projects: CandidateProject[];
};

export function ProjectGrid({ projects }: ProjectGridProps) {
  if (projects.length === 0) {
    return (
      <section className="glass--secondary" style={{ alignItems: "center", justifyContent: "center", padding: "48px 24px" }}>
        <p style={{ color: "var(--ink-tertiary)", fontSize: "14px" }}>还没有项目记忆，先录入 2 到 3 条真实项目经历。</p>
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: "16px" }}>
      {projects.map((project) => (
        <article key={project.id} className="glass--secondary">
          <h3 style={{ fontSize: "16px", fontWeight: 600, margin: "0 0 6px" }}>{project.title}</h3>
          <p style={{ color: "var(--ink-secondary)", fontSize: "13px", lineHeight: 1.7, margin: "0 0 12px" }}>{project.summary}</p>

          {project.stack.length > 0 && (
            <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginBottom: "8px" }}>
              {project.stack.map((s) => (
                <span key={s} className="skill-tag">{s}</span>
              ))}
            </div>
          )}

          {project.outcomes.length > 0 && (
            <div style={{ marginTop: "auto", paddingTop: "10px", borderTop: "1px solid var(--border)" }}>
              {project.outcomes.map((o) => (
                <p key={o} style={{ fontSize: "12px", color: "var(--score-high)", margin: "2px 0" }}>↗ {o}</p>
              ))}
            </div>
          )}

          {project.tags.length > 0 && (
            <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "10px" }}>
              {project.tags.map((t) => (
                <span key={t} className="tag">{t}</span>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
