"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { CompanyIntel } from "@/lib/types";

type CompanyIntelCardProps = {
  jobId: string;
  company: string;
  intel: CompanyIntel | null | undefined;
};

const CONFIDENCE_LABELS: Record<string, { label: string; color: string }> = {
  high: { label: "高置信度", color: "var(--score-high)" },
  medium: { label: "中等置信度", color: "var(--score-mid)" },
  low: { label: "低置信度", color: "var(--score-low)" },
};

export function CompanyIntelCard({ jobId, company, intel }: CompanyIntelCardProps) {
  const router = useRouter();
  const [collecting, setCollecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEvidence, setShowEvidence] = useState(false);

  async function handleCollect() {
    setCollecting(true);
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/intel`, {
        method: "POST",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) {
        throw new Error(body.error?.message || "情报收集失败");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "未知错误");
    } finally {
      setCollecting(false);
    }
  }

  // Empty state — no intel yet, show collect button
  if (!intel) {
    return (
      <section className="glass--secondary advice-card">
        <span className="eyebrow">Company Intel</span>
        <div style={{ padding: "20px 0 12px", textAlign: "center" }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
            还没有 {company} 的情报
          </h3>
          <p style={{ fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.7, marginBottom: 18 }}>
            点击下方按钮，Vantage 会从知乎、小红书等平台<br />
            收集这家公司的真实用户反馈并生成情报卡。
          </p>
          {error && (
            <p style={{ color: "var(--score-low)", fontSize: 12, marginBottom: 12 }}>
              {error}
            </p>
          )}
          <button
            type="button"
            className="btn--cta"
            onClick={handleCollect}
            disabled={collecting}
          >
            {collecting ? "正在收集情报... (3-5 分钟)" : "🔍 收集公司情报"}
          </button>
          <p style={{ fontSize: 11, color: "var(--ink-tertiary)", marginTop: 10 }}>
            会启动浏览器爬取知乎/小红书相关帖子，需要几分钟
          </p>
        </div>
      </section>
    );
  }

  const conf = CONFIDENCE_LABELS[intel.confidence || "low"] ?? CONFIDENCE_LABELS.low;

  return (
    <section className="glass--secondary advice-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="eyebrow">Company Intel · {intel.company}</span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "4px 12px",
            borderRadius: 999,
            background: "rgba(255, 255, 255, 0.05)",
            color: conf.color,
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          {conf.label}
        </span>
      </div>

      {intel.sources && intel.sources.length > 0 && (
        <div style={{ display: "flex", gap: 10, marginTop: 10, marginBottom: 16 }}>
          {intel.sources.map((s) => (
            <span
              key={s.platform}
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 11,
                padding: "3px 10px",
                borderRadius: 4,
                background: "rgba(255, 255, 255, 0.04)",
                color: "var(--ink-secondary)",
              }}
            >
              {s.platform}: {s.count} 条
            </span>
          ))}
        </div>
      )}

      {intel.reputation_summary && (
        <div className="advice-card__section">
          <span className="form-label__text">整体口碑</span>
          <p style={{ fontSize: 13, lineHeight: 1.8, color: "var(--ink)", marginTop: 6 }}>
            {intel.reputation_summary}
          </p>
        </div>
      )}

      {intel.interview_experience && (
        <div className="advice-card__section">
          <span className="form-label__text">面试体验</span>
          <p style={{ fontSize: 13, lineHeight: 1.8, color: "var(--ink-secondary)", marginTop: 6 }}>
            {intel.interview_experience}
          </p>
        </div>
      )}

      {intel.work_intensity && (
        <div className="advice-card__section">
          <span className="form-label__text">工作强度</span>
          <p style={{ fontSize: 13, lineHeight: 1.8, color: "var(--ink-secondary)", marginTop: 6 }}>
            {intel.work_intensity}
          </p>
        </div>
      )}

      {intel.red_flags && intel.red_flags.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text" style={{ color: "var(--score-low)" }}>
            ⚠ 风险信号
          </span>
          <ul className="market-insights__finding-list market-insights__finding-list--danger" style={{ marginTop: 8 }}>
            {intel.red_flags.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {intel.green_flags && intel.green_flags.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text" style={{ color: "var(--score-high)" }}>
            ✓ 正面信号
          </span>
          <ul className="market-insights__finding-list" style={{ marginTop: 8 }}>
            {intel.green_flags.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        </div>
      )}

      {(intel as unknown as { insider_tips?: string[] }).insider_tips && (intel as unknown as { insider_tips?: string[] }).insider_tips!.length > 0 && (
        <div className="advice-card__section">
          <span className="form-label__text">内部人建议</span>
          <ul style={{ marginTop: 8, paddingLeft: 18, fontSize: 13, color: "var(--ink-secondary)", lineHeight: 1.8 }}>
            {(intel as unknown as { insider_tips?: string[] }).insider_tips!.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {intel.evidence && intel.evidence.length > 0 && (
        <div className="advice-card__section">
          <button
            type="button"
            onClick={() => setShowEvidence(!showEvidence)}
            style={{
              background: "none",
              border: "none",
              color: "var(--ink-tertiary)",
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              cursor: "pointer",
              padding: 0,
            }}
          >
            {showEvidence ? "收起原始来源 ↑" : `展开原始来源 (${intel.evidence.length} 条) ↓`}
          </button>
          {showEvidence && (
            <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
              {intel.evidence.map((e) => {
                const typed = e as unknown as { idx: number; title?: string; text?: string; source?: string; url?: string; upvote?: number };
                return (
                  <div
                    key={typed.idx}
                    style={{
                      padding: "10px 12px",
                      background: "rgba(255, 255, 255, 0.02)",
                      borderRadius: 6,
                      fontSize: 12,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                      <span style={{ fontWeight: 600, color: "var(--ink)" }}>[{typed.idx}] {typed.title}</span>
                      <span style={{ color: "var(--ink-tertiary)", fontFamily: "var(--font-mono)" }}>
                        {typed.source} · ↑{typed.upvote || 0}
                      </span>
                    </div>
                    <p style={{ color: "var(--ink-secondary)", lineHeight: 1.7, margin: 0 }}>
                      {typed.text}
                    </p>
                    {typed.url && (
                      <a
                        href={typed.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontFamily: "var(--font-mono)", fontSize: 10, color: "var(--ink-tertiary)", marginTop: 4, display: "inline-block" }}
                      >
                        {typed.url.slice(0, 80)}
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        className="btn--ghost"
        onClick={handleCollect}
        disabled={collecting}
        style={{ marginTop: 16, width: "100%" }}
      >
        {collecting ? "收集中..." : "🔄 重新收集情报"}
      </button>
      {error && (
        <p style={{ color: "var(--score-low)", fontSize: 12, marginTop: 8 }}>
          {error}
        </p>
      )}
    </section>
  );
}
