import { describe, expect, test } from "vitest";
import {
  classifyBossPage,
  resolveInitialBossUrl,
  shouldWaitForManualStep,
} from "@/lib/boss/playwright-page";

describe("classifyBossPage", () => {
  test("detects security verification pages", () => {
    expect(
      classifyBossPage({
        url: "https://www.zhipin.com/web/geek/job",
        bodyText: "安全验证\n请完成验证后继续访问",
      }),
    ).toEqual({
      kind: "blocked",
      reason: "security_verification",
      message: "BOSS security verification page detected",
    });
  });

  test("detects login-required pages", () => {
    expect(
      classifyBossPage({
        url: "https://login.zhipin.com/web/user/?ka=header-login",
        bodyText: "登录BOSS直聘\n扫码登录更安全",
      }),
    ).toEqual({
      kind: "blocked",
      reason: "login_required",
      message: "BOSS login required before scanning",
    });
  });
});

describe("shouldWaitForManualStep", () => {
  test("waits in headed keep-open mode for blocked pages", () => {
    expect(
      shouldWaitForManualStep({
        headed: true,
        keepOpen: true,
        state: {
          kind: "blocked",
          reason: "login_required",
          message: "BOSS login required before scanning",
        },
      }),
    ).toBe(true);
  });

  test("does not wait in background scan mode", () => {
    expect(
      shouldWaitForManualStep({
        headed: false,
        keepOpen: true,
        state: {
          kind: "blocked",
          reason: "login_required",
          message: "BOSS login required before scanning",
        },
      }),
    ).toBe(false);
  });
});

describe("resolveInitialBossUrl", () => {
  test("uses the homepage for headed manual setup flow", () => {
    expect(
      resolveInitialBossUrl({
        searchUrl: "https://www.zhipin.com/web/geek/job?query=%E5%90%8E%E7%AB%AF&city=101020100",
        headed: true,
        keepOpen: true,
      }),
    ).toBe("https://www.zhipin.com/");
  });

  test("uses the search url for normal scans", () => {
    expect(
      resolveInitialBossUrl({
        searchUrl: "https://www.zhipin.com/web/geek/job?query=%E5%90%8E%E7%AB%AF&city=101020100",
        headed: false,
        keepOpen: false,
      }),
    ).toBe("https://www.zhipin.com/web/geek/job?query=%E5%90%8E%E7%AB%AF&city=101020100");
  });
});
