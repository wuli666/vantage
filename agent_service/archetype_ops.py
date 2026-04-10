"""
Archetype operations via OpenAI-compatible LLM endpoint.

Supports any backend that speaks the OpenAI chat completions API:
  - DashScope (Qwen) — default, no extra setup
  - LiteLLM proxy → TensorRT-LLM / vLLM / local models
  - OpenAI / Azure OpenAI

Configuration via environment variables:
  OPENAI_API_KEY   — API key (falls back to DASHSCOPE_API_KEY for compat)
  OPENAI_BASE_URL  — endpoint URL (defaults to DashScope compatible endpoint)
  LLM_MODEL_FAST   — model for fast calls (default: qwen-turbo)
  LLM_MODEL_SMART  — model for reasoning calls (default: qwen-plus)
"""
import json
import os
from typing import Any

from openai import OpenAI

DASHSCOPE_BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1"
MODEL_FAST = os.environ.get("LLM_MODEL_FAST", "qwen-turbo")
MODEL_SMART = os.environ.get("LLM_MODEL_SMART", "qwen-plus")

_client: OpenAI | None = None


# ============================================================
# Tier-1 company detection — hardcoded list + fuzzy matching
# ============================================================

# 大厂 = 大家认知中的顶级互联网/科技公司。匹配时做子串匹配，所以只写简短名称。
TIER1_COMPANIES: dict[str, list[str]] = {
    # 中国一线互联网
    "ByteDance": ["字节跳动", "字节", "ByteDance", "抖音", "TikTok", "火山引擎", "Volcengine", "飞书"],
    "Tencent": ["腾讯", "Tencent", "微信", "QQ", "王者荣耀", "腾讯云", "TME"],
    "Alibaba": ["阿里巴巴", "阿里", "Alibaba", "淘宝", "天猫", "支付宝", "蚂蚁", "Ant Group", "阿里云", "钉钉", "饿了么", "菜鸟", "Lazada"],
    "Baidu": ["百度", "Baidu"],
    "Meituan": ["美团", "Meituan", "大众点评"],
    "JD": ["京东", "JD.com", "JD"],
    "NetEase": ["网易", "NetEase"],
    "PDD": ["拼多多", "PDD", "Pinduoduo", "Temu"],
    "Xiaomi": ["小米", "Xiaomi", "Redmi"],
    "Kuaishou": ["快手", "Kuaishou"],
    "Bilibili": ["哔哩哔哩", "bilibili", "Bilibili", "B站"],
    "Didi": ["滴滴", "Didi"],
    # 硬件 / 通信 / 半导体
    "Huawei": ["华为", "Huawei", "荣耀", "Honor"],
    "DJI": ["大疆", "DJI"],
    "BYD": ["比亚迪", "BYD"],
    "Xpeng": ["小鹏", "XPeng"],
    "Nio": ["蔚来", "NIO"],
    "LiAuto": ["理想汽车", "Li Auto"],
    # AI / 视觉
    "SenseTime": ["商汤", "SenseTime"],
    "Megvii": ["旷视", "Megvii", "Face++"],
    "Hikvision": ["海康威视", "Hikvision", "海康"],
    "Dahua": ["大华", "Dahua", "浙江大华", "华视"],
    "Horizon": ["地平线", "Horizon Robotics"],
    "Cambricon": ["寒武纪", "Cambricon"],
    # 美股科技
    "Google": ["Google", "谷歌"],
    "Microsoft": ["Microsoft", "微软"],
    "Meta": ["Meta", "Facebook", "Instagram"],
    "Amazon": ["Amazon", "亚马逊", "AWS"],
    "Apple": ["Apple", "苹果"],
    "Nvidia": ["Nvidia", "NVIDIA", "英伟达"],
    "OpenAI": ["OpenAI"],
    "Anthropic": ["Anthropic"],
}


def is_tier1_company(company_name: str) -> tuple[bool, str | None]:
    """
    Check if a company name matches any tier-1 company (fuzzy substring match).
    Returns (is_tier1, canonical_name).
    """
    if not company_name:
        return (False, None)

    name = company_name.strip()
    name_lower = name.lower()

    for canonical, aliases in TIER1_COMPANIES.items():
        for alias in aliases:
            if alias.lower() in name_lower or alias in name:
                return (True, canonical)

    return (False, None)


