import { afterEach, describe, expect, it } from "vitest";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { PATCH } from "@/app/api/jobs/[id]/draft/route";

const dataDir = path.join(process.cwd(), "data");
const draftsPath = path.join(dataDir, "boss-drafts.json");

describe("job draft update API", () => {
  afterEach(async () => {
    await rm(draftsPath, { force: true });
  });

  it("updates a local draft before confirmation", async () => {
    await mkdir(dataDir, { recursive: true });
    await writeFile(
      draftsPath,
      JSON.stringify([
        {
          id: "draft-demo-ai-backend",
          jobId: "manual://job/demo-ai-backend",
          rewrittenHeadline: "旧标题",
          rewrittenSummary: "旧摘要",
          rewrittenProjects: [],
          selfIntroduction: "旧介绍",
          opener: "旧开场",
        },
      ]),
      "utf8",
    );

    const response = await PATCH(
      new Request("http://localhost", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          rewrittenHeadline: "新标题",
          rewrittenSummary: "新摘要",
          selfIntroduction: "新介绍",
          opener: "新开场",
        }),
      }),
      {
        params: Promise.resolve({ id: "manual://job/demo-ai-backend" }),
      },
    );

    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.draft.rewrittenHeadline).toBe("新标题");
    expect(payload.draft.opener).toBe("新开场");
  });
});
