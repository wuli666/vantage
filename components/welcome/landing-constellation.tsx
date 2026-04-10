import React from "react";

/**
 * LandingConstellation — abstract particle-network background for VantageLanding.
 *
 * Theme encoding (not literal "drifting job cards"):
 *   - dim white dots       → raw opportunities being scanned
 *   - amber dots            → borderline candidates being watched
 *   - green dots            → matched opportunities
 *   - thin connecting lines → network of insights / cross-referenced signals
 *   - periodic halo pulse   → Vantage identifying a winner
 *   - floating score labels → the moment of scoring (87, 72, 91, 64)
 *
 * Particles are kept out of the central text zone so the Vantage wordmark stays
 * legible. Positions are generated via a seeded LCG for deterministic SSR.
 *
 * Uses SVG for connection lines (preserveAspectRatio="none" so line endpoints
 * map directly to percentage coordinates) and absolutely-positioned DOM divs
 * for particles (so dots stay circular regardless of container aspect ratio).
 */

type Tier = "idle" | "watch" | "match";

type Particle = {
  id: number;
  x: number; // percentage
  y: number; // percentage
  size: number; // px
  tier: Tier;
  pulseDelay: number; // seconds (negative → starts mid-animation)
};

type Edge = [number, number];

function createRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function generateParticles(count: number, seed: number): Particle[] {
  const rand = createRand(seed);
  const particles: Particle[] = [];
  let safety = 0;

  while (particles.length < count && safety < count * 10) {
    safety++;
    const x = 4 + rand() * 92;
    const y = 4 + rand() * 92;

    // Exclude the central "text zone" (where the Vantage wordmark lives),
    // but allow ~12% of particles to live there for visual balance.
    const inTextZone = x > 22 && x < 78 && y > 32 && y < 68;
    if (inTextZone && rand() > 0.12) continue;

    const tierRoll = rand();
    const tier: Tier =
      tierRoll < 0.1 ? "match" : tierRoll < 0.18 ? "watch" : "idle";

    particles.push({
      id: particles.length,
      x,
      y,
      size: tier === "match" ? 3.5 + rand() * 1.5 : 2 + rand() * 2,
      tier,
      pulseDelay: -(rand() * 6),
    });
  }

  return particles;
}

function computeEdges(
  particles: Particle[],
  maxDist: number,
  perNode: number,
): Edge[] {
  const seen = new Set<string>();
  const edges: Edge[] = [];

  for (let i = 0; i < particles.length; i++) {
    const dists: Array<{ j: number; d: number }> = [];
    for (let j = 0; j < particles.length; j++) {
      if (i === j) continue;
      const dx = particles[i].x - particles[j].x;
      const dy = particles[i].y - particles[j].y;
      const d = Math.hypot(dx, dy);
      if (d < maxDist) dists.push({ j, d });
    }
    dists.sort((a, b) => a.d - b.d);

    for (const { j } of dists.slice(0, perNode)) {
      const [lo, hi] = i < j ? [i, j] : [j, i];
      const key = `${lo}-${hi}`;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([lo, hi]);
      }
    }
  }
  return edges;
}

// Build the network once at module load — seeded so it's stable across SSR.
const PARTICLES = generateParticles(62, 1337);
const EDGES = computeEdges(PARTICLES, 17, 2);

// Pick up to 4 match-tier particles to emit halo pulses + scoring popups.
// Each popup shows: big score + verdict tag + short reason phrase —
// mirrors what a real Vantage decision card would show, but in a glimpse.
const MATCH_PARTICLES = PARTICLES.filter((p) => p.tier === "match");
const PULSE_PAYLOADS: ReadonlyArray<{
  score: number;
  verdict: string;
  reason: string;
}> = [
  { score: 87, verdict: "建议投递", reason: "技术栈高度匹配" },
  { score: 72, verdict: "可投递", reason: "核心能力对口" },
  { score: 91, verdict: "强推", reason: "完美命中方向" },
  { score: 64, verdict: "谨慎评估", reason: "值得先深入了解" },
];
const SCORE_PULSES = MATCH_PARTICLES.slice(0, 4).map((p, i) => ({
  particle: p,
  ...PULSE_PAYLOADS[i],
  delay: i * 4.0, // spread across 16s cycle — one pulse every 4s
}));

export function LandingConstellation() {
  return (
    <div className="landing-constellation" aria-hidden="true">
      {/* Connection lines — SVG, stretched to container */}
      <svg
        className="landing-constellation__lines"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        {EDGES.map(([i, j], k) => {
          const a = PARTICLES[i];
          const b = PARTICLES[j];
          return (
            <line
              key={k}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              className="landing-constellation__line"
              style={{ animationDelay: `${(k * 0.17) % 7}s` }}
            />
          );
        })}
      </svg>

      {/* Particles — DOM divs, always circular */}
      {PARTICLES.map((p) => (
        <span
          key={p.id}
          className={`landing-constellation__dot landing-constellation__dot--${p.tier}`}
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            animationDelay: `${p.pulseDelay}s`,
          }}
        />
      ))}

      {/* Halo rings + three-phase popups.
          Each pulse cycles through:
            Phase 1: "收集信息" — scraping 某乎/某书/某博
            Phase 2: "正在评估" — computing score
            Phase 3: Result card — score + verdict + reason */}
      {SCORE_PULSES.map(({ particle, score, verdict, reason, delay }, i) => {
        const isNeutral = verdict === "谨慎评估";
        const commonDelay = `${delay + 0.2}s`;
        return (
          <div
            key={`pulse-${i}`}
            className="landing-constellation__pulse"
            style={{ left: `${particle.x}%`, top: `${particle.y}%` }}
          >
            <span
              className="landing-constellation__halo"
              style={{ animationDelay: `${delay}s` }}
            />

            {/* Phase 1 — collecting intel from social sources */}
            <div
              className="landing-constellation__phase landing-constellation__phase--collect"
              style={{ animationDelay: commonDelay }}
            >
              <div className="landing-constellation__phase-head">
                <span className="landing-constellation__phase-spinner" aria-hidden="true" />
                <span className="landing-constellation__phase-label">收集信息</span>
              </div>
              <span className="landing-constellation__phase-sources">
                某乎 · 某书 · 某博
              </span>
            </div>

            {/* Phase 2 — evaluating / computing */}
            <div
              className="landing-constellation__phase landing-constellation__phase--compute"
              style={{ animationDelay: commonDelay }}
            >
              <div className="landing-constellation__phase-head">
                <span className="landing-constellation__phase-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="landing-constellation__phase-label">正在评估</span>
              </div>
              <span className="landing-constellation__phase-sub">
                多维度综合打分中
              </span>
            </div>

            {/* Phase 3 — final result card */}
            <div
              className={`landing-constellation__phase landing-constellation__phase--result${
                isNeutral ? " is-neutral" : ""
              }`}
              style={{ animationDelay: commonDelay }}
            >
              <span className="landing-constellation__result-score">{score}</span>
              <div className="landing-constellation__result-body">
                <span className="landing-constellation__result-verdict">
                  {verdict}
                </span>
                <span className="landing-constellation__result-reason">
                  {reason}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
