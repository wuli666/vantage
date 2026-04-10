import { db } from "@/lib/db";

async function main() {
  await db.candidateProfile.upsert({
    where: { id: "demo-profile" },
    update: {},
    create: {
      id: "demo-profile",
      displayName: "Demo Candidate",
      targetRoles: ["后端工程师", "AI应用工程师"],
      preferredCities: ["上海", "杭州"],
      stylePreferences: { tone: "direct", bias: "technical" },
      constraints: { forbidClaims: ["虚构带团队人数"] }
    }
  });

  const existing = await db.candidateProject.count();
  if (existing === 0) {
    await db.candidateProject.createMany({
      data: [
        {
          title: "Agent workflow platform",
          summary: "Built an internal agent harness for workflow orchestration.",
          context: "Internal tooling",
          stack: ["TypeScript", "Postgres", "LLM"],
          outcomes: ["Reduced manual ops"],
          metrics: ["50% faster triage"],
          tags: ["agent", "workflow", "llm"]
        },
        {
          title: "RAG knowledge assistant",
          summary: "Built retrieval and ranking pipeline for internal search.",
          context: "Knowledge systems",
          stack: ["Python", "pgvector", "FastAPI"],
          outcomes: ["Improved answer grounding"],
          metrics: ["Top-3 retrieval precision up 18%"],
          tags: ["rag", "retrieval", "vector"]
        }
      ]
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
