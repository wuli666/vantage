import React from "react";
import { getJobList } from "@/lib/jobs/selectors";
import { JobList } from "@/components/jobs/job-list";

type PageProps = {
  searchParams: Promise<{ sort?: string; state?: string }>;
};

export default async function JobsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const sort = params.sort;
  const filter = params.state;
  const jobs = await getJobList({ sort, filter });

  return (
    <main className="workspace">
      <header className="workspace__header">
        <span className="eyebrow">All Positions</span>
        <h1>Jobs</h1>
      </header>
      <JobList jobs={jobs} />
    </main>
  );
}
