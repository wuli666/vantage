"use client";

import React, { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

/**
 * Minimal inline "add project" bar.
 *
 * Just a text input + button. User types a project name, hits Enter or
 * clicks +, a minimal project record is created. Details (summary, stack,
 * outcomes, etc.) can be filled in later on the project detail page.
 *
 * For power users: if the input contains a newline (paste from clipboard),
 * the first line becomes the title and the rest becomes the summary.
 */
export function ProjectForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || saving) return;

    setSaving(true);
    setError(null);

    // First line → title, rest → summary (supports paste of multi-line text).
    const [firstLine, ...rest] = trimmed.split("\n");
    const title = firstLine.trim();
    const summary = rest.join("\n").trim();

    try {
      const res = await fetch("/api/memory/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          summary: summary || "",
          context: "",
          stack: [],
          outcomes: [],
          metrics: [],
          tags: [],
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Request failed (${res.status})`);
      }

      setInput("");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="project-add-bar">
      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="输入项目名称，按 Enter 添加"
        className="project-add-bar__input"
        disabled={saving}
      />
      <button
        type="submit"
        className="project-add-bar__btn"
        disabled={!input.trim() || saving}
      >
        {saving ? "..." : "+"}
      </button>
      {error && (
        <p className="project-add-bar__error">{error}</p>
      )}
    </form>
  );
}
