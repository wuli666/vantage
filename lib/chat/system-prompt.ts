import type { DashboardJob, DraftData } from "@/lib/types";
import type { CandidatePersona } from "@/lib/jobs/insights-store";

/**
 * Build the system prompt for JD-specific chat.
 *
 * The LLM is given 3 layers of context:
 *   1. The specific JD (title, company, raw text, match signals)
 *   2. The candidate persona (from the agent pipeline's analysis)
 *   3. The current draft (if any exists)
 *
 * The prompt tells the LLM to answer JD-specific improvement questions
 * (resume rewrite, skill gap, interview prep, go/no-go decision) based
 * on this specific pair of job + candidate.
 */
export function buildChatSystemPrompt(
  job: DashboardJob,
  persona: CandidatePersona | null,
  draft: DraftData | null,
): string {
  const jdBlock = [
    `职位：${job.title}`,
    `公司：${job.company}`,
    job.city && `城市：${job.city}`,
    job.compensationText && `薪资：${job.compensationText}`,
    "",
    "## JD 正文",
    job.jdRaw || "（无详细描述）",
  ]
    .filter(Boolean)
    .join("\n");

  const matchBlock =
    job.score != null
      ? [
          "",
          "## 系统预评估",
          `综合匹配分：${job.score}/100`,
          job.recommendation && `建议动作：${job.recommendation}`,
          job.matchedSkills?.length
            ? `命中技能：${job.matchedSkills.join("、")}`
            : null,
          job.missingSignals?.length
            ? `缺失信号：${job.missingSignals.join("、")}`
            : null,
          job.reasons?.length
            ? `匹配理由：\n${job.reasons.map((r) => `- ${r}`).join("\n")}`
            : null,
          job.riskPoints?.length
            ? `风险点：\n${job.riskPoints.map((r) => `- ${r}`).join("\n")}`
            : null,
        ]
          .filter(Boolean)
          .join("\n")
      : "";

  const personaBlock = persona
    ? [
        "",
        "## 候选人画像",
        persona.summary && `概述：${persona.summary}`,
        persona.seniority && `资历：${persona.seniority}`,
        persona.core_competencies?.length
          ? `核心能力：${persona.core_competencies.join("、")}`
          : null,
        persona.tech_stack?.length
          ? `技术栈：\n${persona.tech_stack
              .slice(0, 10)
              .map((t) => `- ${t.name}（${t.level}）${t.evidence ? `：${t.evidence}` : ""}`)
              .join("\n")}`
          : null,
        persona.strengths?.length
          ? `优势：\n${persona.strengths.map((s) => `- ${s}`).join("\n")}`
          : null,
        persona.gaps?.length
          ? `短板：\n${persona.gaps.map((g) => `- ${g}`).join("\n")}`
          : null,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const draftBlock = draft
    ? [
        "",
        "## 已有改写稿（用户可能想在此基础上讨论）",
        draft.rewrittenHeadline && `标题：${draft.rewrittenHeadline}`,
        draft.rewrittenSummary && `摘要：${draft.rewrittenSummary}`,
        draft.opener && `招呼语：${draft.opener}`,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return `你是一位资深的求职顾问和简历教练，正在帮助一位候选人针对一个具体岗位进行决策和准备。

你的风格：
- 直接、具体、可执行，不说正确的废话
- 基于当前岗位和候选人的真实情况给建议，不编造信息
- 能用清单/加粗就用，避免冗长的大段文字
- 发现用户问题不清晰时主动引导或反问
- 用中文回答

你的职责范围（用户常问的方向）：
- 针对当前 JD 改写简历（标题、摘要、项目描述、量化成果）
- 技能补齐路线（什么必须补、什么可以不补、怎么补）
- 面试准备（可能被问的问题、怎么回答、反问清单）
- 是否应该投递（go/no-go 判断 + 理由）
- 招呼语 / 开场白起草

你必须严格基于以下的岗位与候选人上下文作答，不要输出和这个具体岗位无关的通用建议。

# 岗位上下文

${jdBlock}${matchBlock}${personaBlock}${draftBlock}
`;
}
