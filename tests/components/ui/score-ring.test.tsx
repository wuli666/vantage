import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScoreRing } from "@/components/ui/score-ring";

describe("ScoreRing", () => {
  it("displays the score number", () => {
    render(<ScoreRing score={92} />);
    expect(screen.getByText("92")).toBeInTheDocument();
  });

  it("renders an SVG circle", () => {
    const { container } = render(<ScoreRing score={75} />);
    expect(container.querySelector("svg")).toBeInTheDocument();
    expect(container.querySelectorAll("circle")).toHaveLength(2);
  });
});
