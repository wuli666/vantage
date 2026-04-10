import React from "react";
import Link from "next/link";
import { getJobList } from "@/lib/jobs/selectors";
import { ChatView } from "@/components/chat/chat-view";

type ChatPageProps = {
  searchParams?: Promise<{ job?: string }>;
};

export default async function ChatPage(props: ChatPageProps) {
  const searchParams = props.searchParams ? await props.searchParams : undefined;
  const jobs = await getJobList({ sort: "score" });

  if (jobs.length === 0) {
    return (
      <main className="workspace">
        <section className="glass--secondary" style={{ textAlign: "center", padding: "48px 24px" }}>
          <p className="eyebrow">Chat</p>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, margin: "8px 0 12px" }}>
            暂无岗位可对话
          </h1>
          <p className="text--secondary" style={{ marginBottom: 20 }}>
            先去 <Link href="/jobs" style={{ color: "var(--score-high)" }}>/jobs</Link>{" "}
            导入或扫描一批岗位，再回来这里针对具体 JD 提问。
          </p>
        </section>
      </main>
    );
  }

  // Prefer ?job= query param; fall back to the top-scoring job.
  const initialJobId =
    (searchParams?.job && jobs.find((j) => j.id === searchParams.job)?.id) ??
    jobs[0].id;

  // Strip heavy fields for the sidebar — only what the client needs to render.
  const slimJobs = jobs.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    city: j.city,
    score: j.score,
    recommendation: j.recommendation,
    currentState: j.currentState,
  }));

  return <ChatView jobs={slimJobs} initialJobId={initialJobId} />;
}
