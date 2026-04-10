import React from "react";

export default async function TasksPage() {
  return (
    <main className="workspace">
      <header className="workspace__header">
        <span className="eyebrow">Background Jobs</span>
        <h1>Task Runs</h1>
      </header>
      <section className="glass--tertiary" style={{ padding: "2rem", textAlign: "center" }}>
        <p className="text--secondary">
          Background orchestration logs will appear here.
        </p>
      </section>
    </main>
  );
}
