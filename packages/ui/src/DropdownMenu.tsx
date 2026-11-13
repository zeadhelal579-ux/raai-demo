import * as RadixDropdown from "@radix-ui/react-dropdown-menu";
import { Check } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

/**
 * Menus are not modal in the ARIA authoring practices: the page behind stays
 * in the accessibility tree, so axe does not report the focusable controls
 * behind an open menu as hidden-but-focusable. Focus still moves into the menu,
 * Esc and an outside click still close it.
 */
export function DropdownMenu(props: ComponentProps<typeof RadixDropdown.Root>) {
  return <RadixDropdown.Root modal={false} {...props} />;
}
export const DropdownMenuTrigger = RadixDropdown.Trigger;

export function DropdownMenuContent({
  children,
  className,
  align = "end",
}: {
  children: ReactNode;
  className?: string;
  align?: "start" | "center" | "end";
}) {
  return (
    <RadixDropdown.Portal>
      <RadixDropdown.Content
        sideOffset={6}
        align={align}
        className={cn(
          "z-50 min-w-48 rounded-card border border-line-strong bg-raised p-1 shadow-popover data-[state=open]:animate-fade-in motion-reduce:animate-none",
          className,
        )}
      >
        {children}
      </RadixDropdown.Content>
    </RadixDropdown.Portal>
  );
}

export function DropdownMenuItem({
  children,
  className,
  ...props
}: ComponentProps<typeof RadixDropdown.Item>) {
  return (
    <RadixDropdown.Item
      className={cn(
        "flex h-10 cursor-pointer items-center gap-2 rounded-md px-3 text-sm text-fg outline-none",
        "data-[highlighted]:bg-control data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </RadixDropdown.Item>
  );
}

export function DropdownMenuLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <RadixDropdown.Label
      className={cn(
        "px-3 py-2 text-xs font-semibold uppercase tracking-wider text-fg-muted",
        className,
      )}
    >
      {children}
    </RadixDropdown.Label>
  );
}

export function DropdownMenuSeparator() {
  return <RadixDropdown.Separator className="my-1 h-px bg-line" />;
}

export const DropdownMenuRadioGroup = RadixDropdown.RadioGroup;

/** A single-choice item with a leading check on the selected one (e.g. the farm switcher). */
export function DropdownMenuRadioItem({
  children,
  className,
  ...props
}: ComponentProps<typeof RadixDropdown.RadioItem>) {
  return (
    <RadixDropdown.RadioItem
      className={cn(
        "relative flex min-h-10 cursor-pointer items-center gap-2 rounded-md ps-8 pe-3 text-sm text-fg outline-none",
        "data-[highlighted]:bg-control",
        className,
      )}
      {...props}
    >
      <RadixDropdown.ItemIndicator className="absolute start-2 inline-flex items-center">
        <Check className="size-4 text-primary" aria-hidden="true" />
      </RadixDropdown.ItemIndicator>
      {children}
    </RadixDropdown.RadioItem>
  );
}
