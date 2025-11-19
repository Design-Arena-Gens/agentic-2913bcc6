"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "outline" | "success" | "warning";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants: Record<NonNullable<BadgeProps["variant"]>, string> = {
    default: "bg-accent/15 text-accent-foreground ring-1 ring-accent/40",
    outline: "border border-border text-muted-foreground",
    success: "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/40",
    warning: "bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/40"
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium uppercase tracking-wide",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
