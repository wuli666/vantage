import React from "react";
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { QueuePreview } from "@/components/dashboard/queue-preview";

afterEach(cleanup);

describe("QueuePreview", () => {
  it("renders up to 5 jobs as compact rows", () => {
    const jobs = Array.from({ length: 7 }, (_, i) => ({
      id: `j${i}`, title: `Job ${i}`, company: `Co ${i}`,
      currentState: "discovered", jdRaw: "",
    }));
    render(<QueuePreview jobs={jobs} />);
    expect(screen.getByText("Job 0")).toBeInTheDocument();
    expect(screen.getByText("Job 4")).toBeInTheDocument();
    expect(screen.queryByText("Job 5")).not.toBeInTheDocument();
  });

  it("links to /jobs", () => {
    render(<QueuePreview jobs={[]} />);
    expect(screen.getByRole("link", { name: /all jobs/i })).toHaveAttribute("href", "/jobs");
  });
});
