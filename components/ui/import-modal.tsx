"use client";

import React, { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type ImportModalProps = {
  open: boolean;
  onClose: () => void;
};

export function ImportModal({ open, onClose }: ImportModalProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");

    const form = e.currentTarget;
    const data = {
      title: (form.elements.namedItem("title") as HTMLInputElement).value,
      company: (form.elements.namedItem("company") as HTMLInputElement).value,
      city: (form.elements.namedItem("city") as HTMLInputElement).value || undefined,
      compensationText: (form.elements.namedItem("compensationText") as HTMLInputElement).value || undefined,
      url: (form.elements.namedItem("url") as HTMLInputElement).value || undefined,
      jdRaw: (form.elements.namedItem("jdRaw") as HTMLTextAreaElement).value,
    };

    try {
      const res = await fetch("/api/jobs/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || `Import failed (${res.status})`);
      }

      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <span className="eyebrow">Import Job</span>
        <h3 style={{ fontSize: "18px", fontWeight: 500, margin: "8px 0 20px", fontFamily: "var(--font-serif)" }}>导入岗位</h3>

        <form onSubmit={handleSubmit}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <label className="form-label">
              <span className="form-label__text">岗位名称</span>
              <input name="title" required placeholder="e.g. Senior AI Engineer" />
            </label>
            <label className="form-label">
              <span className="form-label__text">公司名称</span>
              <input name="company" required placeholder="e.g. ByteDance" />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "14px", marginBottom: "14px" }}>
            <label className="form-label">
              <span className="form-label__text">城市</span>
              <input name="city" placeholder="Shanghai" />
            </label>
            <label className="form-label">
              <span className="form-label__text">薪资</span>
              <input name="compensationText" placeholder="50-80K" />
            </label>
            <label className="form-label">
              <span className="form-label__text">岗位链接</span>
              <input name="url" placeholder="URL（可选）" />
            </label>
          </div>

          <label className="form-label" style={{ display: "block", marginBottom: "18px" }}>
            <span className="form-label__text">JD 文本</span>
            <textarea name="jdRaw" required rows={6} placeholder="粘贴完整的职位描述..." />
          </label>

          {error && <p style={{ color: "#e8654a", fontSize: "13px", marginBottom: "12px" }}>{error}</p>}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button type="button" className="btn--ghost" onClick={onClose}>取消</button>
            <button type="submit" className="btn--cta" disabled={saving}>
              {saving ? "导入中..." : "导入并生成改写稿"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
