"use client";

import React, { useEffect, useState } from "react";

/**
 * WelcomeDemoLoop — Mini product-tour hero visual for the welcome page.
 *
 * An 8-step auto-advancing loop that visualizes the Vantage workflow:
 *   0. reset       — everything faded out
 *   1. Filter      — scans candidate jobs, ✓/✗ marks appear per row
 *   2. JD import   — chosen job title + company fades in from above
 *   3. Score       — ring draws in, number counts up 0 → finalScore
 *   4. Skills      — matched skills pop in one by one (staggered)
 *   5. Rewrite     — resume bars slide in, shimmer sweeps across
 *   6. Intel       — social sources (某书/某博/某乎) collect posts, count up
 *   7. Decision    — verdict badge flips into view
 *
 * To customize the showcase content, edit DEMO_CONFIG below.
 * To tune pacing, edit STEP_DURATIONS_MS.
 */

const DEMO_CONFIG = {
  jobTitle: "资深后端工程师",
  company: "字节跳动",
  city: "上海",
  finalScore: 87,
  skills: ["Go", "Kubernetes", "gRPC", "PostgreSQL"],
  verdictIcon: "✓",
  verdictLabel: "建议投递",
} as const;

// Candidate JDs scanned in step 1 — the matching one should echo DEMO_CONFIG.jobTitle.
const FILTER_ROWS: ReadonlyArray<{ label: string; match: boolean }> = [
  { label: "后端开发 · 腾讯", match: false },
  { label: "Go 架构师 · 美团", match: false },
  { label: "资深后端工程师 · 字节跳动", match: true },
];

// Social sources scraped for company intel (step 6). Names are euphemized
// on purpose — no real platforms referenced.
const INTEL_SOURCES = ["某乎", "某书", "某博"] as const;

// Extracted thematic insights shown as sentiment-colored pills (step 6).
// Each theme is a dimension + short judgment distilled from the scraped posts.
type IntelTheme = { dim: string; judgment: string; tone: "pos" | "neg" };
const INTEL_THEMES: ReadonlyArray<IntelTheme> = [
  { dim: "产品", judgment: "创新度高", tone: "pos" },
  { dim: "技术", judgment: "栈先进", tone: "pos" },
  { dim: "团队", judgment: "氛围好", tone: "pos" },
  { dim: "加班", judgment: "略严重", tone: "neg" },
  { dim: "晋升", judgment: "偏慢", tone: "neg" },
];

// How long each step holds before advancing (ms). Index = step.
const STEP_DURATIONS_MS = [700, 1800, 1400, 1600, 1500, 1600, 1700, 1900] as const;

