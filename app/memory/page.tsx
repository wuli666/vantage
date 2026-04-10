import React from "react";
import { loadLocalProjects } from "@/lib/jobs/local-store";
import { ProjectGrid } from "@/components/memory/project-grid";
import { ProjectForm } from "@/components/memory/project-form";

export default async function MemoryPage() {
  const projects = await loadLocalProjects();
  return (
    <main className="workspace">
      <header className="workspace__header">
        <span className="eyebrow">Candidate Memory</span>
        <h1>Project Portfolio</h1>
      </header>
      <ProjectGrid projects={projects} />
      <section style={{ marginTop: "24px" }}>
        <ProjectForm />
      </section>
    </main>
  );
}
