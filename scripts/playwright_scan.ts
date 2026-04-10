import {
  classifyBossPage,
  resolveInitialBossUrl,
} from "@/lib/boss/playwright-page";
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stderr as output } from "node:process";

type JobCard = {
  id: string;
  title: string;
  company: string;
  city: string;
  salary: string;
};

type ScanResult =
  | {
      status: "completed";
      jobs: JobCard[];
    }
  | {
      status: "blocked";
      reason: string;
      message: string;
      jobs: JobCard[];
    };

function getArg(flag: string) {
  const index = process.argv.indexOf(flag);
  if (index === -1) {
    return null;
  }

  return process.argv[index + 1] ?? null;
}

function hasFlag(flag: string) {
  return process.argv.includes(flag);
}

function buildSearchUrl(keyword: string, city: string) {
  const encodedKeyword = encodeURIComponent(keyword);
  const cityCode = /^\d+$/.test(city)
    ? city
    : process.env.BOSS_CITY_CODE || "101020100";
  return `https://www.zhipin.com/web/geek/job?query=${encodedKeyword}&city=${cityCode}`;
}

function resolveProfileDir() {
  const configured = process.env.PLAYWRIGHT_BOSS_PROFILE_DIR;
  if (configured) {
    return configured;
  }

  return path.join(process.cwd(), ".playwright", "boss-profile");
}

function artifactPath(filename: string) {
  return path.join(process.cwd(), "output", "playwright", filename);
}

async function waitForEnter(message: string) {
  const rl = readline.createInterface({ input, output });
  try {
    await rl.question(`${message}\n按回车继续...\n`);
  } finally {
    rl.close();
  }
}

async function inspectPage(page: import("playwright").Page) {
  const url = page.url();
  const bodyText = await page.locator("body").innerText().catch(() => "");
  const state = classifyBossPage({ url, bodyText });
  return { url, bodyText, state };
}

async function run(): Promise<ScanResult> {
  const keyword = getArg("--keyword") || "后端";
  const city = getArg("--city") || process.env.BOSS_SEARCH_CITY || "上海";
  const headed = hasFlag("--headed") || process.env.PLAYWRIGHT_HEADLESS === "0";
  const keepOpen = hasFlag("--keep-open");
  const profileDir = resolveProfileDir();
  const searchUrl = buildSearchUrl(keyword, city);
  const initialUrl = resolveInitialBossUrl({ searchUrl, headed, keepOpen });

  mkdirSync(profileDir, { recursive: true });
  mkdirSync(path.dirname(artifactPath("boss-scan-blocked.png")), { recursive: true });

  const context = await chromium.launchPersistentContext(profileDir, {
    channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL || "chrome",
    headless: !headed,
    viewport: { width: 1440, height: 1024 },
  });

  try {
    const page = context.pages()[0] ?? (await context.newPage());
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) {
        process.stderr.write(`[nav] ${frame.url()}\n`);
      }
    });

    await page.goto(initialUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForTimeout(2_000);

    let inspection = await inspectPage(page);

    if (headed && keepOpen) {
      await waitForEnter(
        "请在打开的浏览器里完成 BOSS 登录或安全验证，完成后回到终端继续",
      );
      await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
      await page.waitForTimeout(1_000);
      inspection = await inspectPage(page);
    }

    if (inspection.state.kind === "blocked") {
      await page.screenshot({
        path: artifactPath("boss-scan-blocked.png"),
        fullPage: true,
      });
      return {
        status: "blocked",
        reason: inspection.state.reason,
        message: inspection.state.message,
        jobs: [],
      };
    }

    const jobs = await page.evaluate(() => {
      const cards = Array.from(
        document.querySelectorAll(
          'li, .job-card-wrapper, .search-job-result, .job-card-box, .job-list-box li, .card-area',
        ),
      );

      return cards
        .map((card) => {
          const anchor = card.querySelector<HTMLAnchorElement>(
            'a[href*="job_detail"], a[href*="/job_detail/"]',
          );
          if (!anchor) {
            return null;
          }

          const text = (card.textContent || "").trim();
          const lines = text
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean);

          return {
            id: anchor.href || anchor.getAttribute("href") || "",
            title: lines[0] || anchor.textContent?.trim() || "",
            company: lines[1] || "",
            city:
              lines.find((line) =>
                /北京|上海|深圳|杭州|广州|苏州|成都|武汉|西安|南京/.test(line),
              ) || "",
            salary: lines.find((line) => /K|薪|元\/天|万/.test(line)) || "",
          };
        })
        .filter((job): job is JobCard => Boolean(job?.title))
        .slice(0, 20);
    });

    return {
      status: "completed",
      jobs,
    };
  } finally {
    await context.close();
  }
}

run()
  .then((result) => {
    process.stdout.write(`${JSON.stringify(result)}\n`);
  })
  .catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
