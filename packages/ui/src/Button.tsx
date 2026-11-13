import { Children, cloneElement, forwardRef, isValidElement } from "react";
import type { ButtonHTMLAttributes, ReactElement, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "./cn";

// eslint-disable-next-line react-refresh/only-export-components
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-colors duration-150 ease-standard select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-fg font-semibold hover:bg-primary-hover active:bg-primary-active",
        secondary:
          "bg-control text-fg border border-line-strong hover:bg-control-hover",
        ghost: "text-fg-muted hover:bg-control hover:text-fg",
        warning: "border border-warning/45 text-warning hover:bg-warning/12",
        danger: "border border-danger/45 text-danger hover:bg-danger/12",
        "danger-solid": "bg-danger-solid text-white hover:brightness-110",
        // Reserved for the "Correct detection" action only (spec §5.6).
        accent: "bg-orange text-orange-fg font-semibold hover:brightness-110",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-4 text-sm",
        lg: "h-12 px-5 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

type Variant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;

type CommonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  variant?: Variant;
  /**
   * Sets aria-busy, disables the button and shows a spinner WITHOUT changing
   * the button's width: the spinner replaces the leading icon when there is
   * one, otherwise it overlays the (still laid-out) label (spec §5.6).
   */
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  /** Render the single child element (e.g. a router <Link>) with the button styling instead of a <button>. */
  asChild?: boolean;
  children?: ReactNode;
};

/** Icon-only buttons MUST carry an accessible name — enforced at the type level (spec §5.6). */
export type ButtonProps = CommonProps &
  (
    | { size: "icon"; "aria-label": string }
    | { size?: "sm" | "md" | "lg"; "aria-label"?: string }
  );

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      className,
      variant,
      size,
      loading,
      leadingIcon,
      trailingIcon,
      asChild,
      children,
      disabled,
      type,
      ...props
    },
    ref,
  ) {
    const classes = cn(buttonVariants({ variant, size }), className);

    if (asChild) {
      const child = Children.only(children);
      if (!isValidElement(child)) return null;
      const element = child as ReactElement<{ className?: string }>;
      return cloneElement(element, {
        className: cn(classes, element.props.className),
      });
    }

    const spinner = (
      <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
    );
    const overlaySpinner = loading && !leadingIcon;

    return (
      <button
        ref={ref}
        type={type ?? "button"}
        className={cn(classes, overlaySpinner && "relative")}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && leadingIcon ? spinner : leadingIcon}
        {overlaySpinner ? (
          <>
            {/* opacity-0 (not `invisible`) keeps the label in the accessibility tree, so the button never loses its name. */}
            <span className="inline-flex items-center gap-2 opacity-0">
              {children}
            </span>
            <span className="absolute inset-0 flex items-center justify-center">
              {spinner}
            </span>
          </>
        ) : (
          children
        )}
        {trailingIcon}
      </button>
    );
  },
);