def _load_env_local() -> None:
    """Load DASHSCOPE_API_KEY from .env.local if not already set."""
    if os.environ.get("DASHSCOPE_API_KEY"):
        return
    env_file = os.path.join(os.getcwd(), ".env.local")
    if not os.path.exists(env_file):
        return
    with open(env_file, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def _get_client() -> OpenAI:
    """Lazy-init a shared OpenAI client. Reads env vars on first call."""
    global _client
    if _client is None:
        _load_env_local()
        api_key = (
            os.environ.get("OPENAI_API_KEY")
            or os.environ.get("DASHSCOPE_API_KEY")
        )
        base_url = os.environ.get("OPENAI_BASE_URL") or DASHSCOPE_BASE_URL
        if not api_key:
            raise RuntimeError(
                "OPENAI_API_KEY (or DASHSCOPE_API_KEY) not configured"
            )
        _client = OpenAI(api_key=api_key, base_url=base_url)
    return _client


def _call_qwen(
    system_prompt: str,
    user_content: str,
    *,
    model: str = MODEL_FAST,
    temperature: float = 0.1,
    max_input_chars: int = 20000,
    timeout: int = 180,
) -> dict[str, Any]:
    """Call the configured LLM endpoint (OpenAI-compatible) and parse JSON response."""
    client = _get_client()

    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content[:max_input_chars]},
        ],
        response_format={"type": "json_object"},
        temperature=temperature,
        timeout=timeout,
    )

    content = response.choices[0].message.content or ""
    if not content:
        raise RuntimeError("LLM returned empty content")

    try:
        return json.loads(content)
    except json.JSONDecodeError:
        raise RuntimeError(f"LLM returned invalid JSON: {content[:200]}")


# ============================================================
# generate_archetypes
# ============================================================

ARCHETYPE_PROMPT = """你是一个资深的职业定位分析师。基于用户的目标岗位和真实项目经历，为其识别 4 个最贴切的"职业原型 (Archetype)"。

一个职业原型是用户可以用一整套叙述去匹配的一类岗位方向，比如：
- "AI Agent 工程师"（Agentic / Automation / Workflow Orchestration）
- "LLM 后端开发"（API 服务 / RAG / 检索增强）
- "AI 平台工程"（LLMOps / 观测 / 部署流水线）
- "算法落地工程师"（模型训练 / 推理优化 / 端侧部署）

返回严格符合如下格式的 JSON：

{
  "archetypes": [
    {
      "id": "agent-engineer",
      "name": "AI Agent 工程师",
      "description": "用一两句话说清这个原型的核心定位",
      "keywords": ["agent", "workflow", "orchestration", "HITL", "tool use"],
      "strengths": ["基于项目经历提炼的 3-4 个能撑起这个原型的优势"],
      "story_angle": "如果面试这个原型的岗位，应该从什么角度讲自己的故事",
      "target_keywords": ["在用户的目标岗位列表里对应的关键词"]
    }
  ]
}

严格规则：
1. 必须返回恰好 4 个原型
2. id 用英文小写中划线分隔
3. keywords 是这个原型在 JD 里常见的关键词（用于后续匹配）
4. strengths 必须基于用户的真实项目，不要编造
5. 4 个原型之间要有明显区分，不要重复
6. 优先覆盖用户的目标岗位
7. 只返回 JSON，不要任何额外解释"""


def generate_archetypes(target_roles: list[str], projects: list[dict]) -> list[dict]:
    """Generate 4 career archetypes based on target roles + project experience."""
    user_content = f"""目标岗位：
{', '.join(target_roles) if target_roles else '未指定'}

项目经历：
{json.dumps(projects, ensure_ascii=False, indent=2)}"""

    result = _call_qwen(ARCHETYPE_PROMPT, user_content)
    archetypes = result.get("archetypes", [])
    if not isinstance(archetypes, list):
        raise RuntimeError("Qwen returned non-list archetypes")

    return archetypes[:4]


# ============================================================
# analyze_job: detect + rank + compose
# ============================================================

