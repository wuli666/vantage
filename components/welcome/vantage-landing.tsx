import React from "react";
import { LandingConstellation } from "@/components/welcome/landing-constellation";

/**
 * VantageLanding — Full-viewport hero shown before the main welcome content.
 *
 * Layered composition (back → front):
 *   1. Aurora blobs (soft color glow)
 *   2. Grid overlay (depth)
 *   3. LandingConstellation (particle network with scoring halos — theme)
 *   4. Vantage wordmark + tagline (dominant foreground)
 *   5. Scroll hint (bottom)
 */
export function VantageLanding() {
  const letters = "Vantage".split("");

  return (
    <section className="vantage-landing">
      {/* Ambient aurora backdrop */}
      <div className="vantage-landing__aurora" aria-hidden="true">
        <span className="vantage-landing__blob vantage-landing__blob--a" />
        <span className="vantage-landing__blob vantage-landing__blob--b" />
        <span className="vantage-landing__blob vantage-landing__blob--c" />
      </div>

      {/* Grid overlay for depth */}
      <div className="vantage-landing__grid" aria-hidden="true" />

      {/* Constellation background — particle network + scoring theme */}
      <LandingConstellation />

      {/* Center content */}
      <div className="vantage-landing__inner">
        <p className="vantage-landing__eyebrow">AI Job Decision Copilot</p>
        <h1 className="vantage-landing__wordmark" aria-label="Vantage">
          {letters.map((letter, i) => (
            <span
              key={`${letter}-${i}`}
              className="vantage-landing__letter"
              style={{ animationDelay: `${i * 95}ms` }}
            >
              {letter}
            </span>
          ))}
        </h1>
        <p className="vantage-landing__tagline">Your career, curated.</p>
      </div>

      {/* Scroll hint */}
      <div className="vantage-landing__scroll-hint" aria-hidden="true">
        <span className="vantage-landing__scroll-label">SCROLL</span>
        <span className="vantage-landing__scroll-chevron">↓</span>
      </div>
    </section>
  );
}
