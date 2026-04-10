<p align="center">
  <img src="docs/screenshots/readme_welcome_landing.png" alt="Vantage" width="800">
</p>

<h1 align="center">Vantage</h1>
<p align="center"><strong>AI Job Decision Copilot</strong></p>

<p align="center">
  <em>Your career, curated.</em><br>
  <em>不再海投。每一次出手，都值得。</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js_15-000?style=flat&logo=next.js&logoColor=white" alt="Next.js">
  <img src="https://img.shields.io/badge/React_19-61DAFB?style=flat&logo=react&logoColor=black" alt="React">
  <img src="https://img.shields.io/badge/OpenAI_SDK-412991?style=flat&logo=openai&logoColor=white" alt="OpenAI">
  <img src="https://img.shields.io/badge/Playwright-2EAD33?style=flat&logo=playwright&logoColor=white" alt="Playwright">
  <img src="https://img.shields.io/badge/Python-3776AB?style=flat&logo=python&logoColor=white" alt="Python">
  <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT">
</p>

---

## What is Vantage

Vantage helps you **decide which jobs to apply to** — not spray-and-pray. It scans BOSS Zhipin, scores every opening against your profile, analyzes skill gaps, rewrites your resume per-JD, gathers company intel from social media, and gives you a clear verdict: **Apply / Review / Skip**.

It's a decision advisor, not an auto-apply bot.

---

## Screenshots

### Landing — Particle Constellation + Live Scoring

Animated particle network as background. Green dots represent matched opportunities; each pulses through a 3-phase sequence: **收集信息 → 正在评估 → 建议投递**, showing the decision pipeline in real-time.

<p align="center">
  <img src="docs/screenshots/readme_welcome_pulse.png" alt="Landing with scoring pulse" width="800">
</p>

### Hero — Product Demo Loop

8-step looping card: Filter → Import → Score → Skills → Rewrite → Company Intel → Decide. Pure CSS animation, no JS framework.

<p align="center">
  <img src="docs/screenshots/readme_welcome_hero.png" alt="Demo loop" width="800">
</p>

### Dashboard — Bento Grid

Focus card, score ring, job queue, market insights with per-finding cards, skill demand heatmap. Agent banner with live radar indicator and countdown to next auto-scan.

<p align="center">
  <img src="docs/screenshots/readme_dashboard.png" alt="Dashboard" width="800">
</p>

### Chat — JD-Specific AI Advisor

GPT-style conversation grounded in a specific JD + your resume persona. Streaming responses, full markdown rendering (tables, code, headers, lists). Pick any job from the sidebar.

<p align="center">
  <img src="docs/screenshots/readme_chat.png" alt="Chat" width="800">
</p>

### Memory — Project Portfolio

Lightweight project management with inline add bar. Projects feed into the AI's understanding for better scoring and tailored advice.

<p align="center">
  <img src="docs/screenshots/readme_memory.png" alt="Memory" width="800">
</p>

---

## Features

| Feature | Description |
|---|---|
| **Smart Scanning** | BOSS Zhipin via CLI + Playwright fallback, auto-enriches JD details |
| **7-Dimension Scoring** | Skill match, salary, commute, risk signals — powered by Qwen |
| **Skill Gap Advisor** | Per-JD: what to learn, time estimate, what to skip |
| **Resume Advisor** | Tailored headline, project rewrites, keyword injection, opener draft |
| **Company Intel** | Scrapes 知乎/小红书/微博 (via MediaCrawler), LLM summarization with confidence + red/green flags |
| **Decision Card** | One-glance verdict with reasoning |
| **AI Chat** | Streaming conversation anchored to specific JD + persona |
| **Auto Apply** | Headless Playwright: sends custom opener on BOSS (headless by default) |
| **30-min Auto Monitor** | Background scan every 30 min, rolling window of top 40 jobs |
| **Streaming UI** | Jobs appear one-by-one as scanned; scores fill in chunk-by-chunk |

