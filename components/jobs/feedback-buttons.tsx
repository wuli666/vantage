"use client";

import React, { useCallback, useEffect, useState } from "react";

type FeedbackButtonsProps = {
  jobId: string;
};

type FeedbackState =
  | { phase: "idle"; current: "up" | "down" | null }
  | { phase: "saving" }
  | { phase: "reason"; pendingSignal: "down" };

export function FeedbackButtons({ jobId }: FeedbackButtonsProps) {
  const [state, setState] = useState<FeedbackState>({
    phase: "idle",
    current: null,
  });
  const [reason, setReason] = useState("");

  // Load existing feedback on mount
  useEffect(() => {
    fetch(`/api/jobs/${encodeURIComponent(jobId)}/feedback`)
      .then((r) => r.json())
      .then((data) => {
        if (data.signal) {
          setState({ phase: "idle", current: data.signal.signal });
        }
      })
      .catch(() => {});
  }, [jobId]);

  const submit = useCallback(
    async (signal: "up" | "down", reasonText?: string) => {
      setState({ phase: "saving" });
      try {
        await fetch(`/api/jobs/${encodeURIComponent(jobId)}/feedback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ signal, reason: reasonText }),
        });
        setState({ phase: "idle", current: signal });
      } catch {
        setState({ phase: "idle", current: null });
      }
    },
    [jobId],
  );

  function handleUp() {
    if (state.phase !== "idle") return;
    submit("up");
  }

  function handleDown() {
    if (state.phase !== "idle") return;
    // Show reason input before saving
    setState({ phase: "reason", pendingSignal: "down" });
    setReason("");
  }

  function handleReasonSubmit() {
    submit("down", reason.trim() || undefined);
  }

  const current = state.phase === "idle" ? state.current : null;

  return (
    <div className="feedback">
      <div className="feedback__buttons">
        <button
          type="button"
          className={`feedback__btn feedback__btn--up${current === "up" ? " is-active" : ""}`}
          onClick={handleUp}
          disabled={state.phase === "saving"}
          title="评分合理，我会考虑"
        >
          <span className="feedback__icon">&#x1F44D;</span>
          <span className="feedback__label">合理</span>
        </button>
        <button
          type="button"
          className={`feedback__btn feedback__btn--down${current === "down" ? " is-active" : ""}`}
          onClick={handleDown}
          disabled={state.phase === "saving"}
          title="评分不合理"
        >
          <span className="feedback__icon">&#x1F44E;</span>
          <span className="feedback__label">不准</span>
        </button>
      </div>

      {state.phase === "reason" && (
        <div className="feedback__reason">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleReasonSubmit();
            }}
            placeholder="哪里不准？（可选，按 Enter 提交）"
            className="feedback__reason-input"
            autoFocus
          />
          <button
            type="button"
            className="feedback__reason-btn"
            onClick={handleReasonSubmit}
          >
            提交
          </button>
          <button
            type="button"
            className="feedback__reason-cancel"
            onClick={() => setState({ phase: "idle", current: current })}
          >
            取消
          </button>
        </div>
      )}

      {state.phase === "saving" && (
        <span className="feedback__saving">保存中...</span>
      )}
    </div>
  );
}
