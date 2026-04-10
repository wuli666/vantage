import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FocusCard } from "@/components/dashboard/focus-card";

describe("FocusCard", () => {
  it("renders job info with dark glass treatment", () => {
    render(
      <FocusCard job={{
        id: "j1", title: "AI Engineer", company: "ByteDance",
        city: "Shanghai", compensationText: "50-80K", currentState: "scored",
        jdRaw: "", score: 92, matchedSkills: ["Agent", "RAG"],
        recommendation: "apply",
      }} />
    );
    expect(screen.getByText("AI Engineer")).toBeInTheDocument();
    expect(screen.getByText(/ByteDance/)).toBeInTheDocument();
    expect(screen.getByText("92")).toBeInTheDocument();
    const card = screen.getByText("AI Engineer").closest("section");
    expect(card?.className).toContain("glass--focus");
  });

  it("shows placeholder when no job selected", () => {
    render(<FocusCard job={null} />);
    expect(screen.getByText(/select a job/i)).toBeInTheDocument();
  });
});