ANALYZE_PROMPT = """你是一个资深且挑剔的求职策略师。给定一个岗位的 JD、用户的 4 个职业原型、用户的项目库、以及该岗位的来源（search / recommend），你需要做**严格的、差异化的**评估。

## 你的任务

1. **原型匹配**：判断这个岗位最匹配用户的哪个原型（必须从 4 个里选，不能编造新的）
2. **项目排序**：从用户项目库中挑出最能支撑这个岗位的 top 3-4 个项目
3. **生成叙述**：针对此岗位量身写一个 headline / summary / self_introduction / opener
4. **严格打分**：给出一个 0-100 的整体匹配分

## 打分标准（必须差异化，不允许所有岗位都给同一个分）

| 分数段 | 含义 | 典型情况 |
|------|------|---------|
| 90-100 | 近乎完美匹配 | 技术栈 80%+ 重叠 + 行业对口 + 资深度匹配 + 来源是 CV 搜索 |
| 80-89  | 强匹配 | 核心技术栈匹配 + 岗位方向一致 + 有明确加分项 |
| 70-79  | 中上等匹配 | 主要能力对得上，但有 1-2 个明显缺口（行业/资深度/细分方向） |
| 60-69  | 中等匹配 | 能勉强讲故事，但需要较多"叙述转换" |
| 50-59  | 弱匹配 | 只有部分关键词重叠，核心能力对不上 |
| <50    | 差匹配 | 完全不相关或严重不符 |

**强制规则：**
- 你分析的每个岗位都必须获得**不同**的分数。不允许两个岗位同分。如果两个岗位看起来差不多，根据技能覆盖率、具体项目可用性、资深度更细粒度地拉开差距（至少差 2-3 分）。
- 评分时**必须**根据以下维度加权计算：
  - 技能栈重叠度（40%）：用户项目中的技术是否直接出现在 JD 要求里
  - 方向一致性（25%）：岗位的业务方向是否与用户的职业原型对齐
  - 资深度匹配（15%）：JD 要求的经验年限与用户项目复杂度
  - 来源权重（10%）：CV 搜索来源 +5，recommend 来源 0
  - 加分项（10%）：明确的业务亮点、福利、公司声誉
- 如果 JD 要求的核心技能用户完全没有（例如 iOS 开发要 Swift，但用户只有 Python），最高给 55 分，不允许给 70+。
- 如果 JD 方向完全错（例如飞控算法，但用户是 CV 工程师），最高给 45 分。

## 推荐策略

- `apply`：match_score >= 78 且没有致命缺口
- `review`：match_score 60-77，或者 >= 78 但有需要人工判断的点
- `skip`：match_score < 60

## 返回格式（严格 JSON，不要任何额外解释或 markdown）

{
  "matched_archetype_id": "agent-engineer",
  "match_score": 87,
  "recommendation": "apply",
  "score_breakdown": {
    "skill_overlap": 38,
    "direction_fit": 22,
    "seniority_fit": 12,
    "source_bonus": 5,
    "extras": 10
  },
  "reasons": ["3 条简短的、具体的正向理由，引用 JD 和项目"],
  "risk_points": ["2-3 条具体的风险或缺口"],
  "matched_skills": ["JD 和用户真正重叠的技能关键词"],
  "missing_signals": ["JD 要求但用户 CV 里缺失的"],
  "ranked_project_ids": ["按相关性排序的 top 3-4 个项目 id，必须是真实存在的"],
  "narrative": {
    "headline": "针对这个岗位的一句话定位",
    "summary": "3-4 句话的专业摘要，突出与岗位最相关的能力和成果",
    "self_introduction": "2-3 句话的自我介绍，口语化",
    "opener": "给 HR 的打招呼开场白，具体提到岗位和相关项目"
  }
}

严格规则：
1. ranked_project_ids 必须是用户项目库里真实存在的 id
2. score_breakdown 各项加起来必须等于 match_score
3. narrative 要具体，不要空话套话
4. 中文输出（除非 JD 本身是英文）
5. 只返回 JSON，不要任何解释"""


# ============================================================
# generate_persona — holistic candidate profile
# ============================================================

PERSONA_PROMPT = """你是一个资深的猎头和职业画像分析师。基于用户的基本信息、项目经历和求职偏好，
构建一份立体的候选人画像。这份画像会被后续的岗位匹配 Agent 反复使用，所以要准确、具体、可操作。

返回严格 JSON：

{
  "summary": "2-3 句话的候选人定位，像猎头向客户介绍人选时用的 elevator pitch",
  "graduation_year": 2023,
  "graduation_status": "in_school 或 fresh_graduate 或 already_graduated 三选一",
  "graduation_reason": "解释依据（教育时间 + 工作经历）",
  "years_of_experience": 2.5,
  "seniority": "应届 / 初级 / 中级 / 高级 / 资深 之一",
  "seniority_reason": "为什么判断为这个级别（项目复杂度、独立性、影响力）",
  "core_competencies": [
    "3-5 条核心能力，每条是一个具体的能力标签"
  ],
  "tech_stack": [
    {"name": "Python", "level": "精通/熟练/了解", "evidence": "在哪些项目用过"},
    {"name": "PyTorch", "level": "精通", "evidence": "..."}
  ],
  "domains": ["业务领域1", "业务领域2"],
  "strengths": [
    "3 条具体的优势，基于真实项目"
  ],
  "gaps": [
    "2-3 条明显的短板或需要补充的地方"
  ],
  "salary_baseline": {
    "min_k": 15,
    "max_k": 25,
    "reason": "基于级别、地域、技术栈给出市场合理区间"
  },
  "career_direction": "最适合的 1-2 个职业方向，具体到岗位类型",
  "red_flags_for_user": [
    "应该避免的岗位类型或公司特征"
  ],
  "green_flags_for_user": [
    "适合的岗位类型或公司特征"
  ]
}

## 毕业状态判断规则（非常重要）

- `in_school` — 教育时间还没结束，工作经验都是实习
- `fresh_graduate` — 毕业日期在 12 个月以内，正式工作经验 ≤ 1 年
- `already_graduated` — 毕业超过 12 个月，已有正式工作

graduation_year 从教育背景解析；如果是"2019.09—2023.06"格式，就是 2023。
years_of_experience 只算正式工作（不包含实习），没有就是 0。

## 严格规则

1. 所有字段必须基于用户提供的真实信息，不要编造
2. 如果信息不足，在 gaps 里如实说
3. salary_baseline 要考虑城市 + 级别 + 毕业状态（应届/在校薪资明显低于有经验者）
4. 只返回 JSON"""


