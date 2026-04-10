import React from "react";
import Link from "next/link";
import { VantageLanding } from "@/components/welcome/vantage-landing";
import { WelcomeDemoLoop } from "@/components/welcome/demo-loop";

export default function WelcomePage() {
  return (
    <div className="welcome">
      {/* Minimal top bar */}
      <header className="welcome__topbar">
        <span className="welcome__logo">Vantage</span>
        <Link href="/" className="welcome__enter">
          Enter →
        </Link>
      </header>

      {/* Full-viewport landing — first impression before scroll */}
      <VantageLanding />

      {/* Hero section */}
      <section className="welcome__hero">
        <div className="welcome__hero-content">
          <p className="welcome__tagline">Your career, curated.</p>
          <h1 className="welcome__headline">
            <span className="welcome__headline-line">不再海投。</span>
            <span className="welcome__headline-line">每一次出手，</span>
            <span className="welcome__headline-line welcome__headline-accent">都值得。</span>
          </h1>
          <p className="welcome__subtitle">
            AI 驱动的智能求职平台。精密评估每一个机会，<br />
            量身定制每一份简历，让你的每次投递都有的放矢。
          </p>
          <div className="welcome__cta-group">
            <Link href="/onboarding" className="welcome__cta-primary">
              开始投递
            </Link>
            <a href="#how" className="welcome__cta-secondary">
              了解更多
            </a>
          </div>
        </div>

        {/* Mini product demo loop — auto-advancing 6-step animation */}
        <WelcomeDemoLoop />
      </section>

      {/* How it works — three pillars */}
      <section className="welcome__pillars" id="how">
        <div className="welcome__pillar">
          <span className="welcome__pillar-number">01</span>
          <h3 className="welcome__pillar-title">Evaluate</h3>
          <p className="welcome__pillar-desc">
            每个岗位经过多维度评分 — 技能匹配、风险信号、薪资竞争力。不再凭感觉投递。
          </p>
        </div>
        <div className="welcome__pillar-divider" />
        <div className="welcome__pillar">
          <span className="welcome__pillar-number">02</span>
          <h3 className="welcome__pillar-title">Rewrite</h3>
          <p className="welcome__pillar-desc">
            基于你的真实项目经历，为每个岗位量身改写简历。千人千面，每份都是定制。
          </p>
        </div>
        <div className="welcome__pillar-divider" />
        <div className="welcome__pillar">
          <span className="welcome__pillar-number">03</span>
          <h3 className="welcome__pillar-title">Decide</h3>
          <p className="welcome__pillar-desc">
            所有数据汇聚成一个清晰的画面。你做的每一个决定，都有数据支撑。
          </p>
        </div>
      </section>

      {/* Stats bar */}
      <section className="welcome__stats">
        <div className="welcome__stat">
          <span className="welcome__stat-value">92</span>
          <span className="welcome__stat-label">最高匹配分</span>
        </div>
        <div className="welcome__stat">
          <span className="welcome__stat-value">7</span>
          <span className="welcome__stat-label">维度评估</span>
        </div>
        <div className="welcome__stat">
          <span className="welcome__stat-value">&lt;3s</span>
          <span className="welcome__stat-label">改写生成</span>
        </div>
        <div className="welcome__stat">
          <span className="welcome__stat-value">∞</span>
          <span className="welcome__stat-label">可定制项</span>
        </div>
      </section>

      {/* Footer */}
      <footer className="welcome__footer">
        <span>Vantage</span>
        <span className="welcome__footer-dim">·</span>
        <span className="welcome__footer-dim">AI-Powered Job Search</span>
      </footer>
    </div>
  );
}
