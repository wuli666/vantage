import React from "react";

/**
 * LandingFlow — decorative full-viewport flow animation used as the
 * background of VantageLanding. Shows multiple horizontal tracks of
 * JD cards drifting across the viewport with ✓/✗/? stamps, giving
 * the impression that Vantage is continuously processing a stream
 * of jobs in the background.
 *
 * Pure CSS (no JS, no canvas) — server-rendered static markup with
 * keyframe animations. `aria-hidden` on the wrapper since it's purely
 * decorative.
 */

type CardVerdict = "pass" | "fail" | "pending";

type FlowCard = {
  title: string;
  company: string;
  verdict: CardVerdict;
};

// Euphemized company names — no real trademarks.
const TRACK_A: FlowCard[] = [
  { title: "资深后端工程师", company: "某头部互联网", verdict: "pass" },
  { title: "Go 架构师", company: "某电商独角兽", verdict: "fail" },
  { title: "算法工程师", company: "某 AI 大厂", verdict: "pass" },
  { title: "数据平台开发", company: "某金融科技", verdict: "pending" },
  { title: "推荐系统工程师", company: "某内容平台", verdict: "pass" },
  { title: "基础设施工程师", company: "某云厂商", verdict: "fail" },
  { title: "DevOps Lead", company: "某出海公司", verdict: "pending" },
  { title: "实时计算工程师", company: "某短视频", verdict: "pass" },
];

const TRACK_B: FlowCard[] = [
  { title: "全栈工程师", company: "某 SaaS 独角兽", verdict: "pending" },
  { title: "iOS 高级工程师", company: "某社交平台", verdict: "fail" },
  { title: "分布式存储", company: "某数据库厂商", verdict: "pass" },
  { title: "前端架构师", company: "某设计工具", verdict: "pass" },
  { title: "LLM 应用工程师", company: "某 AI 初创", verdict: "pass" },
  { title: "后端技术专家", company: "某支付公司", verdict: "fail" },
  { title: "机器学习平台", company: "某自动驾驶", verdict: "pending" },
];

const TRACK_C: FlowCard[] = [
  { title: "安全工程师", company: "某云安全", verdict: "fail" },
  { title: "数据科学家", company: "某在线教育", verdict: "pending" },
  { title: "搜索工程师", company: "某电商", verdict: "pass" },
  { title: "客户端开发", company: "某工具厂商", verdict: "fail" },
  { title: "图像算法研究员", company: "某 CV 大厂", verdict: "pass" },
  { title: "NLP 工程师", company: "某对话平台", verdict: "pass" },
  { title: "后端高级开发", company: "某医疗科技", verdict: "pending" },
  { title: "DBA 专家", company: "某银行科技", verdict: "fail" },
];

function FlowCardTile({ card }: { card: FlowCard }) {
  return (
    <div className={`flow-card flow-card--${card.verdict}`}>
      <div className="flow-card__text">
        <span className="flow-card__title">{card.title}</span>
        <span className="flow-card__company">{card.company}</span>
      </div>
      <span className="flow-card__stamp">
        {card.verdict === "pass" ? "✓" : card.verdict === "fail" ? "✗" : "?"}
      </span>
    </div>
  );
}

function FlowTrack({
  cards,
  trackClass,
}: {
  cards: FlowCard[];
  trackClass: string;
}) {
  // Duplicate the card list for seamless infinite scroll.
  const doubled = [...cards, ...cards];
  return (
    <div className={`landing-flow__track ${trackClass}`}>
      {doubled.map((card, i) => (
        <FlowCardTile key={`${card.title}-${i}`} card={card} />
      ))}
    </div>
  );
}

export function LandingFlow() {
  return (
    <div className="landing-flow" aria-hidden="true">
      <FlowTrack cards={TRACK_A} trackClass="landing-flow__track--a" />
      <FlowTrack cards={TRACK_B} trackClass="landing-flow__track--b" />
      <FlowTrack cards={TRACK_C} trackClass="landing-flow__track--c" />
    </div>
  );
}
