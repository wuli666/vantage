/**
 * Structured resume extraction via Qwen (DashScope OpenAI-compatible endpoint).
 * Input: raw markdown/text from MinerU
 * Output: { basicInfo, projects } ready for the onboarding wizard.
 */

export type ExtractedBasicInfo = {
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  education?: string;
  targetRoles?: string[];
};

export type ExtractedProject = {
  title: string;
  summary: string;
  context: string;
  stack: string[];
  outcomes: string[];
};

export type StructuredResume = {
  basicInfo: ExtractedBasicInfo;
  projects: ExtractedProject[];
};

const SYSTEM_PROMPT = `你是一个专业的简历解析助手。用户会提供一份简历的原始文本（可能包含 Markdown 标记、图片引用、格式噪声），你需要从中提取结构化信息。

返回的 JSON 必须严格符合以下格式：

{
  "basicInfo": {
    "name": "候选人姓名",
    "email": "邮箱（如果有）",
    "phone": "电话（如果有）",
    "city": "现居城市（如果有）",
    "education": "最高学历 / 学校 / 专业（如果有）",
    "targetRoles": ["目标岗位1", "目标岗位2"]
  },
  "projects": [
    {
      "title": "项目名称（不要包含序号、冒号、括号说明）",
      "summary": "项目的核心描述：做了什么、怎么做的、解决了什么问题。2-4句话。",
      "context": "业务场景或项目背景，比如 '企业级 SaaS'、'C端电商'、'科研论文复现'",
      "stack": ["具体的技术栈", "框架", "工具"],
      "outcomes": ["量化成果1", "量化成果2"]
    }
  ]
}

重要规则：
1. 只提取真正的"项目经历"或"工作经历中的项目"，不要把"教育背景"、"专业技能"、"个人评价"、"证书"等当作项目
2. 如果简历没有明确的项目经历，返回空数组 []
3. projects 数组最多 8 个
4. 每个项目的 stack 只包含具体的技术名称（如 Python、PyTorch、Docker），不要包含模糊描述
5. outcomes 优先提取带数字的量化成果（效率提升X%、准确率X%、QPS、处理量等）
6. basicInfo 的字段如果简历里没有就不返回该字段（不要返回空字符串）
7. 严格返回 JSON，不要任何多余的解释或 markdown 代码块标记`;

export async function extractResumeStructure(rawText: string): Promise<StructuredResume> {
  const apiKey =
    process.env.OPENAI_API_KEY || process.env.DASHSCOPE_API_KEY;
  const baseUrl =
    process.env.OPENAI_BASE_URL ||
    "https://dashscope.aliyuncs.com/compatible-mode/v1";
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY or DASHSCOPE_API_KEY not configured");
  }

  const response = await fetch(
    `${baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "qwen-turbo",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: rawText.slice(0, 20000) },
        ],
        response_format: { type: "json_object" },
        temperature: 0.1,
      }),
    },
  );

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Qwen API failed (${response.status}): ${errorBody.slice(0, 200)}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("Qwen returned empty response");
  }

  try {
    const parsed = JSON.parse(content);
    return {
      basicInfo: parsed.basicInfo ?? {},
      projects: Array.isArray(parsed.projects) ? parsed.projects.slice(0, 8) : [],
    };
  } catch {
    throw new Error("Qwen returned invalid JSON");
  }
}
