import { Tag } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@raai/ui";
import { AuthImage } from "./AuthImage";

/** Photo thumbnail with the tag-icon tile as fallback (spec §7.6.3). */
export function CowAvatar({
  src,
  className,
}: {
  src?: string;
  className?: string;
}) {
  const placeholder = (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-control bg-raised text-fg-subtle",
        className,
      )}
      aria-hidden="true"
    >
      <Tag className="size-5" />
    </span>
  );
  if (!src) return placeholder;
  return (
    <AuthImage
      src={src}
      alt=""
      loading="lazy"
      fallback={placeholder}
      className={cn(
        "size-10 shrink-0 rounded-control bg-raised object-cover",
        className,
      )}
    />
  );
}

/**
 * A cow is always its tag in mono, never its database id (spec §6.6, D-053).
 * Pass `to` to make it a link to the profile.
 */
export function CowTag({
  tag,
  to,
  className,
}: {
  tag: string;
  to?: string;
  className?: string;
}) {
  const classes = cn("font-mono text-sm font-medium text-fg", className);
  if (to) {
    return (
      <Link
        to={to}
        className={cn(
          classes,
          "rounded-sm underline-offset-2 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        )}
      >
        {tag}
      </Link>
    );
  }
  return <span className={classes}>{tag}</span>;
}
