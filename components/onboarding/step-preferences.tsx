"use client";

import React, { useState } from "react";
import type { PreferencesData } from "./wizard";

type StepPreferencesProps = {
  data: PreferencesData;
  onChange: (data: PreferencesData) => void;
  onBack: () => void;
  onFinish: () => void;
  saving: boolean;
};

export function StepPreferences({ data, onChange, onBack, onFinish, saving }: StepPreferencesProps) {
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  function update(field: keyof PreferencesData, value: string) {
    onChange({ ...data, [field]: value });
  }

  async function handleImportFromBoss() {
    setImporting(true);
    setImportError(null);
    try {
      const res = await fetch("/api/boss/me");
      const envelope = await res.json();
      if (!envelope.ok) {
        throw new Error(envelope.error?.message || "BOSS 资料获取失败");
      }
      const me = envelope.data || {};
      onChange({
        ...data,
        targetRoles:
          (me.expectedPositions || [])
            .map((p: { positionName?: string; name?: string } | string) =>
              typeof p === "string" ? p : p.positionName || p.name || "",
            )
            .filter(Boolean)
            .join(", ") ||
          me.position ||
          data.targetRoles,
        cities: me.city || data.cities,
      });
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "导入失败");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="onboarding__step">
      <div className="onboarding__step-header">
        <span className="onboarding__step-label">03 / Preferences</span>
        <h2 className="onboarding__step-title">最后一步</h2>
        <p className="onboarding__step-desc">
          告诉 Vantage 你在找什么样的工作，方便后续精准匹配。
        </p>

        <button
          type="button"
          className="btn--ghost"
          onClick={handleImportFromBoss}
          disabled={importing}
          style={{ marginTop: "12px", fontSize: "11px", padding: "6px 14px" }}
        >
          {importing ? "导入中..." : "从 BOSS 资料自动填充"}
        </button>
        {importError && (
          <p style={{ color: "var(--score-low)", fontSize: "12px", marginTop: "8px" }}>
            {importError}
          </p>
        )}
      </div>

      <div className="onboarding__form">
        <label className="form-label">
          <span className="form-label__text">目标岗位（多个用逗号分隔）</span>
          <input
            className="form-input--dark"
            value={data.targetRoles}
            onChange={(e) => update("targetRoles", e.target.value)}
            placeholder="AI Engineer, Backend Lead, Agent Developer"
          />
        </label>

        <label className="form-label">
          <span className="form-label__text">目标城市</span>
          <input
            className="form-input--dark"
            value={data.cities}
            onChange={(e) => update("cities", e.target.value)}
            placeholder="上海, 北京, 杭州"
          />
        </label>

        <label className="form-label">
          <span className="form-label__text">现居住地址（用于通勤距离评估）</span>
          <input
            className="form-input--dark"
            value={data.residence}
            onChange={(e) => update("residence", e.target.value)}
            placeholder="杭州市滨江区江南大道 xxx 号 / 精确到区即可"
          />
        </label>

        <div>
          <span className="form-label__text">期望薪资（月薪 K）</span>
          <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
            <input
              className="form-input--dark"
              value={data.salaryMin}
              onChange={(e) => update("salaryMin", e.target.value)}
              placeholder="30"
              style={{ width: "100px" }}
            />
            <span style={{ color: "var(--ink-tertiary)" }}>—</span>
            <input
              className="form-input--dark"
              value={data.salaryMax}
              onChange={(e) => update("salaryMax", e.target.value)}
              placeholder="60"
              style={{ width: "100px" }}
            />
            <span style={{ color: "var(--ink-tertiary)", fontSize: "13px" }}>K</span>
          </div>
        </div>
      </div>

      <div className="onboarding__actions">
        <button type="button" className="onboarding__btn-back" onClick={onBack}>
          ← 返回
        </button>
        <button
          type="button"
          className="btn--cta"
          onClick={onFinish}
          disabled={saving}
        >
          {saving ? "保存中..." : "进入 Vantage →"}
        </button>
      </div>
    </div>
  );
}
