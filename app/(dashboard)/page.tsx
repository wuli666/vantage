import React from "react";
import { redirect } from "next/navigation";
import { FocusCard } from "@/components/dashboard/focus-card";
import { ScoreRing } from "@/components/ui/score-ring";
import { QueuePreview } from "@/components/dashboard/queue-preview";
import { DraftPreview } from "@/components/dashboard/draft-preview";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { GlassCard } from "@/components/ui/glass-card";
import { AgentBanner } from "@/components/dashboard/agent-banner";
import { MarketInsightsCard } from "@/components/dashboard/market-insights";
import { getDashboardData } from "@/lib/jobs/selectors";
import { loadLocalProjects } from "@/lib/jobs/local-store";
import {
  loadCandidatePersona,
  loadMarketInsights,
} from "@/lib/jobs/insights-store";

export default async function DashboardPage(props: {
  searchParams?: Promise<{ job?: string }>;
}) {
  // First-time visitors: no projects saved → redirect to welcome
  const projects = await loadLocalProjects();
  if (projects.length === 0) {
    redirect("/welcome");
  }

  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const [data, insights, persona] = await Promise.all([
    getDashboardData(searchParams?.job),
    loadMarketInsights(),
    loadCandidatePersona(),
  ]);

  return (
    <main className="workspace">
      <AgentBanner />
      <section className="bento-grid">
        <div className="bento-grid__hero">
          <FocusCard job={data.selectedJob} />
        </div>
        <div className="bento-grid__score">
          <GlassCard tier="secondary">
            <ScoreRing score={data.selectedJob?.score ?? 0} size={100} />
            <span className="eyebrow" style={{ textAlign: "center", display: "block", marginTop: "8px" }}>Match</span>
          </GlassCard>
        </div>
        <div className="bento-grid__queue">
          <QueuePreview jobs={data.jobs} />
        </div>
        <div className="bento-grid__draft">
          <DraftPreview draft={data.latestDraft} />
        </div>
        <div className="bento-grid__actions">
          <QuickActions job={data.selectedJob ? { id: data.selectedJob.id, currentState: data.selectedJob.currentState } : null} />
        </div>
      </section>

      {(insights || persona) && (
        <section style={{ marginTop: "24px" }}>
          <MarketInsightsCard
            insights={insights}
            persona={persona}
            jobs={data.jobs}
          />
        </section>
      )}
    </main>
  );
}
