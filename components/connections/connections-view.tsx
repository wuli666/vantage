"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type PlatformStatus = {
  id: string;
  name: string;
  connected: boolean | null;
  user?: string;
  error?: string;
};

type StatusResponse = {
  platforms: PlatformStatus[];
  mediaCrawlerOnline: boolean;
};

const PLATFORM_META: Record<
  string,
  { icon: string; desc: string; color: string }
> = {
  boss: {
    icon: "B",
    desc: "BOSS 直聘岗位扫描 + 自动投递",
    color: "var(--state-discovered)",
  },
  zhihu: {
    icon: "Z",
    desc: "知乎公司评价 · 面试经验",
    color: "var(--skill-1)",
  },
  xhs: {
    icon: "X",
    desc: "小红书职场真实反馈",
    color: "var(--skill-6)",
  },
  wb: {
    icon: "W",
    desc: "微博舆情 · 公司动态",
    color: "var(--skill-2)",
  },
};

export function ConnectionsView() {
  const [platforms, setPlatforms] = useState<PlatformStatus[]>([]);
  const [mcOnline, setMcOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loginInProgress, setLoginInProgress] = useState<string | null>(null);
  const [loginMessage, setLoginMessage] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/connections/status");
      if (!res.ok) return;
      const data: StatusResponse = await res.json();
      setPlatforms(data.platforms);
      setMcOnline(data.mediaCrawlerOnline);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    // Re-check every 10s (login flows take time)
    const interval = setInterval(fetchStatus, 10_000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  async function handleLogin(platformId: string) {
    setLoginInProgress(platformId);
    setLoginMessage(null);
    try {
      const res = await fetch("/api/connections/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform: platformId }),
      });
      const data = await res.json();
      setLoginMessage(data.message || data.error || "已触发");

      // Poll status faster for a bit after triggering login
      setTimeout(fetchStatus, 5_000);
      setTimeout(fetchStatus, 15_000);
      setTimeout(fetchStatus, 30_000);
    } catch (e) {
      setLoginMessage(
        e instanceof Error ? e.message : "请求失败",
      );
    } finally {
      setLoginInProgress(null);
    }
  }

  return (
    <main className="workspace">
      <header className="workspace__header">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Link
            href="/"
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              letterSpacing: 2,
              color: "var(--focus-text-dim)",
              textDecoration: "none",
              textTransform: "uppercase",
            }}
          >
            ← Dashboard
          </Link>
        </div>
        <span className="eyebrow" style={{ marginTop: 16 }}>
          Platform Connections
        </span>
        <h1>数据源连接</h1>
        <p
          className="text--secondary"
          style={{ fontSize: 13, lineHeight: 1.7, maxWidth: 600, marginTop: 8 }}
        >
          Vantage 通过以下平台获取岗位信息和公司情报。首次使用需要逐一扫码登录。
        </p>
      </header>

      {/* MediaCrawler API status indicator */}
      <div className="conn-api-status">
        <span
          className={`conn-api-status__dot${mcOnline ? " is-online" : ""}`}
        />
        <span className="conn-api-status__label">
          MediaCrawler API {mcOnline ? "在线" : "离线"}
        </span>
        {!mcOnline && !loading && (
          <span className="conn-api-status__hint">
            知乎/小红书/微博需要 MediaCrawler 运行在 :8080
          </span>
        )}
      </div>

      {/* Platform cards */}
      <div className="conn-grid">
        {(loading ? Array.from({ length: 4 }, (_, i) => ({
          id: ["boss", "zhihu", "xhs", "wb"][i],
          name: ["BOSS 直聘", "知乎", "小红书", "微博"][i],
          connected: null,
        } as PlatformStatus)) : platforms).map((p) => {
          const meta = PLATFORM_META[p.id] || {
            icon: "?",
            desc: "",
            color: "var(--ink-tertiary)",
          };
          const isLoggingIn = loginInProgress === p.id;

          return (
            <div
              key={p.id}
              className={`conn-card${
                p.connected === true
                  ? " conn-card--connected"
                  : p.connected === false
                    ? " conn-card--disconnected"
                    : ""
              }`}
            >
              <div className="conn-card__header">
                <div
                  className="conn-card__icon"
                  style={{ borderColor: meta.color, color: meta.color }}
                >
                  {meta.icon}
                </div>
                <div className="conn-card__info">
                  <h3 className="conn-card__name">{p.name}</h3>
                  <p className="conn-card__desc">{meta.desc}</p>
                </div>
                <div className="conn-card__status">
                  {p.connected === true && (
                    <span className="conn-badge conn-badge--ok">已连接</span>
                  )}
                  {p.connected === false && (
                    <span className="conn-badge conn-badge--off">未连接</span>
                  )}
                  {p.connected === null && (
                    <span className="conn-badge conn-badge--unknown">
                      {loading ? "检测中" : "待登录"}
                    </span>
                  )}
                </div>
              </div>

              {p.user && (
                <p className="conn-card__user">{p.user}</p>
              )}

              {p.error && p.connected === false && (
                <p className="conn-card__error">{p.error}</p>
              )}

              <div className="conn-card__actions">
                <button
                  type="button"
                  className="conn-card__btn conn-card__btn--primary"
                  onClick={() => handleLogin(p.id)}
                  disabled={isLoggingIn}
                >
                  {isLoggingIn
                    ? "正在打开..."
                    : p.connected === true
                      ? "重新登录"
                      : "扫码登录"}
                </button>
                <button
                  type="button"
                  className="conn-card__btn"
                  onClick={fetchStatus}
                  disabled={loading}
                >
                  刷新状态
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Global login message */}
      {loginMessage && (
        <div className="conn-message">
          {loginMessage}
          <button
            type="button"
            className="conn-message__close"
            onClick={() => setLoginMessage(null)}
          >
            ×
          </button>
        </div>
      )}
    </main>
  );
}