def generate_persona(
    basic_info: dict,
    projects: list[dict],
    preferences: dict,
) -> dict:
    """
    Build a holistic candidate persona used by downstream batch analysis.
    Cached in data/candidate-persona.json.
    """
    user_content = f"""# 基本信息
{json.dumps(basic_info, ensure_ascii=False, indent=2)}

# 项目经历
{json.dumps(projects, ensure_ascii=False, indent=2)}

# 求职偏好
{json.dumps(preferences, ensure_ascii=False, indent=2)}"""

    return _call_qwen(
        PERSONA_PROMPT,
        user_content,
        model=MODEL_SMART,
        temperature=0.2,
        max_input_chars=15000,
    )


# ============================================================
# batch_analyze_jobs — sees all jobs at once, returns differentiated scores
# ============================================================

BATCH_ANALYZE_PROMPT = """你是一个资深的求职策略师。给定用户画像和一组候选岗位，你需要：

1. **先看大盘** — 提炼这组岗位的整体观察（薪资分布、技术栈趋势、机会质量）
2. **逐个评分** — 给每个岗位打综合分（0-100），严格差异化，不允许多个岗位同分
3. **推荐策略** — apply / review / skip

## 评分维度（权重视情况调整，总和 = 100）

| 维度 | 权重 | 说明 |
|------|------|------|
| 技术栈匹配 | 28 | 用户 tech_stack 与 JD skills 的实际重合度 |
| 薪资匹配 | 18 | JD salary 与 persona.salary_baseline 对比 |
| 要求匹配 | 15 | jobExperience / jobDegree 与用户级别 + 毕业状态 |
| **公司档次** | **12** | **is_tier1 = true 的大厂直接 +10~12；普通公司按 scale/stage 给 4-8** |
| HR 活跃度 | 10 | bossOnline + bossCert + bossTitle 的组合 |
| 通勤距离 | 9 | 岗位城市/区域与用户 residence 的距离（没有则给 5） |
| 方向一致性 | 8 | 岗位 domain 与用户 core_competencies 的对齐 |

## 强制规则

1. **差异化**：输出的岗位分数必须互不相同，至少相差 1 分
2. **严格分档**：
   - 90-100：近乎完美，立刻投递（大厂 + 方向对 + 薪资符合）
   - 80-89：强匹配，建议投
   - 65-79：中等，需要人工判断
   - 45-64：弱匹配，跳过
   - <45：不相关
3. **技术栈红线**：JD 核心技术栈用户完全没有 → 最高 55
4. **经验红线**：JD 要求的经验年限超出用户 3 年以上 → 最高 60

## 毕业状态过滤规则（硬性）

用户画像里的 `graduation_status` 决定如何处理校招/应届岗位：

- 如果 `graduation_status = already_graduated`（已毕业，有工作经验）：
  - 岗位 `is_campus = true` → **直接扣 25 分**，最高不超过 40 分
  - 岗位标题含"实习/校招/应届" → 同上
  - 这种岗位用户不能投，要明确 downvote
- 如果 `graduation_status = fresh_graduate`：
  - 岗位 `is_campus = true` → **+10 bonus**
  - 岗位要求 3+ 年经验 → 最高 55
- 如果 `graduation_status = in_school`：
  - 岗位 `is_campus = true` 或是实习 → **+15 bonus**
  - 岗位要求 1+ 年正式经验 → 最高 50

## 大厂加权规则（硬性）

- `is_tier1 = true` → 公司档次维度给满分（12），并在 reasons 里明确提到该公司
- 即使技术栈稍有不符，大厂也值得降低门槛（在一线大厂工作 3 年 > 普通公司 5 年）
- 大厂岗位整体分数 **至少比同方向的普通公司高 5 分**（用 company_quality 维度体现）

## 返回格式（严格 JSON）

{
  "market_observation": {
    "quality": "本批次整体质量 高/中/低 之一",
    "quality_reason": "一句话说明",
    "key_findings": [
      "2-4 条关键发现，每条一句话，重点不是流水账",
      "例：'4/6 岗位技术栈与用户错配（大模型方向 vs 边缘部署）'",
      "例：'仅 1 个杭州本地岗，通勤成本普遍高'"
    ],
    "top_picks": ["本批次最值得投的 1-3 个岗位 id（从 jobs 数组中）"],
    "red_flags": ["本批次需要避免的岗位特征"]
  },
  "salary_range": {"min_k": 15, "max_k": 40, "median_k": 25},
  "top_demanded_skills": ["按出现频率排序的前 5 个技术关键词"],
  "jobs": [
    {
      "id": "job 的 id",
      "score": 87,
      "dimensions": {
        "skill_fit": 25,
        "salary_fit": 16,
        "requirements_fit": 14,
        "company_quality": 12,
        "hr_activity": 9,
        "commute": 7,
        "direction_fit": 4
      },
      "is_tier1_company": true,
      "is_campus_job": false,
      "recommendation": "apply",
      "matched_skills": ["Python", "PyTorch"],
      "missing_signals": ["C++", "ROS"],
      "highlight": "一句话亮点：为什么值得投",
      "concern": "一句话担忧：需要注意什么",
      "commute_estimate": "同区/同城/跨市/跨省/未知"
    }
  ]
}

严格规则：
1. jobs 数组顺序按分数从高到低
2. dimensions 各项加起来 = score
3. 每个 id 必须和输入的 id 一一对应
4. 不允许任何两个 score 相同
5. 只返回 JSON"""


