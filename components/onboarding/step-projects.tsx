"use client";

import React from "react";
import type { BasicInfo, ExtractedProject } from "./wizard";

type StepProjectsProps = {
  basicInfo: BasicInfo;
  projects: ExtractedProject[];
  onChange: (projects: ExtractedProject[]) => void;
  onBack: () => void;
  onNext: () => void;
};

function updateProject(
  projects: ExtractedProject[],
  id: string,
  field: keyof ExtractedProject,
  value: unknown,
): ExtractedProject[] {
  return projects.map((p) => (p.id === id ? { ...p, [field]: value } : p));
}

function removeProject(projects: ExtractedProject[], id: string) {
  return projects.filter((p) => p.id !== id);
}

function addEmptyProject(projects: ExtractedProject[]): ExtractedProject[] {
  return [
    ...projects,
    {
      id: `proj-new-${Date.now()}`,
      title: "",
      summary: "",
      context: "",
      stack: [],
      outcomes: [],
    },
  ];
}

export function StepProjects({ basicInfo, projects, onChange, onBack, onNext }: StepProjectsProps) {
  const hasBasicInfo = basicInfo && (basicInfo.name || basicInfo.email || basicInfo.phone || basicInfo.city || basicInfo.education);

  return (
    <div className="onboarding__step onboarding__step--wide">
      <div className="onboarding__step-header">
        <span className="onboarding__step-label">02 / Projects</span>
        <h2 className="onboarding__step-title">确认你的项目经历</h2>
        <p className="onboarding__step-desc">
          {projects.length > 0
            ? `提取到 ${projects.length} 个项目。编辑、删除或添加新项目。`
            : "没有提取到项目。你可以手动添加。"}
        </p>
      </div>

      {hasBasicInfo && (
        <div className="onboarding__basic-info">
          <span className="form-label__text">已识别的基本信息</span>
          <div className="onboarding__basic-info-grid">
            {basicInfo.name && (
              <div>
                <span className="onboarding__basic-info-label">姓名</span>
                <span className="onboarding__basic-info-value">{basicInfo.name}</span>
              </div>
            )}
            {basicInfo.phone && (
              <div>
                <span className="onboarding__basic-info-label">电话</span>
                <span className="onboarding__basic-info-value">{basicInfo.phone}</span>
              </div>
            )}
            {basicInfo.email && (
              <div>
                <span className="onboarding__basic-info-label">邮箱</span>
                <span className="onboarding__basic-info-value">{basicInfo.email}</span>
              </div>
            )}
            {basicInfo.city && (
              <div>
                <span className="onboarding__basic-info-label">城市</span>
                <span className="onboarding__basic-info-value">{basicInfo.city}</span>
              </div>
            )}
            {basicInfo.education && (
              <div style={{ gridColumn: "1 / -1" }}>
                <span className="onboarding__basic-info-label">教育背景</span>
                <span className="onboarding__basic-info-value">{basicInfo.education}</span>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="onboarding__projects">
        {projects.map((project, index) => (
          <div key={project.id} className="onboarding__project-card">
            <div className="onboarding__project-header">
              <span className="onboarding__project-index">{String(index + 1).padStart(2, "0")}</span>
              <button
                type="button"
                className="onboarding__project-remove"
                onClick={() => onChange(removeProject(projects, project.id))}
                title="删除项目"
              >
                ×
              </button>
            </div>

            <div className="onboarding__form-row">
              <label className="form-label" style={{ flex: 2 }}>
                <span className="form-label__text">项目名称</span>
                <input
                  className="form-input--dark"
                  value={project.title}
                  onChange={(e) => onChange(updateProject(projects, project.id, "title", e.target.value))}
                  placeholder="项目名称"
                />
              </label>
              <label className="form-label" style={{ flex: 1 }}>
                <span className="form-label__text">业务背景</span>
                <input
                  className="form-input--dark"
                  value={project.context}
                  onChange={(e) => onChange(updateProject(projects, project.id, "context", e.target.value))}
                  placeholder="e.g. 企业级 SaaS"
                />
              </label>
            </div>

            <label className="form-label">
              <span className="form-label__text">项目描述</span>
              <textarea
                className="form-input--dark"
                value={project.summary}
                onChange={(e) => onChange(updateProject(projects, project.id, "summary", e.target.value))}
                rows={3}
                placeholder="你做了什么，怎么做的，效果如何"
                style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}
              />
            </label>

            <div className="onboarding__form-row">
              <label className="form-label" style={{ flex: 1 }}>
                <span className="form-label__text">技术栈（逗号分隔）</span>
                <input
                  className="form-input--dark"
                  value={project.stack.join(", ")}
                  onChange={(e) =>
                    onChange(
                      updateProject(
                        projects,
                        project.id,
                        "stack",
                        e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      ),
                    )
                  }
                  placeholder="TypeScript, LLM, RAG"
                />
              </label>
              <label className="form-label" style={{ flex: 1 }}>
                <span className="form-label__text">关键成果（逗号分隔）</span>
                <input
                  className="form-input--dark"
                  value={project.outcomes.join(", ")}
                  onChange={(e) =>
                    onChange(
                      updateProject(
                        projects,
                        project.id,
                        "outcomes",
                        e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      ),
                    )
                  }
                  placeholder="效率提升 50%, 准确率 92%"
                />
              </label>
            </div>

            {/* Preview tags */}
            {project.stack.length > 0 && (
              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "8px" }}>
                {project.stack.map((s) => (
                  <span key={s} className="skill-tag">{s}</span>
                ))}
              </div>
            )}
          </div>
        ))}

        <button
          type="button"
          className="onboarding__add-project"
          onClick={() => onChange(addEmptyProject(projects))}
        >
          + 添加项目
        </button>
      </div>

      <div className="onboarding__actions">
        <button type="button" className="onboarding__btn-back" onClick={onBack}>
          ← 返回
        </button>
        <button type="button" className="btn--cta" onClick={onNext}>
          继续 →
        </button>
      </div>
    </div>
  );
}
