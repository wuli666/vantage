import React from "react";

type ScoreRingProps = {
  score: number;
  size?: number;
};

function scoreColor(score: number) {
  if (score >= 80) return "var(--score-high)";
  if (score >= 60) return "var(--score-mid)";
  return "var(--score-low)";
}

function scoreClass(score: number) {
  if (score >= 80) return "score--high";
  if (score >= 60) return "score--medium";
  return "score--low";
}

export function ScoreRing({ score, size = 80 }: ScoreRingProps) {
  const r = (size - 6) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - score / 100);

  return (
    <div className="score-ring">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth="2" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={scoreColor(score)} strokeWidth="2.5"
          strokeDasharray={circumference} strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className={`score-ring__value ${scoreClass(score)}`}>{score}</span>
    </div>
  );
}
