"use client";

import React, { useState } from "react";

type BossLoginModalProps = {
  open: boolean;
  reason?: "login_required" | "security_verification" | "account_restricted" | string;
  onClose: () => void;
  onSuccess: () => void;
};

type SyncState =
  | { phase: "idle" }
  | { phase: "syncing" }
  | { phase: "success"; message: string }
  | { phase: "error"; message: string };

const BROWSER_OPTIONS = [
  { value: "chrome", label: "Chrome" },
  { value: "firefox", label: "Firefox" },
  { value: "edge", label: "Edge" },
  { value: "brave", label: "Brave" },
];

export function BossLoginModal({ open, reason, onClose, onSuccess }: BossLoginModalProps) {
  const [sync, setSync] = useState<SyncState>({ phase: "idle" });
  const [source, setSource] = useState("chrome");

  async function handleSync() {
    setSync({ phase: "syncing" });
    try {
      const res = await fetch("/api/boss/sync-cookie", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source }),
      });
      const envelope = await res.json();
      if (envelope.ok) {
        setSync({
          phase: "success",
          message: envelope.data?.message || "已从浏览器导入登录态",
        });
        setTimeout(() => onSuccess(), 800);
      } else {
        setSync({
          phase: "error",
          message: envelope.error?.message || "同步失败 · 请确认浏览器已登录 BOSS",
        });
      }
    } catch (err) {
      setSync({
        phase: "error",
        message: err instanceof Error ? err.message : "网络错误",
      });
    }
  }

  if (!open) return null;

  const title =
    reason === "security_verification"
      ? "BOSS 触发了安全验证"
      : "连接 BOSS 账户";

  const description =
    reason === "security_verification"
      ? "从本地浏览器同步登录态可以绕过安全验证 — 前提是你已经在这个浏览器里登录过 BOSS。"
      : "Vantage 需要你登录 BOSS 账户以扫描岗位。从本地浏览器一键同步已登录的 cookie，无需再次扫码。";

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ textAlign: "center" }}
      >
        <span className="eyebrow">BOSS Connection</span>
        <h3 style={{ fontSize: "22px", margin: "8px 0 16px", fontFamily: "var(--font-display)" }}>
          {title}
        </h3>

        {sync.phase === "idle" && (
          <>
            <p style={{ color: "var(--ink-secondary)", fontSize: "14px", lineHeight: 1.8, marginBottom: "24px" }}>
              {description}
            </p>

            <div style={{ marginBottom: "24px" }}>
              <span className="form-label__text" style={{ textAlign: "left", display: "block", marginBottom: "8px" }}>
                选择浏览器
              </span>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                {BROWSER_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSource(opt.value)}
                    className={source === opt.value ? "btn--cta" : "btn--ghost"}
                    style={{ padding: "6px 18px", fontSize: "12px" }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {sync.phase === "syncing" && (
          <div style={{ margin: "24px 0" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px" }}>
              <div className="upload-zone__spinner" style={{ margin: 0 }} />
              <span style={{ fontFamily: "var(--font-mono)", fontSize: "12px", color: "var(--ink-secondary)" }}>
                正在从 {source} 导入 cookie...
              </span>
            </div>
          </div>
        )}

        {sync.phase === "success" && (
          <div style={{ margin: "24px 0" }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "rgba(78, 202, 122, 0.12)",
                border: "1px solid rgba(78, 202, 122, 0.35)",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--score-high)",
                fontSize: "20px",
                marginBottom: "14px",
              }}
            >
              ✓
            </div>
            <p style={{ color: "var(--score-high)", fontSize: "14px", fontWeight: 500 }}>
              {sync.message}
            </p>
            <p style={{ color: "var(--ink-tertiary)", fontSize: "12px", marginTop: "6px" }}>
              正在恢复扫描...
            </p>
          </div>
        )}

        {sync.phase === "error" && (
          <div style={{ margin: "20px 0" }}>
            <p style={{ color: "var(--score-low)", fontSize: "13px", lineHeight: 1.7 }}>
              {sync.message}
            </p>
            <p style={{ color: "var(--ink-tertiary)", fontSize: "12px", marginTop: "8px" }}>
              请确认你已在所选浏览器中登录 BOSS 直聘，然后重试。
            </p>
          </div>
        )}

        {(sync.phase === "idle" || sync.phase === "error") && (
          <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "20px" }}>
            <button type="button" className="btn--ghost" onClick={onClose}>
              稍后
            </button>
            <button type="button" className="btn--cta" onClick={handleSync}>
              {sync.phase === "error" ? "重试同步" : `从 ${source} 导入`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
