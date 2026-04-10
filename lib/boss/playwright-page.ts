export type BossPageState =
  | {
      kind: "ready";
    }
  | {
      kind: "blocked";
      reason: "security_verification" | "login_required";
      message: string;
    };

export function classifyBossPage(input: { url: string; bodyText: string }): BossPageState {
  const url = input.url.toLowerCase();
  const bodyText = input.bodyText;

  // URL-based security check detection (works even when body is empty during JS redirects)
  if (
    url.includes("security.html") ||
    url.includes("_security_check") ||
    url.includes("/passport/zp/security")
  ) {
    return {
      kind: "blocked",
      reason: "security_verification",
      message: "BOSS security verification triggered (URL match)",
    };
  }

  if (bodyText.includes("安全验证")) {
    return {
      kind: "blocked",
      reason: "security_verification",
      message: "BOSS security verification page detected",
    };
  }

  const loginSignals = [
    "登录BOSS直聘",
    "扫码登录",
    "密码登录",
    "登录/注册",
    "立即登录",
  ];

  if (
    url.includes("login.zhipin.com") ||
    url.includes("/web/user/") ||
    loginSignals.some((signal) => bodyText.includes(signal))
  ) {
    return {
      kind: "blocked",
      reason: "login_required",
      message: "BOSS login required before scanning",
    };
  }

  return { kind: "ready" };
}

export function shouldWaitForManualStep(input: {
  headed: boolean;
  keepOpen: boolean;
  state: BossPageState;
}) {
  return input.headed && input.keepOpen && input.state.kind === "blocked";
}

export function resolveInitialBossUrl(input: {
  searchUrl: string;
  headed: boolean;
  keepOpen: boolean;
}) {
  if (input.headed && input.keepOpen) {
    return "https://www.zhipin.com/";
  }

  return input.searchUrl;
}
