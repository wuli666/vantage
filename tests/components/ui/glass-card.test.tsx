import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GlassCard } from "@/components/ui/glass-card";

describe("GlassCard", () => {
  it("renders children with the correct tier class", () => {
    render(<GlassCard tier="secondary"><p>Content</p></GlassCard>);
    expect(screen.getByText("Content")).toBeInTheDocument();
    const card = screen.getByText("Content").closest("section");
    expect(card?.className).toContain("glass--secondary");
  });

  it("applies focus tier class", () => {
    render(<GlassCard tier="focus"><p>Focus</p></GlassCard>);
    const card = screen.getByText("Focus").closest("section");
    expect(card?.className).toContain("glass--focus");
  });
});
