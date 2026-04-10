"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Markdown from "markdown-to-jsx";

export type ChatJobSummary = {
  id: string;
  title: string;
  company: string;
  city?: string;
  score?: number;
  recommendation?: string;
  currentState: string;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ChatViewProps = {
  jobs: ChatJobSummary[];
  initialJobId: string;
};

const SUGGESTED_PROMPTS = [
  "这份 JD 里我最薄弱的技能是什么？怎么补？",
  "按这个 JD 改写我的简历摘要，强调哪些项目？",
  "我去面试可能会被问哪些技术题？帮我准备。",
  "这个岗位值不值得投？给我 go/no-go 判断和理由。",
  "帮我起草一条招呼语，直接能发给 HR。",
];

function scoreTier(score?: number) {
  if (score == null) return "unscored";
  if (score >= 80) return "high";
  if (score >= 60) return "medium";
  return "low";
}

export function ChatView({ jobs, initialJobId }: ChatViewProps) {
  const [jobId, setJobId] = useState(initialJobId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const currentJob = jobs.find((j) => j.id === jobId) ?? jobs[0];

  // Auto-scroll to bottom when new content arrives
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  // Reset conversation when switching JD
  function handleJobSwitch(nextId: string) {
    if (nextId === jobId) return;
    abortRef.current?.abort();
    setJobId(nextId);
    setMessages([]);
    setError(null);
    setInput("");
  }

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || streaming) return;

    setError(null);
    const userMsg: ChatMessage = { role: "user", content };
    const nextHistory = [...messages, userMsg];
    // Optimistically show user message + an empty assistant placeholder
    setMessages([...nextHistory, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, messages: nextHistory }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `请求失败 (${res.status})`);
      }
      if (!res.body) {
        throw new Error("响应没有 body");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        accumulated += chunk;
        setMessages([
          ...nextHistory,
          { role: "assistant", content: accumulated },
        ]);
      }

      // Final flush of any buffered bytes
      const tail = decoder.decode();
      if (tail) {
        accumulated += tail;
        setMessages([
          ...nextHistory,
          { role: "assistant", content: accumulated },
        ]);
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      const msg = err instanceof Error ? err.message : "未知错误";
      setError(msg);
      // Remove the empty assistant placeholder on error
      setMessages(nextHistory);
    } finally {
      setStreaming(false);
      abortRef.current = null;
      // Refocus input for rapid follow-ups
      textareaRef.current?.focus();
    }
  }

  function stop() {
    abortRef.current?.abort();
    setStreaming(false);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="chat-layout">
      {/* Sidebar: JD list */}
      <aside className="chat-sidebar">
        <div className="chat-sidebar__header">
          <Link href="/" className="chat-sidebar__back">
            ← Dashboard
          </Link>
          <p className="eyebrow" style={{ marginTop: 12 }}>
            Your Jobs
          </p>
          <p className="chat-sidebar__count">{jobs.length} 个岗位</p>
        </div>
        <div className="chat-sidebar__list">
          {jobs.map((job) => (
            <button
              key={job.id}
              className={`chat-job-item${job.id === jobId ? " is-active" : ""}`}
              onClick={() => handleJobSwitch(job.id)}
              type="button"
            >
              <div className="chat-job-item__top">
                <span className="chat-job-item__title">{job.title}</span>
                {job.score != null && (
                  <span
                    className={`chat-job-item__score chat-job-item__score--${scoreTier(job.score)}`}
                  >
                    {job.score}
                  </span>
                )}
              </div>
              <span className="chat-job-item__meta">
                {job.company}
                {job.city ? ` · ${job.city}` : ""}
              </span>
            </button>
          ))}
        </div>
      </aside>

      {/* Main chat area */}
      <main className="chat-main">
        <header className="chat-header">
          <p className="eyebrow">Ask About This Job</p>
          <h1 className="chat-header__title">{currentJob?.title}</h1>
          <p className="chat-header__meta">
            {currentJob?.company}
            {currentJob?.city ? ` · ${currentJob.city}` : ""}
            {currentJob?.score != null ? ` · Match ${currentJob.score}` : ""}
          </p>
        </header>

        <div className="chat-messages">
          {messages.length === 0 ? (
            <div className="chat-empty">
              <div className="chat-empty__hint">
                <p className="eyebrow">Start Here</p>
                <h2 className="chat-empty__title">
                  针对这个岗位，问我任何改进建议
                </h2>
                <p className="chat-empty__sub">
                  我会基于 JD 和你的简历画像给出具体可执行的答案。
                </p>
              </div>
              <div className="chat-suggestions">
                {SUGGESTED_PROMPTS.map((p, i) => (
                  <button
                    key={i}
                    className="chat-suggestion"
                    onClick={() => send(p)}
                    type="button"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="chat-messages__scroll">
              {messages.map((m, i) => (
                <div key={i} className={`chat-msg chat-msg--${m.role}`}>
                  <div className="chat-msg__avatar">
                    {m.role === "user" ? "You" : "AI"}
                  </div>
                  <div className="chat-msg__bubble">
                    {m.content ? (
                      m.role === "assistant" ? (
                        <div className="chat-md">
                          <Markdown
                            options={{
                              forceBlock: true,
                              overrides: {
                                // Prevent any raw HTML smuggled in LLM output.
                                script: { component: () => null },
                                iframe: { component: () => null },
                              },
                            }}
                          >
                            {m.content}
                          </Markdown>
                        </div>
                      ) : (
                        m.content
                      )
                    ) : (
                      <span className="chat-msg__typing">
                        <span />
                        <span />
                        <span />
                      </span>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <footer className="chat-input-bar">
          {error && <div className="chat-error">{error}</div>}
          <div className="chat-input-bar__row">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="针对当前岗位问我任何问题..."
              rows={1}
              className="chat-input"
              disabled={streaming}
            />
            {streaming ? (
              <button className="chat-send-btn" type="button" onClick={stop}>
                停止
              </button>
            ) : (
              <button
                className="chat-send-btn"
                type="button"
                onClick={() => send()}
                disabled={!input.trim()}
              >
                发送
              </button>
            )}
          </div>
          <p className="chat-input-bar__hint">
            Enter 发送 · Shift + Enter 换行
          </p>
        </footer>
      </main>
    </div>
  );
}
