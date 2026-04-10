import type { NextRequest } from "next/server";
import { getJobDetail } from "@/lib/jobs/selectors";
import { loadCandidatePersona } from "@/lib/jobs/insights-store";
import { buildChatSystemPrompt } from "@/lib/chat/system-prompt";

export const runtime = "nodejs";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatRequestBody = {
  jobId: string;
  messages: ChatMessage[];
};

/**
 * POST /api/chat
 *
 * Body: { jobId, messages }
 * Response: streamed plain text (text/plain), each chunk is a delta to append
 * to the assistant message on the client.
 *
 * Upstream: Qwen-plus via DashScope OpenAI-compatible endpoint with stream:true.
 * We parse the SSE chunks server-side and forward only the `content` deltas
 * so the client doesn't need an SSE parser.
 */
export async function POST(req: NextRequest) {
  let body: ChatRequestBody;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid json body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const { jobId, messages } = body;
  if (!jobId || !Array.isArray(messages) || messages.length === 0) {
    return new Response(
      JSON.stringify({ error: "jobId and non-empty messages are required" }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const apiKey =
    process.env.OPENAI_API_KEY || process.env.DASHSCOPE_API_KEY;
  const baseUrl =
    process.env.OPENAI_BASE_URL ||
    "https://dashscope.aliyuncs.com/compatible-mode/v1";
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "OPENAI_API_KEY or DASHSCOPE_API_KEY not configured" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  // Gather JD + persona + draft context
  const { job, draft } = await getJobDetail(jobId);
  if (!job) {
    return new Response(JSON.stringify({ error: "job not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }
  const persona = await loadCandidatePersona();
  const systemPrompt = buildChatSystemPrompt(job, persona, draft);

  // Sanitize history: keep only role + content, cap length
  const history = messages
    .slice(-20)
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content }));

  const upstream = await fetch(
    `${baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "qwen-plus",
        stream: true,
        temperature: 0.5,
        messages: [{ role: "system", content: systemPrompt }, ...history],
      }),
    },
  );

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => "");
    return new Response(
      JSON.stringify({
        error: `upstream failed (${upstream.status}): ${errText.slice(0, 200)}`,
      }),
      { status: 502, headers: { "Content-Type": "application/json" } },
    );
  }

  // Parse SSE → forward only content deltas as plain text chunks.
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstream.body!.getReader();
      let buffer = "";

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? ""; // keep the last (possibly incomplete) line

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (data === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const chunk = JSON.parse(data);
              const delta: string | undefined =
                chunk?.choices?.[0]?.delta?.content;
              if (delta) {
                controller.enqueue(encoder.encode(delta));
              }
            } catch {
              // Ignore malformed chunks — SSE stream may have keep-alives.
            }
          }
        }
        controller.close();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        controller.enqueue(encoder.encode(`\n\n[流式中断：${msg}]`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
