import React, { useEffect } from "react";
import { AlertCircle, RefreshCw, X } from "lucide-react";

export function SentinelLogo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M16 2.5L27 6.8V15.2C27 22.1 22.3 27.9 16 29.5C9.7 27.9 5 22.1 5 15.2V6.8L16 2.5Z"
        fill="#1C2027"
        stroke="#FF6B00"
        strokeWidth="2"
      />
      <path
        d="M16 7.5L22 10.1V15.4C22 19.4 19.4 22.8 16 24C12.6 22.8 10 19.4 10 15.4V10.1L16 7.5Z"
        fill="#3A2419"
        stroke="#FF9D45"
        strokeWidth="1.4"
      />
      <circle cx="16" cy="15.5" r="2.5" fill="#FF6B00" />
    </svg>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-ember-surface border border-ember-border rounded-xl shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  subtext,
  icon,
  accentTone = "orange",
}: {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  icon?: React.ReactNode;
  accentTone?: "orange" | "success" | "warning" | "danger" | "info";
}) {
  const iconColors: Record<string, string> = {
    orange: "text-ember-accent bg-ember-muted/70 border-ember-primary/30",
    success: "text-ember-success bg-emerald-950/50 border-emerald-500/30",
    warning: "text-ember-warning bg-amber-950/50 border-amber-500/30",
    danger: "text-ember-danger bg-red-950/50 border-red-500/30",
    info: "text-ember-info bg-blue-950/50 border-blue-500/30",
  };
  return (
    <Card className="p-4 transition-colors duration-150 hover:border-ember-border/80 hover:bg-ember-elevated/60">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ember-textSec">{label}</span>
        {icon && (
          <span className={`w-7 h-7 rounded-lg border flex items-center justify-center ${iconColors[accentTone]}`}>
            {icon}
          </span>
        )}
      </div>
      <div className="text-2xl font-bold text-ember-text mt-2 tabular-nums tracking-tight">{value}</div>
      {subtext && <div className="text-xs text-ember-textMuted mt-1">{subtext}</div>}
    </Card>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-xl font-bold text-ember-text tracking-tight">{title}</h2>
        {subtitle && <p className="text-xs text-ember-textSec mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success";
  size?: "sm" | "md";
}) {
  const variants: Record<string, string> = {
    primary:
      "bg-ember-primary hover:bg-ember-primaryHover text-[#0B0D10] font-semibold shadow-sm shadow-[#FF6B00]/10",
    secondary:
      "bg-ember-elevated hover:bg-ember-hover text-ember-text border border-ember-border font-medium",
    ghost: "bg-transparent hover:bg-ember-hover text-ember-textSec hover:text-ember-text font-medium",
    danger: "bg-red-950/70 hover:bg-red-900/80 text-ember-danger border border-red-500/40 font-medium",
    success: "bg-emerald-950/70 hover:bg-emerald-900/80 text-ember-success border border-emerald-500/40 font-medium",
  };
  const sizes: Record<string, string> = {
    sm: "px-3 py-1.5 text-xs rounded-lg",
    md: "px-4 py-2 text-xs rounded-lg",
  };
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 transition-transform duration-100 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = "slate",
}: {
  children: React.ReactNode;
  tone?: "slate" | "teal" | "orange" | "amber" | "red" | "emerald" | "info";
}) {
  const styles: Record<string, string> = {
    slate: "bg-ember-elevated text-ember-textSec border-ember-border",
    teal: "bg-ember-muted/80 text-ember-accent border-ember-primary/40",
    orange: "bg-ember-muted/80 text-ember-accent border-ember-primary/40",
    amber: "bg-amber-950/60 text-ember-warning border-amber-500/35",
    red: "bg-red-950/60 text-ember-danger border-red-500/35",
    emerald: "bg-emerald-950/60 text-ember-success border-emerald-500/35",
    info: "bg-blue-950/60 text-ember-info border-blue-500/35",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${styles[tone]}`}>
      {children}
    </span>
  );
}

export function Input({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full px-3 py-2 text-sm bg-ember-bg text-ember-text placeholder:text-ember-textMuted border border-ember-border rounded-lg focus:outline-none focus:border-ember-primary transition-colors ${className}`}
    />
  );
}

export function Select({ className = "", ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={`px-3 py-2 text-xs bg-ember-bg text-ember-text border border-ember-border rounded-lg focus:outline-none focus:border-ember-primary transition-colors ${className}`}
    />
  );
}

export function Alert({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: "info" | "warning" | "danger" | "success";
}) {
  const styles: Record<string, string> = {
    info: "bg-blue-950/40 border-blue-500/35 text-ember-info",
    warning: "bg-amber-950/40 border-amber-500/35 text-ember-warning",
    danger: "bg-red-950/40 border-red-500/35 text-ember-danger",
    success: "bg-emerald-950/40 border-emerald-500/35 text-ember-success",
  };
  return <div className={`p-3 rounded-lg border text-xs ${styles[tone]}`}>{children}</div>;
}

export function Modal({
  title,
  subtitle,
  badge,
  onClose,
  closeLabel = "Close dialog",
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  onClose: () => void;
  closeLabel?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true">
      <Card className="w-full max-w-2xl p-5 space-y-3 bg-ember-surface border-ember-border max-h-[85vh] flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            {badge && <div className="mb-1">{badge}</div>}
            <h3 className="text-base font-bold text-ember-text">{title}</h3>
            {subtitle && <p className="text-xs text-ember-textSec mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="p-1.5 rounded-lg text-ember-textMuted hover:text-ember-text hover:bg-ember-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </Card>
    </div>
  );
}

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="space-y-3 py-6" role="status" aria-label={label}>
      <div className="flex items-center gap-2 text-xs text-ember-textSec">
        <RefreshCw className="w-4 h-4 animate-spin text-ember-primary" />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-24 rounded-xl bg-ember-surface border border-ember-border animate-pulse" />
        ))}
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-4 flex items-center justify-between gap-4" role="alert">
      <div className="flex items-center gap-2.5 text-sm text-ember-danger">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button type="button" variant="danger" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="text-center py-12 px-4 border border-dashed border-ember-border rounded-xl bg-ember-surface/60">
      <p className="text-sm font-semibold text-ember-text">{title}</p>
      <p className="text-xs text-ember-textSec mt-1 max-w-md mx-auto">{subtitle}</p>
    </div>
  );
}
