import * as RadixSwitch from "@radix-ui/react-switch";
import type { ReactNode } from "react";
import { cn } from "./cn";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: ReactNode;
  id?: string;
  disabled?: boolean;
  "aria-label"?: string;
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  id,
  disabled,
  ...props
}: SwitchProps) {
  const track = (
    <RadixSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      className={cn(
        "relative h-6 w-11 shrink-0 rounded-full bg-control transition-colors duration-150 ease-standard",
        "data-[state=checked]:bg-primary",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        "disabled:opacity-50",
      )}
      {...props}
    >
      <RadixSwitch.Thumb
        className={cn(
          "block size-5 translate-x-0.5 rounded-full bg-fg transition-transform duration-150 ease-standard",
          "data-[state=checked]:translate-x-[22px] rtl:data-[state=checked]:-translate-x-[22px]",
        )}
      />
    </RadixSwitch.Root>
  );

  if (!label) return track;

  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-fg">
      {track}
      {label}
    </label>
  );
}
