import { db } from "@/lib/db";
import { loadLocalProjects } from "@/lib/jobs/local-store";

export async function rankProjectsForJob(job: { title: string; jdRaw: string }) {
  const projects = process.env.DATABASE_URL
    ? await db.candidateProject.findMany()
    : await loadLocalProjects();
  const terms = `${job.title} ${job.jdRaw}`.toLowerCase();

  return projects
    .map((project) => {
      const haystack = [
        project.title,
        project.summary,
        project.context,
        project.tags.join(" "),
        project.stack.join(" ")
      ]
        .join(" ")
        .toLowerCase();

      let score = 0;
      if (haystack.includes("agent") && terms.includes("agent")) score += 4;
      if (haystack.includes("rag") && terms.includes("rag")) score += 4;
      if (haystack.includes("workflow") && (terms.includes("workflow") || terms.includes("工作流"))) score += 3;
      if (haystack.includes("llm") && (terms.includes("ai") || terms.includes("模型"))) score += 2;

      return { project, score };
    })
    .sort((left, right) => right.score - left.score)
    .map((entry) => entry.project);
}
