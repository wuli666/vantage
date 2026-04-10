"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BossLoginModal } from "@/components/dashboard/boss-login-modal";

type AgentState = {
  status: "idle" | "running" | "done" | "error";
  phase: string;
  progress: { current: number; total: number };
  message?: string;
  error?: string;
  blocked_reason?: string;
};

const SCAN_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function AgentBanner() {
  const router = useRouter();
  const [state, setState] = useState<AgentState | null>(null);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [countdown, setCountdown] = useState(SCAN_INTERVAL_MS);
  const lastScanRef = useRef<number>(Date.now());
  const autoScanTriggered = useRef(false);

  const triggerScan = useCallback(async () => {
    try {
      await fetch("/api/agent/start", { method: "POST" });
      lastScanRef.current = Date.now();
      autoScanTriggered.current = false;
    } catch {
      // ignore
    }
  }, []);

  // Main poll loop: status + streaming refresh + auto-rescan timer.
  useEffect(() => {
    let cancelled = false;
    let refreshedOnDone = false;
    let autoOpenedLogin = false;
    let lastRefreshedCurrent = -1;
    let lastRefreshedPhase: string | null = null;

    async function poll() {
      try {
        const res = await fetch("/api/agent/status");
        if (!res.ok) return;
        const data: AgentState = await res.json();
        if (cancelled) return;

        setState(data);

        // Auto-open the login modal
        if (data.phase === "needs_login" && !autoOpenedLogin) {
          autoOpenedLogin = true;
          setLoginModalOpen(true);
        }

        // Streaming refresh during enriching / analyzing
        if (data.status === "running") {
          refreshedOnDone = false; // reset for next cycle
          const streamingPhase =
            data.phase === "enriching" || data.phase === "analyzing";
          const current = data.progress?.current ?? 0;
          const phaseChanged = data.phase !== lastRefreshedPhase;
          const progressAdvanced = current > lastRefreshedCurrent;
          if (streamingPhase && (phaseChanged || progressAdvanced)) {
            lastRefreshedCurrent = current;
            lastRefreshedPhase = data.phase;
            router.refresh();
          }
        }

        // Final refresh on done
        if (data.status === "done" && !refreshedOnDone) {
          refreshedOnDone = true;
          lastScanRef.current = Date.now();
          router.refresh();
        }

        // Auto-rescan: when idle/done and 30 min elapsed
        if (
          (data.status === "idle" || data.status === "done") &&
          !autoScanTriggered.current
        ) {
          const elapsed = Date.now() - lastScanRef.current;
          setCountdown(Math.max(0, SCAN_INTERVAL_MS - elapsed));
          if (elapsed >= SCAN_INTERVAL_MS) {
            autoScanTriggered.current = true;
            triggerScan();
          }
        }
      } catch {
        // ignore network errors
      }
    }

    poll();
    const interval = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [router, triggerScan]);

  // Countdown ticker — updates every second for the UI display.
  useEffect(() => {
    const timer = setInterval(() => {
      const elapsed = Date.now() - lastScanRef.current;
      setCountdown(Math.max(0, SCAN_INTERVAL_MS - elapsed));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  async function handleLoginSuccess() {
    setLoginModalOpen(false);
    triggerScan();
  }

  // ---- Render: always show a banner (monitoring indicator is persistent) ----

  const isRunning = state?.status === "running";
  const isDone = state?.status === "done";
  const isError = state?.status === "error";
  const isIdle = !state || state.status === "idle";
  const needsLogin = state?.phase === "needs_login";
  const isBlocked = state?.phase === "blocked";
  const canRetry = isBlocked || isError;
  const hasProgress = (state?.progress?.total ?? 0) > 0;

  // Label
  let label: string;
  if (!state || isIdle) {
    label = `监控中 · 下次扫描 ${formatCountdown(countdown)}`;
  } else if (state.phase === "scanning") {
    label = "正在扫描新岗位…";
  } else if (state.phase === "enriching" && hasProgress) {
    label = `拉取详情 · ${state.progress.current} / ${state.progress.total}`;
  } else if (state.phase === "analyzing" && hasProgress) {
    label = `分析岗位 · ${state.progress.current} / ${state.progress.total}`;
  } else if (state.phase === "building_persona") {
    label = "构建候选人画像…";
  } else if (state.phase === "generating_archetypes") {
    label = "生成职业原型中…";
  } else if (needsLogin) {
    label =
      state.blocked_reason === "security_verification"
        ? "BOSS 触发安全验证 · 需要手动完成"
        : "需要连接 BOSS 账户";
  } else if (isBlocked) {
    label =
      state.blocked_reason === "account_restricted"
        ? (state.message || "BOSS 账号被风控 · 请在 APP 正常使用后重试")
        : (state.message || "被 BOSS 阻止");
  } else if (isDone) {
    label = `完成 · 下次扫描 ${formatCountdown(countdown)}`;
  } else if (isError) {
    label = state.error || "出错了";
  } else {
    label = state.message || "Working…";
  }

  // Banner variant for CSS styling
  const variant = isRunning
    ? "running"
    : isError || isBlocked
      ? "error"
      : isDone
        ? "done"
        : "monitoring";

  return (
    <>
      <div className={`agent-banner agent-banner--${variant}`}>
        <div className="agent-banner__left">
          {/* Monitoring radar: always visible, spins when running */}
          <div
            className={`agent-banner__radar${isRunning && !needsLogin ? " is-active" : ""}`}
          />
          {needsLogin && (
            <span className="agent-banner__dot agent-banner__dot--error" />
          )}
          {isBlocked && (
            <span className="agent-banner__dot agent-banner__dot--error" />
          )}
          {isError && !isBlocked && (
            <span className="agent-banner__dot agent-banner__dot--error" />
          )}
          <span className="agent-banner__label">{label}</span>
        </div>

        {hasProgress && isRunning && !needsLogin && (
          <div className="agent-banner__bar">
            <div
              className="agent-banner__bar-fill"
              style={{
                width: `${(state!.progress.current / state!.progress.total) * 100}%`,
              }}
            />
          </div>
        )}

        {needsLogin && (
          <button
            type="button"
            className="btn--cta"
            onClick={() => setLoginModalOpen(true)}
            style={{ marginLeft: "auto", padding: "6px 16px", fontSize: "11px" }}
          >
            去连接
          </button>
        )}

        {canRetry && (
          <button
            type="button"
            className="btn--cta"
            onClick={() => triggerScan()}
            style={{ marginLeft: "auto", padding: "6px 16px", fontSize: "11px" }}
          >
            重试
          </button>
        )}

        {(isIdle || isDone) && (
          <button
            type="button"
            className="btn--ghost"
            onClick={() => triggerScan()}
            style={{ marginLeft: "auto", padding: "6px 14px", fontSize: "11px" }}
          >
            立即扫描
          </button>
        )}
      </div>

      <BossLoginModal
        open={loginModalOpen}
        reason={state?.blocked_reason}
        onClose={() => setLoginModalOpen(false)}
        onSuccess={handleLoginSuccess}
      />
    </>
  );
}
