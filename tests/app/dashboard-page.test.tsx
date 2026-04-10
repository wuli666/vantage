import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  redirect: vi.fn(),
}));

vi.mock("@/lib/jobs/local-store", async () => {
  const actual = await vi.importActual<object>("@/lib/jobs/local-store");
  return {
    ...actual,
    loadLocalProjects: vi.fn().mockResolvedValue([
      { id: "p1", title: "Test", summary: "", context: "", stack: [], outcomes: [], metrics: [], tags: [] },
    ]),
  };
});

vi.mock("@/lib/jobs/selectors", () => ({
  getDashboardData: vi.fn().mockResolvedValue({
    jobs: [
      {
        id: "j1",
        title: "AI Engineer",
        company: "ByteDance",
        currentState: "scored",
        jdRaw: "",
        score: 92,
        matchedSkills: ["Agent"],
        recommendation: "apply",
      },
    ],
    selectedJob: {
      id: "j1",
      title: "AI Engineer",
      company: "ByteDance",
      currentState: "scored",
      jdRaw: "",
      score: 92,
      matchedSkills: ["Agent"],
      recommendation: "apply",
    },
    latestDraft: {
      jobId: "j1",
      rewrittenHeadline: "AI方向候选人",
      rewrittenSummary: "聚焦 Agent 能力",
    },
    memoryProjects: [],
  }),
}));

import DashboardPage from "@/app/(dashboard)/page";

describe("DashboardPage", () => {
  it("renders the bento grid with job data", async () => {
    const page = await DashboardPage({});
    render(page);
    expect(screen.getAllByText("AI Engineer")).toHaveLength(2);
    expect(screen.getAllByText("92")).toHaveLength(3);
    expect(screen.getByText("AI方向候选人")).toBeInTheDocument();
  });

  it("renders empty state when no job is selected", async () => {
    const { getDashboardData } = await import("@/lib/jobs/selectors");
    (getDashboardData as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      jobs: [],
      selectedJob: null,
      latestDraft: null,
      memoryProjects: [],
    });

    const page = await DashboardPage({});
    render(page);
    expect(screen.getByText("Select a job to see details")).toBeInTheDocument();
    expect(screen.getByText("No draft generated yet")).toBeInTheDocument();
  });
});