def _detect_campus_recruitment(job: dict) -> bool:
    """Detect if a job is a 校招/应届 (campus/fresh-grad-only) position."""
    title = (job.get("title") or "").lower()
    jd = (job.get("jdRaw") or "").lower()
    experience = ((job.get("structuredFields") or {}).get("experience") or "").lower()

    campus_signals = ["校招", "应届", "毕业生", "fresh graduate", "new grad", "在校", "实习", "intern", "training program"]

    for signal in campus_signals:
        if signal in title or signal in experience:
            return True
        # For JD, only count as campus if mentioned in first 500 chars (otherwise noisy)
        if signal in jd[:500]:
            return True

    return False


def _compress_job(job: dict) -> dict:
    """Compress a full job record into token-efficient fields for batch analysis."""
    structured = job.get("structuredFields") or {}
    company = job.get("company") or ""
    is_tier1, tier1_name = is_tier1_company(company)
    is_campus = _detect_campus_recruitment(job)

    return {
        "id": job.get("url") or job.get("id") or "",
        "title": job.get("title") or "",
        "company": company,
        "city": job.get("city") or "",
        "area": structured.get("area") or "",
        "salary": job.get("compensationText") or job.get("salary") or "",
        "experience": structured.get("experience") or "",
        "degree": structured.get("degree") or "",
        "skills": structured.get("skills") or [],
        "welfare": structured.get("welfare") or [],
        "bossOnline": structured.get("bossOnline"),
        "bossCert": structured.get("bossCert"),
        "bossTitle": structured.get("hrTitle") or "",
        "brandScale": structured.get("scale") or "",
        "brandStage": structured.get("stage") or "",
        "is_tier1": is_tier1,
        "tier1_name": tier1_name,
        "is_campus": is_campus,
        "source": job.get("source", "search"),
        "jd_excerpt": (job.get("jdRaw") or "")[:500],
    }


def batch_analyze_jobs(
    persona: dict,
    jobs: list[dict],
    residence: str | None = None,
    chunk_size: int = 6,
    on_chunk_done: Any = None,  # callable(done_count, total) -> None
    on_chunk_results: Any = None,  # callable(chunk_analyses: list[dict]) -> None
) -> dict:
    """
    Analyze a batch of jobs against the candidate persona.
    Splits large batches into chunks (Qwen-plus has context limits).
    Returns combined market observation + per-job scores.
    """
    all_job_results: list[dict] = []
    observations: list[dict] = []  # structured observations per chunk
    salary_ranges: list[dict] = []
    all_top_skills: list[str] = []
    total = len(jobs)

    for chunk_start in range(0, total, chunk_size):
        chunk = jobs[chunk_start : chunk_start + chunk_size]
        compressed = [_compress_job(j) for j in chunk]

        user_content = f"""# 用户画像
{json.dumps(persona, ensure_ascii=False, indent=2)}

# 用户居住地
{residence or "未提供"}

# 候选岗位 ({len(compressed)} 个, 本批次 {chunk_start + 1}-{chunk_start + len(compressed)} / {len(jobs)})
{json.dumps(compressed, ensure_ascii=False, indent=2)}"""

        result = _call_qwen(
            BATCH_ANALYZE_PROMPT,
            user_content,
            model=MODEL_SMART,
            temperature=0.3,
            max_input_chars=40000,
            timeout=240,
        )

        obs = result.get("market_observation")
        if obs:
            # Support both structured (dict) and legacy (string) shapes
            if isinstance(obs, dict):
                observations.append(obs)
            elif isinstance(obs, str):
                observations.append({"key_findings": [obs]})
        if result.get("salary_range"):
            salary_ranges.append(result["salary_range"])
        all_top_skills.extend(result.get("top_demanded_skills") or [])
        chunk_job_results = result.get("jobs") or []
        all_job_results.extend(chunk_job_results)

        if on_chunk_results:
            try:
                on_chunk_results(chunk_job_results)
            except Exception:
                pass

        if on_chunk_done:
            try:
                on_chunk_done(min(chunk_start + chunk_size, total), total)
            except Exception:
                pass

    # Aggregate across chunks
    def _agg_salary(ranges: list[dict]) -> dict:
        mins = [r.get("min_k") for r in ranges if r.get("min_k") is not None]
        maxs = [r.get("max_k") for r in ranges if r.get("max_k") is not None]
        meds = [r.get("median_k") for r in ranges if r.get("median_k") is not None]
        if not mins:
            return {}
        return {
            "min_k": min(mins),
            "max_k": max(maxs) if maxs else None,
            "median_k": sum(meds) // len(meds) if meds else None,
        }

    # Dedupe top skills preserving first-seen order
    seen_skills: set[str] = set()
    dedup_skills: list[str] = []
    for s in all_top_skills:
        if s and s not in seen_skills:
            seen_skills.add(s)
            dedup_skills.append(s)

    # Post-process with hard rules (don't trust the LLM alone)
    grad_status = persona.get("graduation_status", "")
    jobs_by_id = {_compress_job(j)["id"]: _compress_job(j) for j in jobs}

    for result in all_job_results:
        _apply_hard_rules(result, jobs_by_id.get(result.get("id")), grad_status)

    # Sort by adjusted score descending
    all_job_results.sort(key=lambda r: -(r.get("score") or 0))

    # Aggregate structured observations across chunks
    all_findings: list[str] = []
    all_red_flags: list[str] = []
    all_top_picks: list[str] = []
    qualities: list[str] = []

    for obs in observations:
        all_findings.extend(obs.get("key_findings") or [])
        all_red_flags.extend(obs.get("red_flags") or [])
        all_top_picks.extend(obs.get("top_picks") or [])
        q = obs.get("quality")
        if q:
            qualities.append(q)

    # Dedupe findings (first occurrence wins) and cap
    def _dedup(seq: list[str], cap: int) -> list[str]:
        seen: set[str] = set()
        out: list[str] = []
        for item in seq:
            key = item.strip()
            if key and key not in seen:
                seen.add(key)
                out.append(key)
                if len(out) >= cap:
                    break
        return out

    market_observation = {
        "quality": _most_common(qualities) or "未知",
        "key_findings": _dedup(all_findings, 6),
        "red_flags": _dedup(all_red_flags, 4),
        "top_picks": _dedup(all_top_picks, 5),
    }

    return {
        "market_observation": market_observation,
        "salary_range": _agg_salary(salary_ranges),
        "top_demanded_skills": dedup_skills[:10],
        "jobs": all_job_results,
    }


