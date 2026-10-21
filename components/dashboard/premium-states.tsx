"use client";

import type { ReactNode } from "react";
import { AlertCircle, Send, X, LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function DashboardEmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="dashboard-empty-state">
      <span className="dashboard-empty-icon">
        <Icon className="h-6 w-6" />
      </span>
      <p className="mt-4 text-sm font-semibold text-sidebar-foreground">{title}</p>
      {description && (
        <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-sidebar-foreground/55">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DashboardAlert({
  tone = "error",
  title,
  description,
  onDismiss,
}: {
  tone?: "error" | "success";
  title: string;
  description?: string;
  onDismiss?: () => void;
}) {

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`${
        tone === "success" ? "dashboard-alert-success" : "dashboard-alert-error"
      } flex items-start justify-between gap-3`}
    >
      <div className="flex gap-2.5">
        {tone === "success" ? (
          <span aria-hidden className="mt-0.5 w-[3px] shrink-0 self-stretch rounded-full bg-current opacity-40" />
        ) : (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold">{title}</p>
          {description && <p className="mt-0.5 text-sm leading-6 opacity-80">{description}</p>}
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded-lg p-0.5 hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0"
          aria-label="Dismiss alert"
        >
          <X className="h-4 w-4 text-current" />
        </button>
      )}
    </div>
  );
}

export function DashboardSuccessPanel({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="dashboard-success-panel">
      <span className="dashboard-success-icon">
        <Send className="h-6 w-6" />
      </span>
      <p className="mt-4 text-lg font-semibold tracking-[-0.02em] text-sidebar-foreground">
        {title}
      </p>
      {description && (
        <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-sidebar-foreground/58">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button
          type="button"
          onClick={onAction}
          className="mt-5 h-11 rounded-2xl bg-sidebar-primary px-5 text-white"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

