import { describe, expect, it } from "vitest";
import { mapBossSearchJob } from "@/lib/boss/scan";

describe("mapBossSearchJob", () => {
  it("preserves detailed JD fields from boss-tools output", () => {
    const mapped = mapBossSearchJob({
      id: "sec-1",
      title: "AI应用后端工程师",
      company: "Demo AI",
      city: "上海",
      salary: "30-45K",
      labels: ["浦东", "B轮"],
      skills: ["Agent", "RAG"],
      experience: "3-5年",
      degree: "本科",
      area: "浦东",
      industry: "AI",
      scale: "100-499人",
      stage: "B轮",
      address: "张江",
      hrName: "张三",
      hrTitle: "技术总监",
      jd: "负责 Agent 平台和 RAG 系统",
    });

    expect(mapped.jdRaw).toContain("负责 Agent 平台和 RAG 系统");
    expect(mapped.structuredFields?.jd).toBe("负责 Agent 平台和 RAG 系统");
    expect(mapped.structuredFields?.stage).toBe("B轮");
    expect(mapped.structuredFields?.address).toBe("张江");
    expect(mapped.structuredFields?.hrName).toBe("张三");
    expect(mapped.structuredFields?.hrTitle).toBe("技术总监");
  });
});