def _most_common(items: list[str]) -> str | None:
    if not items:
        return None
    counts: dict[str, int] = {}
    for it in items:
        counts[it] = counts.get(it, 0) + 1
    return max(counts.items(), key=lambda kv: kv[1])[0]


def _apply_hard_rules(
    result: dict, job_info: dict | None, grad_status: str
) -> None:
    """
    In-place post-process a single job's analysis result, applying hard rules
    that the LLM might not have enforced:
      - graduation mismatch → score ceiling
      - tier-1 company → score floor / bonus
    """
    if not job_info:
        return

    score = result.get("score")
    if not isinstance(score, (int, float)):
        return

    is_tier1 = job_info.get("is_tier1", False)
    is_campus = job_info.get("is_campus", False)
    adjustments: list[str] = []

    # Graduation-status rules
    if grad_status == "already_graduated" and is_campus:
        if score > 40:
            adjustments.append(f"grad_mismatch_campus: {int(score)} → 40")
            score = 40
        result["recommendation"] = "skip"
    elif grad_status == "fresh_graduate" and is_campus:
        score = min(100, score + 10)
        adjustments.append("fresh_graduate_campus_bonus: +10")
    elif grad_status == "in_school" and is_campus:
        score = min(100, score + 15)
        adjustments.append("in_school_campus_bonus: +15")

    # Tier-1 company rules
    if is_tier1:
        if score < 70:
            adjustments.append(f"tier1_floor: {int(score)} → 70")
            score = 70
        elif score < 90:
            adjustments.append("tier1_bonus: +5")
            score = min(100, score + 5)

    if adjustments:
        result["score"] = int(score)
        result["hard_rule_adjustments"] = adjustments
        # If we tier-1'd something up, upgrade the recommendation
        if is_tier1 and score >= 75 and result.get("recommendation") == "review":
            result["recommendation"] = "apply"


# ============================================================
# generate_narrative — per-job tailored story
# ============================================================

NARRATIVE_PROMPT = """你是一个资深的求职顾问。基于用户画像、某个具体岗位、以及前序的批量分析结果，
为这个岗位生成一份量身定制的"讲法" — **基础简历事实不变，只改叙述角度**。

## 核心原则

用户的项目是真实发生的事实（YOLO 部署成功了、RKNN 转换打通了、延迟从 180ms 降到 95ms），
事实不能改。但**讲故事的角度、突出点、前后顺序、用词**可以完全因岗位而异：

- 面试"边缘部署岗"时，该突出 RKNN/INT8 量化/帧率优化
- 面试"CV 算法岗"时，该突出 YOLO 模型选型/精度调优
- 面试"全栈平台岗"时，该突出 平台架构/多场景接入/服务化集成

返回严格 JSON：

{
  "headline": "针对这个岗位的一句话定位，包含用户的 core identity + 岗位的核心需求交点",
  "summary": "3-4 句话的专业摘要 — 突出与此岗位最相关的能力和量化成果。必须具体，不要 '有丰富经验' 这种空话。",
  "self_introduction": "2-3 句话的口语化自我介绍，HR 回复后用",
  "opener": "给 HR 的打招呼开场白，50-80 字。必须具体提到岗位名 + 1-2 个最相关的技术点或数字成果。",
  "tailored_projects": [
    {
      "id": "proj-1 (必须是真实存在的 id)",
      "original_title": "项目的原始标题",
      "tailored_title": "为这个岗位重写的标题 — 突出与 JD 相关的角度",
      "tailored_summary": "为这个岗位重写的 2-3 句描述。同一个项目事实，不同的叙述角度。突出 JD 要求的点。",
      "highlighted_outcomes": ["针对此岗位最有说服力的 2-3 个量化成果（来自项目原 outcomes）"]
    }
  ]
}

## 严格规则

1. tailored_projects 必须从传入的项目库里挑选 3-4 个最相关的
2. tailored_summary 必须**基于原项目事实**，不得编造新的项目细节或数字
3. highlighted_outcomes 必须是原项目 outcomes 里真实存在的，可以选子集和改词，不得编造
4. headline / summary / opener 中的数字必须与项目 outcomes 对得上
5. 中文输出（除非 JD 是英文）
6. 只返回 JSON"""


