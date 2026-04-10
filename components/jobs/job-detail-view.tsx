"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type { DashboardJob, DraftData } from "@/lib/types";
import { DecisionCard } from "@/components/jobs/decision-card";
import { SkillGapCard } from "@/components/jobs/skill-gap-card";
import { ResumeAdviceCard } from "@/components/jobs/resume-advice-card";
import { CompanyIntelCard } from "@/components/jobs/company-intel-card";

type JobDetailViewProps = {
  job: DashboardJob;
  draft: DraftData | null;
};

const ACTION_MAP: Record<string, { label: string; endpoint: string }> = {
  rewrite_ready: { label: "确认改写稿", endpoint: "confirm-rewrite" },
  writing_resume_to_boss: { label: "打开投递", endpoint: "open-apply" },
  awaiting_apply_confirmation: { label: "确认提交", endpoint: "confirm-submit" },
};

type ApplyState =
  | { phase: "idle" }
  | { phase: "running" }
  | { phase: "success"; message: string }
  | { phase: "error"; message: string };

export function JobDetailView({ job, draft }: JobDetailViewProps) {
  const router = useRouter();
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [applyState, setApplyState] = useState<ApplyState>({ phase: "idle" });

  const action = ACTION_MAP[job.currentState] ?? null;
  const canAutoApply = Boolean(draft?.opener) && job.currentState !== "submitted";

  async function handleAction() {
    if (!action) return;
    setActionLoading(true);
    setActionError(null);
    try {
      const res = await fetch(
        `/api/jobs/${encodeURIComponent(job.id)}/${action.endpoint}`,
        { method: "POST" },
      );
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Request failed (${res.status})`);
      }
      router.refresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAutoApply() {
    if (!draft?.opener) return;
    setApplyState({ phase: "running" });
    try {
      const res = await fetch(
        `/api/jobs/${encodeURIComponent(job.id)}/apply`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ opener: draft.opener }),
        },
      );
      const body = await res.json().catch(() => ({}));
      if (res.ok && body.ok) {
        setApplyState({
          phase: "success",
          message: body.message || "自定义招呼语已发送",
        });
        setTimeout(() => router.refresh(), 1200);
      } else {
        setApplyState({
          phase: "error",
          message: body.error?.message || body.message || "投递失败",
        });
      }
    } catch (err: unknown) {
      setApplyState({
        phase: "error",
        message: err instanceof Error ? err.message : "网络错误",
      });
    }
  }

  return (
    <>
      {/* Section 1: Decision Card (top-level summary) */}
      <DecisionCard job={job} />

      {/* Section 1b: Matched skills tags */}
      {job.matchedSkills && job.matchedSkills.length > 0 && (
        <section className="glass--secondary">
          <p className="eyebrow">Matched Skills</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px" }}>
            {job.matchedSkills.map((skill) => (
              <span key={skill} className="skill-tag">{skill}</span>
            ))}
          </div>
        </section>
      )}

      {/* Skill Gap advisor */}
      {job.skillGap && <SkillGapCard gap={job.skillGap} />}

      {/* Resume edit advice */}
      {job.resumeAdvice && <ResumeAdviceCard advice={job.resumeAdvice} />}

      {/* Company intel (from MediaCrawler + Qwen) */}
      <CompanyIntelCard
        jobId={job.id}
        company={job.company}
        intel={job.companyIntel}
      />

      {/* Section 2: JD Full Text */}
      <section className="glass--secondary">
        <p className="eyebrow">Job Description</p>
        <div style={{ whiteSpace: "pre-wrap", maxWidth: 720, lineHeight: 1.8 }}>
          {job.jdRaw}
        </div>
      </section>

      {/* Section 3: Score Breakdown */}
      <section className="glass--secondary">
        <p className="eyebrow">Evaluation</p>
        {job.reasons && job.reasons.length > 0 && (
          <ul style={{ paddingLeft: "1.25rem", marginBottom: "0.75rem" }}>
            {job.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        )}
        {job.riskPoints && job.riskPoints.length > 0 && (
          <>
            <p className="text--secondary" style={{ fontWeight: 600, marginBottom: "0.25rem" }}>
              Risks
            </p>
            <ul style={{ paddingLeft: "1.25rem", opacity: 0.75, marginBottom: "0.75rem" }}>
              {job.riskPoints.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </>
        )}
        {job.missingSignals && job.missingSignals.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem" }}>
            {job.missingSignals.map((s) => (
              <span key={s} className="tag" style={{ opacity: 0.6 }}>{s}</span>
            ))}
          </div>
        )}
      </section>

      {/* Section 4: Rewrite Draft Editor */}
      <DraftEditor job={job} draft={draft} />

      {/* Section 5: Auto Apply with custom opener */}
      {canAutoApply && (
        <section className="glass--focus" style={{ marginTop: 20 }}>
          <p className="eyebrow">Auto Apply</p>
          <h3 style={{ fontFamily: "var(--font-display)", fontSize: 20, margin: "6px 0 10px" }}>
            自动发送定制招呼语
          </h3>
          <p className="text--secondary" style={{ fontSize: 13, lineHeight: 1.7, marginBottom: 16 }}>
            使用你上面编辑的 Opener，Vantage 会打开浏览器点击「立即沟通」并发送。
          </p>

          {applyState.phase === "idle" && (
            <button className="btn--cta" onClick={handleAutoApply}>
              🚀 自动投递（发送定制招呼语）
            </button>
          )}

          {applyState.phase === "running" && (
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div className="upload-zone__spinner" style={{ margin: 0 }} />
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--focus-text-dim)" }}>
                正在启动浏览器 · 打开岗位 · 发送招呼语...
              </span>
            </div>
          )}

          {applyState.phase === "success" && (
            <div style={{ padding: "10px 14px", background: "rgba(78, 202, 122, 0.12)", borderRadius: 8, color: "var(--score-high)" }}>
              ✓ {applyState.message}
            </div>
          )}

          {applyState.phase === "error" && (
            <div>
              <div style={{ padding: "10px 14px", background: "rgba(224, 96, 80, 0.12)", borderRadius: 8, color: "var(--score-low)", fontSize: 13, marginBottom: 10 }}>
                {applyState.message}
              </div>
              <button className="btn--ghost" onClick={handleAutoApply}>
                重试
              </button>
            </div>
          )}
        </section>
      )}

      {/* Section 6: Legacy manual Actions */}
      {action && (
        <section className="glass--tertiary">
          <p className="eyebrow">Manual Actions</p>
          <button
            className="btn--cta"
            disabled={actionLoading}
            onClick={handleAction}
          >
            {actionLoading ? "Processing..." : action.label}
          </button>
          {actionError && (
            <p style={{ color: "var(--color-error, #e57373)", marginTop: "0.5rem" }}>
              {actionError}
            </p>
          )}
        </section>
      )}
    </>
  );
}

/* ── Draft Editor Sub-component ── */

function DraftEditor({ job, draft }: { job: DashboardJob; draft: DraftData | null }) {
  return (
    <section className="glass--secondary">
      <p className="eyebrow">Rewrite Draft</p>
      <div key={draft?.jobId ?? "no-draft"}>
        {draft ? (
          <DraftForm job={job} draft={draft} />
        ) : (
          <p className="text--secondary">No draft generated. Import or score the job first.</p>
        )}
      </div>
    </section>
  );
}

function DraftForm({ job, draft }: { job: DashboardJob; draft: DraftData }) {
  const router = useRouter();
  const [headline, setHeadline] = useState(draft.rewrittenHeadline ?? "");
  const [summary, setSummary] = useState(draft.rewrittenSummary ?? "");
  const [selfIntroduction, setSelfIntroduction] = useState(draft.selfIntroduction ?? "");
  const [opener, setOpener] = useState(draft.opener ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${encodeURIComponent(job.id)}/draft`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rewrittenHeadline: headline,
          rewrittenSummary: summary,
          selfIntroduction,
          opener,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Save failed (${res.status})`);
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
      <label>
        <span className="text--secondary" style={{ display: "block", marginBottom: "0.25rem" }}>
          Headline
        </span>
        <input
          type="text"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          style={{ width: "100%", padding: "0.5rem" }}
        />
      </label>
      <label>
        <span className="text--secondary" style={{ display: "block", marginBottom: "0.25rem" }}>
          Summary
        </span>
        <textarea
          rows={4}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          style={{ width: "100%", padding: "0.5rem" }}
        />
      </label>
      <label>
        <span className="text--secondary" style={{ display: "block", marginBottom: "0.25rem" }}>
          Self Introduction
        </span>
        <textarea
          rows={4}
          value={selfIntroduction}
          onChange={(e) => setSelfIntroduction(e.target.value)}
          style={{ width: "100%", padding: "0.5rem" }}
        />
      </label>
      <label>
        <span className="text--secondary" style={{ display: "block", marginBottom: "0.25rem" }}>
          Opener
        </span>
        <textarea
          rows={3}
          value={opener}
          onChange={(e) => setOpener(e.target.value)}
          style={{ width: "100%", padding: "0.5rem" }}
        />
      </label>

      {draft.rewrittenProjects && draft.rewrittenProjects.length > 0 && (
        <div>
          <p className="text--secondary" style={{ fontWeight: 600, marginBottom: "0.25rem" }}>
            Rewritten Projects
          </p>
          {draft.rewrittenProjects.map((proj, i) => (
            <div key={i} style={{ marginBottom: "0.5rem", opacity: 0.85 }}>
              <p style={{ fontWeight: 600 }}>{proj.title}</p>
              <p>{proj.summary}</p>
              {proj.outcomes && proj.outcomes.length > 0 && (
                <ul style={{ paddingLeft: "1.25rem", marginTop: "0.25rem" }}>
                  {proj.outcomes.map((o, j) => (
                    <li key={j}>{o}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      )}

      <button
        className="btn--cta"
        disabled={saving}
        onClick={handleSave}
      >
        {saving ? "Saving..." : "Save Draft"}
      </button>
      {error && (
        <p style={{ color: "var(--color-error, #e57373)" }}>{error}</p>
      )}
    </div>
  );
}
