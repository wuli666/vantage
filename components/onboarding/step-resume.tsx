"use client";

import React, { useState, useRef } from "react";
import type { BasicInfo, ExtractedProject } from "./wizard";

type StepResumeProps = {
  onExtracted: (basicInfo: BasicInfo, projects: ExtractedProject[]) => void;
  onSkip: () => void;
};

type UploadState =
  | { type: "idle" }
  | { type: "uploading"; fileName: string; phase: "extracting" | "analyzing" }
  | { type: "error"; message: string };

export function StepResume({ onExtracted, onSkip }: StepResumeProps) {
  const [state, setState] = useState<UploadState>({ type: "idle" });
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    if (file.type !== "application/pdf") {
      setState({ type: "error", message: "请上传 PDF 格式的文件" });
      return;
    }

    setState({ type: "uploading", fileName: file.name, phase: "extracting" });

    // Switch phase message after a delay to hint that LLM is working
    const phaseTimer = setTimeout(() => {
      setState((s) => (s.type === "uploading" ? { ...s, phase: "analyzing" } : s));
    }, 3000);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/resume/parse", {
        method: "POST",
        body: formData,
      });

      clearTimeout(phaseTimer);

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "解析失败");
      }

      const data = await res.json();
      onExtracted(data.basicInfo || {}, data.projects || []);
    } catch (err) {
      clearTimeout(phaseTimer);
      setState({ type: "error", message: err instanceof Error ? err.message : "上传失败" });
    }
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
  }

  return (
    <div className="onboarding__step">
      <div className="onboarding__step-header">
        <span className="onboarding__step-label">01 / Upload</span>
        <h2 className="onboarding__step-title">上传你的简历</h2>
        <p className="onboarding__step-desc">
          上传 PDF 简历，自动提取基本信息、项目经历和技术栈。<br />
          也可以跳过，稍后在 Memory 页面手动录入。
        </p>
      </div>

      <div
        className="upload-zone"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={() => state.type !== "uploading" && fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf"
          style={{ display: "none" }}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />

        {state.type === "idle" && (
          <>
            <div className="upload-zone__icon">
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                <rect x="8" y="6" width="32" height="36" rx="4" stroke="currentColor" strokeWidth="1.5" opacity="0.3" />
                <path d="M18 28l6-6 6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M24 22v14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M16 14h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.2" />
                <path d="M16 18h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.2" />
              </svg>
            </div>
            <p className="upload-zone__text">拖拽 PDF 到这里，或点击选择文件</p>
            <p className="upload-zone__hint">支持 PDF 格式</p>
          </>
        )}

        {state.type === "uploading" && (
          <>
            <div className="upload-zone__spinner" />
            <p className="upload-zone__text">
              {state.phase === "extracting" ? "正在提取文本..." : "正在智能分析简历..."}
            </p>
            <p className="upload-zone__hint">{state.fileName}</p>
          </>
        )}

        {state.type === "error" && (
          <>
            <p className="upload-zone__text" style={{ color: "var(--score-low)" }}>{state.message}</p>
            <p className="upload-zone__hint">点击重新选择文件</p>
          </>
        )}
      </div>

      <div className="onboarding__actions" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="onboarding__btn-skip" onClick={onSkip}>
          跳过，手动录入
        </button>
      </div>
    </div>
  );
}
