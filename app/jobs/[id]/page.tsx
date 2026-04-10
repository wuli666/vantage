import React from "react";
import { getJobDetail } from "@/lib/jobs/selectors";
import { JobDetailView } from "@/components/jobs/job-detail-view";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { job, draft } = await getJobDetail(decodeURIComponent(id));

  if (!job) {
    return (
      <main className="workspace">
        <section className="glass--secondary" style={{ padding: "2rem", textAlign: "center" }}>
          <p className="text--secondary">Job not found</p>
        </section>
      </main>
    );
  }

  return (
    <main className="workspace">
      <JobDetailView job={job} draft={draft} />
    </main>
  );
}
