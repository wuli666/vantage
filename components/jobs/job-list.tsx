import React from "react";
import type { DashboardJob } from "@/lib/types";
import { JobCard } from "@/components/jobs/job-card";

type JobListProps = {
  jobs: DashboardJob[];
};

export function JobList({ jobs }: JobListProps) {
  if (jobs.length === 0) {
    return <p style={{ opacity: 0.5 }}>No jobs found</p>;
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
        gap: "14px",
      }}
    >
      {jobs.map((job, index) => (
        <JobCard key={`${job.id}-${index}`} job={job} />
      ))}
    </div>
  );
}
