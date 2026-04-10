import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { JobList } from "@/components/jobs/job-list";

describe("JobList", () => {
  it("renders job cards", () => {
    const jobs = [
      { id: "j1", title: "Engineer", company: "A", currentState: "scored", jdRaw: "", score: 90 },
      { id: "j2", title: "Manager", company: "B", currentState: "discovered", jdRaw: "", score: 70 },
    ];
    render(<JobList jobs={jobs} />);
    expect(screen.getByText("Engineer")).toBeInTheDocument();
    expect(screen.getByText("Manager")).toBeInTheDocument();
    expect(screen.getByText("90")).toBeInTheDocument();
  });

  it("renders empty state when no jobs", () => {
    render(<JobList jobs={[]} />);
    expect(screen.getByText("No jobs found")).toBeInTheDocument();
  });
});
