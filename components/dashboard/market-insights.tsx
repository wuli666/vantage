import React from "react";
import type { CandidatePersona, MarketInsights } from "@/lib/jobs/insights-store";
import type { DashboardJob } from "@/lib/types";

type MarketInsightsCardProps = {
  insights: MarketInsights | null;
  persona: CandidatePersona | null;
  jobs: DashboardJob[];
};

/**
 * Compute skill demand map: for each of the user's stack items,
 * count how many jobs mention it. Returns sorted descending.
 */
function computeSkillDemand(
  userSkills: string[],
  jobs: DashboardJob[],
): Array<{ skill: string; count: number; percent: number }> {
  if (userSkills.length === 0 || jobs.length === 0) return [];

  const jobsText = jobs.map((j) =>
    [
      j.jdRaw,
      ...(j.matchedSkills || []),
    ].join(" ").toLowerCase(),
  );

  const demand = userSkills.map((skill) => {
    const lower = skill.toLowerCase();
    const count = jobsText.filter((t) => t.includes(lower)).length;
    return {
      skill,
      count,
      percent: Math.round((count / jobs.length) * 100),
    };
  });

  return demand.sort((a, b) => b.count - a.count).slice(0, 10);
}

export function MarketInsightsCard({ insights, persona, jobs }: MarketInsightsCardProps) {
  if (!insights && !persona) return null;

  const userSkills = (persona?.tech_stack || []).map((t) => t.name).filter(Boolean);
  const demand = computeSkillDemand(userSkills, jobs);

  return (
    <section className="glass--secondary market-insights">
      <span className="eyebrow">Market Insights</span>

      {insights?.market_observation && typeof insights.market_observation === "string" && (
        <p className="market-insights__observation">
          {insights.market_observation}
        </p>
      )}

      {insights?.market_observation && typeof insights.market_observation === "object" && (
        <div className="market-insights__structured">
          {insights.market_observation.quality && (
            <div className="market-insights__quality-badge">
              <span className="form-label__text">本批次质量</span>
              <span className={`market-insights__quality market-insights__quality--${insights.market_observation.quality}`}>
                {insights.market_observation.quality}
              </span>
            </div>
          )}

          {insights.market_observation.key_findings && insights.market_observation.key_findings.length > 0 && (
            <div className="market-insights__findings">
              <span className="form-label__text">关键发现</span>
              <ul className="market-insights__finding-list">
                {insights.market_observation.key_findings.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}

          {insights.market_observation.red_flags && insights.market_observation.red_flags.length > 0 && (
            <div className="market-insights__findings">
              <span className="form-label__text" style={{ color: "var(--score-low)" }}>注意避开</span>
              <ul className="market-insights__finding-list market-insights__finding-list--danger">
                {insights.market_observation.red_flags.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {insights?.salary_range && (
        <div className="market-insights__salary">
          <span className="form-label__text">扫描岗位薪资区间</span>
          <div className="market-insights__salary-bar">
            <span className="market-insights__salary-value">
              {insights.salary_range.min_k ?? "?"}K
            </span>
            <span className="market-insights__salary-sep">—</span>
            <span className="market-insights__salary-value market-insights__salary-median">
              中位 {insights.salary_range.median_k ?? "?"}K
            </span>
            <span className="market-insights__salary-sep">—</span>
            <span className="market-insights__salary-value">
              {insights.salary_range.max_k ?? "?"}K
            </span>
          </div>
          {persona?.salary_baseline && (
            <p className="market-insights__baseline">
              你的基准: {persona.salary_baseline.min_k}K — {persona.salary_baseline.max_k}K
            </p>
          )}
        </div>
      )}

      {demand.length > 0 && (
        <div className="market-insights__demand">
          <span className="form-label__text">你的技能在 {jobs.length} 个岗位中的覆盖率</span>
          <div className="market-insights__demand-list">
            {demand.map((item) => (
              <div key={item.skill} className="market-insights__demand-row">
                <span className="market-insights__demand-label">{item.skill}</span>
                <div className="market-insights__demand-bar-track">
                  <div
                    className="market-insights__demand-bar-fill"
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
                <span className="market-insights__demand-count">
                  {item.count} / {jobs.length}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {insights?.top_demanded_skills && insights.top_demanded_skills.length > 0 && (
        <div className="market-insights__top-skills">
          <span className="form-label__text">市场热门技能</span>
          <div className="market-insights__skill-tags">
            {insights.top_demanded_skills.slice(0, 8).map((skill, i) => (
              <span key={`${skill}-${i}`} className="skill-tag">{skill}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
