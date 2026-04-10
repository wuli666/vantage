"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type QuickActionsProps = {
  job: { id: string; currentState: string } | null;
};

function resolveAction(state?: string) {
  switch (state) {
    case "rewrite_ready":
      return { label: "\u786E\u8BA4\u6539\u5199\u7A3F", endpoint: "confirm-rewrite" };
    case "writing_resume_to_boss":
      return { label: "\u6253\u5F00\u6295\u9012", endpoint: "open-apply" };
    case "awaiting_apply_confirmation":
      return { label: "\u786E\u8BA4\u63D0\u4EA4", endpoint: "confirm-submit" };
    default:
      return null;
  }
}

export function QuickActions({ job }: QuickActionsProps) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const action = job ? resolveAction(job.currentState) : null;

  async function handleAction() {
    if (!job || !action) return;

    setPending(true);
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(job.id)}/${action.endpoint}`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Action failed");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="glass--tertiary">
      <span className="eyebrow">Actions</span>

      {job ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginTop: "0.75rem" }}>
          {action && (
            <button
              type="button"
              className="btn--cta"
              onClick={handleAction}
              disabled={pending}
            >
              {pending ? "\u5904\u7406\u4E2D..." : action.label}
            </button>
          )}
          <Link href={`/jobs/${encodeURIComponent(job.id)}`} className="btn--ghost">
            View Full Detail &rarr;
          </Link>
        </div>
      ) : (
        <p style={{ opacity: 0.6 }}>Select a job to see available actions</p>
      )}
    </section>
  );
}