export function WelcomeDemoLoop() {
  const [step, setStep] = useState(0);
  const [displayScore, setDisplayScore] = useState(0);

  // Step advancer — single recursive setTimeout chain, cancel-safe.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    const advance = (current: number) => {
      if (cancelled) return;
      timer = setTimeout(() => {
        const next = (current + 1) % STEP_DURATIONS_MS.length;
        setStep(next);
        advance(next);
      }, STEP_DURATIONS_MS[current]);
    };

    advance(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  // Count-up tween — runs when step crosses the 3-threshold, resets otherwise.
  const showScore = step >= 3;
  useEffect(() => {
    if (!showScore) {
      setDisplayScore(0);
      return;
    }
    const start = performance.now();
    const duration = 1100;
    const target = DEMO_CONFIG.finalScore;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      setDisplayScore(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [showScore]);

  // SVG ring geometry
  const size = 104;
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = showScore
    ? circumference * (1 - DEMO_CONFIG.finalScore / 100)
    : circumference;

  return (
    <div className="demo-loop" data-step={step}>
      {/* Aurora backdrop — animated blurred color blobs */}
      <div className="demo-loop__aurora" aria-hidden="true">
        <span className="demo-loop__aurora-blob demo-loop__aurora-blob--a" />
        <span className="demo-loop__aurora-blob demo-loop__aurora-blob--b" />
        <span className="demo-loop__aurora-blob demo-loop__aurora-blob--c" />
      </div>

      {/* Main glass card */}
      <div className="demo-loop__card">
        {/* Top slot — filter list (step 1) OR JD header (step 2+) share this space */}
        <div className="demo-loop__slot-top">
          {/* 1. Info gathering + filtering */}
          <div className={`demo-loop__filter${step === 1 ? " is-in" : ""}`}>
            <p className="demo-loop__eyebrow">Job Filter</p>
            {FILTER_ROWS.map((row, i) => (
              <div
                key={row.label}
                className={`demo-loop__filter-row${row.match ? " is-match" : ""}`}
                style={{ transitionDelay: `${i * 160}ms` }}
              >
                <span className="demo-loop__filter-text">{row.label}</span>
                <span className="demo-loop__filter-mark">
                  {row.match ? "✓" : "✗"}
                </span>
              </div>
            ))}
          </div>

          {/* 2. JD import header */}
          <div className={`demo-loop__jd${step >= 2 ? " is-in" : ""}`}>
            <p className="demo-loop__eyebrow">Job Import</p>
            <h3 className="demo-loop__title">{DEMO_CONFIG.jobTitle}</h3>
            <p className="demo-loop__meta">
              {DEMO_CONFIG.company} · {DEMO_CONFIG.city}
            </p>
          </div>
        </div>

        {/* 3 + 4. Mid row: score ring on left, skill tags on right */}
        <div className="demo-loop__mid">
          <div className={`demo-loop__score${showScore ? " is-in" : ""}`}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="var(--border-strong)"
                strokeWidth="3"
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="url(#demoLoopGrad)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                style={{
                  transition: "stroke-dashoffset 1.1s var(--ease)",
                  filter: "drop-shadow(0 0 8px rgba(78, 202, 122, 0.4))",
                }}
              />
              <defs>
                <linearGradient id="demoLoopGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--score-high)" />
                  <stop offset="100%" stopColor="var(--skill-3)" />
                </linearGradient>
              </defs>
            </svg>
            <div className="demo-loop__score-center">
              <span className="demo-loop__score-num">{displayScore}</span>
              <span className="demo-loop__score-label">Match</span>
            </div>
          </div>

          <div className={`demo-loop__skills${step >= 4 ? " is-in" : ""}`}>
            {DEMO_CONFIG.skills.map((skill, i) => (
              <span
                key={skill}
                className="demo-loop__skill"
                style={{ transitionDelay: `${i * 110}ms` }}
              >
                {skill}
              </span>
            ))}
          </div>
        </div>

        {/* 5. Resume rewrite with shimmer sweep */}
        <div className={`demo-loop__resume${step >= 5 ? " is-in" : ""}`}>
          <p className="demo-loop__resume-label">Resume Rewrite</p>
          <div className="demo-loop__resume-bars">
            <span className="demo-loop__resume-bar" style={{ width: "82%" }} />
            <span className="demo-loop__resume-bar" style={{ width: "64%" }} />
            <span className="demo-loop__resume-bar" style={{ width: "74%" }} />
          </div>
        </div>

        {/* 6. Company intel — sentiment-coded themes extracted from social sources */}
        <div className={`demo-loop__intel${step >= 6 ? " is-in" : ""}`}>
          <div className="demo-loop__intel-head">
            <span className="demo-loop__intel-label">Company Intel</span>
            <span className="demo-loop__intel-sources">
              {INTEL_SOURCES.join(" · ")}
            </span>
          </div>
          <div className="demo-loop__intel-themes">
            {INTEL_THEMES.map((theme, i) => (
              <span
                key={theme.dim}
                className={`demo-loop__intel-theme demo-loop__intel-theme--${theme.tone}`}
                style={{ transitionDelay: `${i * 110}ms` }}
              >
                <span className="demo-loop__intel-theme-dim">{theme.dim}</span>
                <span className="demo-loop__intel-theme-sep">·</span>
                <span className="demo-loop__intel-theme-judgment">
                  {theme.judgment}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* 7. Verdict badge — flips into view */}
        <div className={`demo-loop__verdict${step >= 7 ? " is-in" : ""}`}>
          <span className="demo-loop__verdict-icon">{DEMO_CONFIG.verdictIcon}</span>
          <span className="demo-loop__verdict-label">{DEMO_CONFIG.verdictLabel}</span>
        </div>
      </div>
    </div>
  );
}
