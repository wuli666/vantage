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
| **Self-Evolution** | Thumbs up/down feedback trains the system; persona auto-refreshes over time |
| **Platform Connections** | One-page login management for BOSS / 知乎 / 小红书 / 微博 |
| **Telegram Bot** | Mobile inbox — paste JDs / URLs / ask questions from anywhere |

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

## Telegram Bot — Mobile Inbox

Vantage includes a Telegram bot that lets you interact with the system from your phone. No need to open the dashboard — paste a JD on the bus, get analysis by the time you're at the office.

### What it does

- **Paste a BOSS URL** → auto-fetches the full JD via Playwright, runs analysis, replies with score + verdict + opener draft
- **Paste raw JD text** (≥ 200 chars, detects keywords like "岗位职责") → same analysis pipeline
- **Ask free-text questions** → routed through Qwen function calling with 3 tools:
  - `analyze_jd(text|url)` — analyze a new job
  - `get_company_intel(company)` — pull social media intel (某乎/某书/某博)
  - `get_agent_status()` — what's the pipeline doing right now
- **Auto-chains intel collection** after JD analysis if a company is detected
- **HTML formatted replies** with bold/code/links preserved (html.escape handles user content safely)

### Architecture

```
┌──────────────┐     ┌─────────────────┐     ┌─────────────────┐
│ Telegram App │────▶│  Telegram Bot    │────▶│  Qwen (tool     │
│ (你手机)      │     │  (python-         │     │   calling)       │
│              │◀────│   telegram-bot)  │◀────│   dispatcher    │
└──────────────┘     └────────┬────────┘     └────────┬────────┘
                              │                       │
                              ▼                       ▼
                     ┌─────────────────┐    ┌──────────────────┐
                     │  fetch_jd_url.py │    │  agent_service   │
                     │  (Playwright)   │    │  (analyze/intel) │
                     └─────────────────┘    └──────────────────┘
```

### Setup

```bash
# 1. Create a bot via @BotFather on Telegram, get the token
# 2. Add to .env.local
echo "TELEGRAM_BOT_TOKEN=your-bot-token" >> .env.local

# 3. Run the bot (separate process, runs alongside Next.js dev)
python3 scripts/telegram_bot.py
```

---

## Self-Evolution — The More You Use It, The Better It Gets

Vantage doesn't just score jobs — it **learns your preferences** over time through a 3-layer evolution system:

### Layer 1: Implicit Behavioral Signals (automatic)

Every action you take teaches the system:

| Your action | What Vantage learns | How it adapts |
|---|---|---|
| Skip a high-scoring job | "User doesn't want this type despite technical match" | Downweight similar jobs |
| Apply after seeing "建议投递" | "This score range + company type = user approves" | Reinforce similar patterns |
| Say "薪资太低" in Chat | "Salary floor is higher than configured" | Adjust persona.salary_baseline |
| Delete / ignore a job | "This direction is unwanted" | Add to negative keywords |

Signals are stored in `data/user-signals.json` and injected into the LLM context during analysis.

### Layer 2: Explicit Feedback (user-driven)

Every Decision Card has **thumbs up / thumbs down** buttons:

- **👍 合理** — "This assessment is accurate, I'd consider this job"
- **👎 不准** — "This is wrong" + optional reason input (e.g., "薪资太低", "方向不对")

Feedback is stored per-job and used as few-shot examples in the next batch analysis — the LLM literally sees "last time you scored job X at 85, but the user said it was wrong because Y, so adjust your criteria."

### Layer 3: Periodic Persona Refresh (automatic)

After accumulating 10+ feedback signals, Vantage auto-regenerates the candidate persona (`generate_persona()`), incorporating:
- Updated salary expectations from user corrections
- Refined role preferences from skip/apply patterns
- New skill emphasis from feedback reasons

The persona isn't static — it evolves with every interaction.

---

## NVIDIA TRT-LLM Deployment (Self-hosted Inference)

Vantage supports **self-hosted LLM inference** via NVIDIA TensorRT-LLM for maximum performance and privacy. No data leaves your infrastructure.

### Architecture

```
┌─────────────────────┐     ┌──────────────────────┐     ┌─────────────────┐
│  Vantage Frontend   │────▶│  LiteLLM Proxy       │────▶│  TensorRT-LLM   │
│  (Next.js)          │     │  (OpenAI-compatible)  │     │  (GPU Server)   │
│  OpenAI SDK calls   │     │  Model routing &      │     │  Qwen2.5-72B    │
│                     │     │  load balancing       │     │  AWQ INT4       │
└─────────────────────┘     └──────────────────────┘     └─────────────────┘
```

### Deployment Steps (Spark Server)

```bash
# 1. Pull the TRT-LLM container (NVIDIA NGC)
docker pull nvcr.io/nvidia/tritonserver:24.10-trtllm-python-py3

# 2. Download model weights (Qwen2.5-72B-Instruct-AWQ from HuggingFace)
huggingface-cli download Qwen/Qwen2.5-72B-Instruct-AWQ \
  --local-dir /data/models/qwen2.5-72b-awq

# 3. Convert checkpoint + build TensorRT engine
python3 convert_checkpoint.py \
  --model_dir /data/models/qwen2.5-72b-awq \
  --output_dir /data/engines/qwen2.5-72b-ckpt \
  --dtype float16 --quant_ckpt_path /data/models/qwen2.5-72b-awq

trtllm-build \
  --checkpoint_dir /data/engines/qwen2.5-72b-ckpt \
  --output_dir /data/engines/qwen2.5-72b-engine \
  --max_batch_size 8 \
  --max_input_len 4096 \
  --max_seq_len 8192

# 4. Launch serving (OpenAI-compatible endpoint)
trtllm-serve /data/engines/qwen2.5-72b-engine \
  --host 0.0.0.0 --port 8000

# 5. Front with LiteLLM for model routing
litellm --config litellm_config.yaml --port 4000
```

### Switch Vantage to Self-hosted

```env
# .env.local — one line change
OPENAI_API_KEY=dummy
OPENAI_BASE_URL=http://spark-server:4000/v1
```

### Key Technologies

| Component | Technology |
|---|---|
| **Inference Engine** | [NVIDIA TensorRT-LLM](https://github.com/NVIDIA/TensorRT-LLM) — optimized transformer inference with INT4/FP8 quantization |
| **Serving** | NVIDIA Triton Inference Server — production-grade model serving with dynamic batching |
| **Model** | Qwen2.5-72B-Instruct-AWQ — 72B parameter model with 4-bit quantization for single-GPU deployment |
| **Routing** | [LiteLLM](https://github.com/BerriAI/litellm) — unified OpenAI-compatible proxy supporting 100+ providers |
| **Quantization** | AWQ (Activation-aware Weight Quantization) — 4x memory reduction with <1% quality loss |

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