---

## Architecture

```
┌─────────────────────────────────────────────┐
│              Next.js 15 + React 19          │
│  Dashboard · Chat · Jobs · Memory · Welcome │
└─────────────────┬───────────────────────────┘
                  │ API Routes
     ┌────────────┼────────────┐
     │            │            │
┌────▼────┐ ┌────▼────┐ ┌─────▼─────┐
│ OpenAI  │ │  BOSS   │ │  Media-   │
│ SDK     │ │  CLI    │ │  Crawler  │
│ (LLM)  │ │ (HTTP)  │ │ (FastAPI) │
└────┬────┘ └─────────┘ └───────────┘
     │
     ▼ Configurable backend:
  DashScope (default)
  LiteLLM + TRT-LLM
  vLLM / Ollama / OpenAI
```

### Tech Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 15, React 19, custom dark glassmorphism design system |
| LLM | OpenAI SDK (Python + TS), backend-agnostic via `OPENAI_BASE_URL` |
| Scanning | kabi-boss-cli (HTTP), Playwright (headless Chrome fallback) |
| Company Intel | MediaCrawler (zhihu + xiaohongshu + weibo), Qwen summarization |
| Chat | Server-streamed text, markdown-to-jsx rendering |
| Data | JSON file store (boss-jobs, boss-drafts, market-insights, candidate-persona) |

---

## Getting Started

### Prerequisites

- Node.js 18+
- Python 3.11+ with `openai`, `playwright` packages
- BOSS Zhipin account
- DashScope API key (or any OpenAI-compatible endpoint)

### Install

```bash
git clone https://github.com/<your-username>/vantage.git
cd vantage
npm install
pip install openai playwright kabi-boss-cli
npx playwright install chromium
```

### Configure

```bash
cp .env.example .env.local
```

```env
# Required: LLM backend
OPENAI_API_KEY=sk-your-dashscope-key
# Optional: switch to self-hosted (LiteLLM, TRT-LLM, vLLM, Ollama)
# OPENAI_BASE_URL=http://your-server:4000/v1
# LLM_MODEL_FAST=qwen-turbo
# LLM_MODEL_SMART=qwen-plus
```

### Run

```bash
npm run dev
```

Open http://localhost:3000

---

## LLM Backend Options

Vantage calls any OpenAI-compatible endpoint. Switch with one env var:

| Backend | Config |
|---|---|
| **DashScope (Qwen)** | Default — just set `OPENAI_API_KEY` |
| **LiteLLM + TRT-LLM** | `OPENAI_BASE_URL=http://spark:4000/v1` |
| **vLLM** | `OPENAI_BASE_URL=http://host:8000/v1` |
| **Ollama** | `OPENAI_BASE_URL=http://localhost:11434/v1` |
| **OpenAI** | `OPENAI_BASE_URL=https://api.openai.com/v1` |

---

## Design Philosophy

**Decision advisor, not auto-apply bot.** Every feature feeds into one question: *"Should I apply, and how?"*

**Single Agent + Tool Calling.** No intent classification layer. One LLM call with function definitions decides what to do.

**Stream everything.** Jobs appear as scanned. Scores fill in as analyzed. Chat tokens stream as generated. No batch-wait spinners.

**40-job rolling window.** Low-scoring jobs get evicted as new ones arrive. Dashboard stays focused.

---

## Project Structure

```
app/                      Next.js pages (dashboard, chat, jobs, memory, welcome)
components/               React components (welcome, dashboard, jobs, chat, ui)
agent_service/            Python: LLM ops, BOSS tools, company intel, Qwen calls
scripts/                  Standalone: agent loop, telegram bot, apply, login, scan
lib/                      Shared TS: selectors, types, chat prompts, model calls
data/                     Runtime JSON store (gitignored)
docs/screenshots/         README screenshots
```

---

## License

MIT
