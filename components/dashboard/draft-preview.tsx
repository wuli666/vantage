import React from "react";
import type { DraftData } from "@/lib/types";

type DraftPreviewProps = {
  draft: DraftData | null;
};

export function DraftPreview({ draft }: DraftPreviewProps) {
  return (
    <section className="glass--secondary">
      <span className="eyebrow">Rewrite Draft</span>

      {draft ? (
        <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
          {draft.rewrittenHeadline && (
            <h3 style={{ fontSize: "16px", fontWeight: 600, margin: "4px 0 8px" }}>{draft.rewrittenHeadline}</h3>
          )}
          {draft.rewrittenSummary && (
            <p style={{ color: "var(--ink-secondary)", fontSize: "13px", lineHeight: 1.7 }}>
              {draft.rewrittenSummary.length > 140
                ? `${draft.rewrittenSummary.slice(0, 140)}…`
                : draft.rewrittenSummary}
            </p>
          )}
          {draft.rewrittenProjects?.length ? (
            <div style={{ marginTop: "12px", display: "flex", gap: "6px", flexWrap: "wrap" }}>
              {draft.rewrittenProjects.map((p) => (
                <span key={p.title} className="tag">{p.title}</span>
              ))}
            </div>
          ) : null}
          <div style={{ marginTop: "auto", paddingTop: "12px" }}>
            <span className="tag" style={{ background: "rgba(34, 135, 74, 0.08)", color: "var(--score-high)" }}>Ready</span>
          </div>
        </div>
      ) : (
        <p style={{ color: "var(--ink-tertiary)", fontSize: "13px" }}>No draft generated yet</p>
      )}
    </section>
  );
}
