export function scoreJobFromText(jdRaw: string) {
  const normalized = jdRaw.toLowerCase();
  let score = 50;
  const reasons: string[] = [];
  const riskPoints: string[] = [];
  const matchedSkills: string[] = [];
  const missingSignals: string[] = [];

  if (normalized.includes("agent")) {
    score += 15;
    matchedSkills.push("Agent");
  }
  if (normalized.includes("rag")) {
    score += 15;
    matchedSkills.push("RAG");
  }
  if (normalized.includes("workflow") || normalized.includes("工作流")) {
    score += 10;
    matchedSkills.push("工作流");
  }
  if (normalized.includes("后端")) {
    score += 10;
    matchedSkills.push("后端");
  }

  if (matchedSkills.includes("Agent") && matchedSkills.includes("RAG")) {
    reasons.push("Agent / RAG 匹配度高");
  }
  if (matchedSkills.includes("工作流")) {
    reasons.push("具备工作流编排相关背景");
  }
  if (matchedSkills.includes("后端")) {
    reasons.push("后端能力与岗位直接相关");
  }

  if (!normalized.includes("boss")) {
    riskPoints.push("缺少明确的 BOSS 平台运营信号");
    missingSignals.push("BOSS 平台运营");
  }

  if (!normalized.includes("tob") && !normalized.includes("to b")) {
    riskPoints.push("缺少 ToB 业务背景");
  }

  return {
    score: Math.min(score, 100),
    recommendation: score >= 75 ? "apply" : "review",
    reasons,
    riskPoints,
    matchedSkills,
    missingSignals,
  };
}