# ============================================================
# Skill Gap Advisor
# ============================================================

SKILL_GAP_PROMPT = """你是一个严苛但务实的技术面试教练。基于用户画像和一个具体岗位，判断用户要投这个岗位需要补什么技能。

## 输出要求

返回严格 JSON：

{
  "verdict": "ready | need_light_prep | need_serious_prep | not_worth",
  "verdict_reason": "一句话解释为什么",
  "must_learn": [
    {
      "skill": "具体技能名，例如 'CUDA kernel 优化'",
      "why": "JD 明确要求 / 岗位核心能力不可或缺",
      "time_estimate": "3 天 / 1 周 / 1 个月 / 3 个月 之一",
      "resources": ["具体的学习资源建议：书/课程/实操项目，2-3 条"]
    }
  ],
  "nice_to_learn": [
    {
      "skill": "建议补充的加分项",
      "why": "为什么这个会让你更有竞争力",
      "time_estimate": "同上"
    }
  ],
  "skip": [
    {
      "skill": "不建议短期补的（太深/太宽/性价比低）",
      "why": "为什么不值得短期投入"
    }
  ],
  "strong_points_to_emphasize": [
    "用户已有的、在这个岗位上最该突出的 2-3 个强项"
  ]
}

## 判断规则

- **must_learn**: JD 明确提到的核心技能，用户画像中完全没有的。最多 3 个。如果超过 3 个，说明不适合这个岗位，verdict 应该是 not_worth。
- **nice_to_learn**: JD 提到的次要技能，或行业相关的通用加分项。最多 3 个。
- **skip**: JD 提到但短期（< 3 个月）补不了的高壁垒技能（自研算法、深度论文方向、分布式系统设计等），说明理由。
- **strong_points_to_emphasize**: 从 persona 的 core_competencies / strengths 里挑 2-3 个对这个岗位最相关的。

## 时间估算规则

- 3 天：看文档 + 写 demo 就能上手
- 1 周：需要完整跑通一个小项目
- 1 个月：要深入理解 + 做一个有质量的项目
- 3 个月：需要系统学习 + 多个项目积累

## Verdict 规则

- `ready`: 几乎不用补，可以直接投
- `need_light_prep`: 补 1-2 个 3 天 - 1 周级别的东西就能投
- `need_serious_prep`: 要补至少 1 个月级别的东西，或者需要补多个技能
- `not_worth`: 差距太大，短期补不了，建议换岗位方向

只返回 JSON，不要任何解释。"""


# ============================================================
# Resume Advisor — actionable edit instructions
# ============================================================

RESUME_ADVICE_PROMPT = """你是一个资深的简历顾问。给定用户的简历（项目库 + persona）和一个目标岗位，
输出**具体、可执行**的简历修改建议。不是重写简历，而是告诉用户该怎么改。

## 输出要求

返回严格 JSON：

{
  "headline_advice": {
    "current": "当前 persona.summary 里的定位",
    "suggested": "针对此岗位的新 headline 建议（一句话，突出与 JD 最相关的身份）",
    "why": "为什么这么改"
  },
  "summary_keywords": {
    "must_add": ["必须出现在 summary 里的 2-4 个 JD 核心关键词"],
    "can_remove": ["可以删掉的与此岗位不相关的关键词（如果 persona 里有）"]
  },
  "project_ordering": [
    {
      "id": "项目 id",
      "title": "项目名",
      "suggested_position": "前置 / 保留 / 弱化",
      "why": "为什么"
    }
  ],
  "project_rewrites": [
    {
      "id": "项目 id",
      "tailored_title": "针对此岗位重写的项目标题",
      "tailored_summary": "2-3 句针对此岗位的项目描述，突出与 JD 相关的角度（事实不变，叙述角度变）",
      "emphasized_outcomes": ["最有说服力的 2-3 个量化结果（必须来自原项目 outcomes，可选子集+改写词）"],
      "why": "为什么这么讲对这个岗位更有杀伤力"
    }
  ],
  "opener_draft": "给 HR 的第一条招呼语 (50-80 字)，具体提到岗位名 + 1-2 个最相关项目 + 量化数字"
}

## 严格规则

1. `must_add` 关键词必须**真正来自 JD**，不得编造
2. `project_rewrites` 只挑 **3-4 个**最相关的项目
3. 所有数字必须来自原项目 outcomes，绝对不允许编造新数字
4. `suggested_position` 必须是"前置/保留/弱化"三选一
5. 中文输出
6. 只返回 JSON"""


