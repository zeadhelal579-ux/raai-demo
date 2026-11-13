import type { HTMLAttributes } from "react";
import { cn } from "./cn";

/**
 * Canonical shimmer (spec §5.6): a raised→shimmer→raised gradient sliding
 * across. Never a spinner for content loading (§6.1).
 */
export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "rounded-md bg-[linear-gradient(90deg,var(--color-raised)_25%,var(--color-shimmer)_37%,var(--color-raised)_63%)] bg-[length:400%_100%] animate-shimmer motion-reduce:animate-none",
        className,
      )}
      {...props}
    />
  );
}

/** N lines of text; the last one is shorter, like a real paragraph. */
export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn("h-4", i === lines - 1 ? "w-2/3" : "w-full")}
        />
      ))}
    </div>
  );
}

/** A whole card's worth of placeholder — eyebrow, big value, footer line. */
export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-card border border-line bg-surface p-5",
        className,
      )}
      aria-hidden="true"
    >
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-10 w-28" />
      <Skeleton className="h-3 w-40" />
    </div>
  );
}

/** Page-level loading: a title block plus a row of KPI cards plus a large panel. */
export function PageSkeleton({
  className,
  label = "Loading…",
}: {
  className?: string;
  label?: string;
}) {
  // Deliberately NOT role="status": the toast region is the app's single status
  // live region, and e2e tests (and screen readers) rely on it being unique.
  return (
    <div className={cn("flex flex-col gap-6", className)} aria-busy="true">
      <div className="flex flex-col gap-2" aria-hidden="true">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
        aria-hidden="true"
      >
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <Skeleton className="h-72 w-full rounded-card" />
      <span className="sr-only">{label}</span>
    </div>
  );
}
