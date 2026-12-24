import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AlertTriangle, Loader2, type LucideIcon } from "lucide-react";

/** Shared loading state (small inline or full card). */
export const LoadingState = ({
  label = "Loading...",
  className,
  fullPage = false,
}: {
  label?: string;
  className?: string;
  fullPage?: boolean;
}) =>
  fullPage ? (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background text-foreground">
      <Loader2 className="size-7 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground" role="status">
        {label}
      </p>
    </div>
  ) : (
    <div className={cn("flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground", className)} role="status">
      <Loader2 className="size-4 animate-spin text-primary" />
      <span>{label}</span>
    </div>
  );

/** Shared error state with a clear message and one optional action. */
export const ErrorState = ({
  title = "Something went wrong",
  message,
  actionLabel,
  onAction,
  className,
}: {
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) => (
  <div className={cn("flex flex-col items-center justify-center gap-3 px-4 py-10 text-center", className)} role="alert">
    <span className="flex size-11 items-center justify-center rounded-2xl bg-red-500/10 text-red-400">
      <AlertTriangle className="size-5" />
    </span>
    <h2 className="font-display text-lg font-semibold text-foreground">{title}</h2>
    {message ? <p className="max-w-sm text-sm text-muted-foreground">{message}</p> : null}
    {actionLabel && onAction ? (
      <Button variant="secondary" size="sm" onClick={onAction} className="mt-1 rounded-full">
        {actionLabel}
      </Button>
    ) : null}
  </div>
);

/** Shared empty state for queues, lists, and panels. */
export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) => (
  <div className={cn("flex flex-col items-center justify-center gap-2 px-4 py-8 text-center", className)}>
    <span className="flex size-11 items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.03] text-muted-foreground">
      <Icon className="size-5" />
    </span>
    <h3 className="text-sm font-medium text-foreground">{title}</h3>
    {description ? <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">{description}</p> : null}
    {action ? <div className="mt-2">{action}</div> : null}
  </div>
);

/** Small status dot + label used for sync, connection, and device states. */
export const StatusDot = ({
  tone = "neutral",
  pulse = false,
  className,
}: {
  tone?: "success" | "warning" | "danger" | "primary" | "neutral";
  pulse?: boolean;
  className?: string;
}) => {
  const color = {
    success: "bg-emerald-400",
    warning: "bg-amber-400",
    danger: "bg-red-400",
    primary: "bg-primary-400",
    neutral: "bg-neutral-500",
  }[tone];

  return (
    <span className={cn("relative flex size-2", className)} aria-hidden="true">
      {pulse ? <span className={cn("absolute inline-flex size-full animate-ping rounded-full opacity-60", color)} /> : null}
      <span className={cn("relative inline-flex size-2 rounded-full", color)} />
    </span>
  );
};