def generate_resume_advice(
    persona: dict,
    job: dict,
    projects: list[dict],
) -> dict:
    """Generate structured resume modification advice for a specific job."""
    projects_compact = [
        {
            "id": p.get("id"),
            "title": p.get("title"),
            "summary": (p.get("summary") or "")[:500],
            "stack": p.get("stack", []),
            "outcomes": p.get("outcomes", []),
        }
        for p in projects
    ]

    user_content = f"""# 用户画像
{json.dumps({k: persona.get(k) for k in [
    "summary", "seniority", "core_competencies", "strengths"
]}, ensure_ascii=False, indent=2)}

# 用户项目库
{json.dumps(projects_compact, ensure_ascii=False, indent=2)}

# 目标岗位
标题: {job.get('title', '')}
公司: {job.get('company', '')}

## JD 正文
{(job.get('jdRaw') or '')[:3500]}"""

    return _call_qwen(
        RESUME_ADVICE_PROMPT,
        user_content,
        model=MODEL_SMART,
        temperature=0.3,
        max_input_chars=12000,
    )


def generate_skill_gap_advice(
    persona: dict,
    job: dict,
) -> dict:
    """Generate actionable skill gap advice for a specific job."""
    user_content = f"""# 用户画像（节选）
{json.dumps({k: persona.get(k) for k in [
    "summary", "seniority", "core_competencies", "tech_stack", "strengths", "gaps"
]}, ensure_ascii=False, indent=2)}

# 目标岗位
标题: {job.get('title', '')}
公司: {job.get('company', '')}
薪资: {job.get('compensationText', '')}
经验要求: {(job.get('structuredFields') or {}).get('experience', '')}
学历要求: {(job.get('structuredFields') or {}).get('degree', '')}
技能标签: {(job.get('structuredFields') or {}).get('skills', [])}

## JD 正文
{(job.get('jdRaw') or '')[:3500]}"""

    return _call_qwen(
        SKILL_GAP_PROMPT,
        user_content,
        model=MODEL_SMART,
        temperature=0.2,
        max_input_chars=10000,
    )


def generate_narrative(
    persona: dict,
    job: dict,
    analysis: dict,
    projects: list[dict],
) -> dict:
    """Generate a tailored narrative for a single high-priority job.
    The narrative includes project summaries rewritten for this specific JD."""
    # Compact project info for the prompt
    projects_compact = [
        {
            "id": p.get("id"),
            "title": p.get("title"),
            "summary": (p.get("summary") or "")[:500],
            "stack": p.get("stack", []),
            "outcomes": p.get("outcomes", []),
        }
        for p in projects
    ]

    user_content = f"""# 用户画像（节选）
{json.dumps({k: persona.get(k) for k in ["summary", "seniority", "core_competencies", "strengths"]}, ensure_ascii=False, indent=2)}

# 目标岗位
标题: {job.get('title', '')}
公司: {job.get('company', '')}
城市: {job.get('city', '')}
薪资: {job.get('compensationText', '')}

## JD 正文
{(job.get('jdRaw') or '')[:3500]}

# 前序分析
分数: {analysis.get('score', '?')}
亮点: {analysis.get('highlight', '')}
担忧: {analysis.get('concern', '')}
匹配技能: {analysis.get('matched_skills', [])}

# 用户的全部项目库（你要从中挑选 3-4 个）
{json.dumps(projects_compact, ensure_ascii=False, indent=2)}"""

    return _call_qwen(
        NARRATIVE_PROMPT,
        user_content,
        model=MODEL_SMART,  # Need reasoning for tailored rewrites
        temperature=0.4,
        max_input_chars=10000,
    )


def analyze_job(
    job: dict,
    archetypes: list[dict],
    projects: list[dict],
    source: str = "search",
) -> dict:
    """
    Detect archetype, rank projects, compose narrative for a single job.
    source: 'search' (CV-keyword based, higher weight) or 'recommend' (BOSS's own recs)
    """
    user_content = f"""# 岗位信息
标题: {job.get('title', '')}
公司: {job.get('company', '')}
城市: {job.get('city', '')}
薪资: {job.get('compensationText', '')}
来源: {source}  ← 'search' 表示基于用户简历关键词主动搜索（权重高），'recommend' 表示 BOSS 推荐（权重低）

JD:
{job.get('jdRaw', '')[:6000]}

# 用户的 4 个职业原型
{json.dumps(archetypes, ensure_ascii=False, indent=2)}

# 用户项目库
{json.dumps(projects, ensure_ascii=False, indent=2)}"""

    return _call_qwen(ANALYZE_PROMPT, user_content)
