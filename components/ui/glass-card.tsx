import React, { type ReactNode } from "react";

type GlassCardProps = {
  tier: "focus" | "secondary" | "tertiary";
  className?: string;
  children: ReactNode;
};

export function GlassCard({ tier, className, children }: GlassCardProps) {
  const classes = [`glass--${tier}`, className].filter(Boolean).join(" ");
  return <section className={classes}>{children}</section>;
}
