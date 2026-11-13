import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./Button";
import { cn } from "./cn";

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogClose = RadixDialog.Close;

interface SurfaceProps {
  /** Always present (aria-labelledby). */
  title: string;
  /** Always present (aria-describedby) — one sentence saying what this is for. */
  description: string;
  children: ReactNode;
  className?: string;
  closeLabel?: string;
  /**
   * When the content holds an edited-but-unsaved form, Escape and overlay
   * clicks are intercepted and `onDirtyDismiss` is called instead, so the
   * caller can ask for confirmation (spec §5.6).
   */
  dirty?: boolean;
  onDirtyDismiss?: () => void;
}

interface DrawerProps extends SurfaceProps {
  /** Which edge the drawer is anchored to; `end` (default) mirrors in RTL, so does `start`. */
  side?: "start" | "end";
}

function CloseButton({ label }: { label: string }) {
  return (
    <RadixDialog.Close
      aria-label={label}
      className="flex size-11 shrink-0 items-center justify-center rounded-control text-fg-muted transition-colors duration-150 ease-standard hover:bg-control hover:text-fg focus-visible:outline-2 focus-visible:outline-primary"
    >
      <X className="size-4" aria-hidden="true" />
    </RadixDialog.Close>
  );
}

function Heading({
  title,
  description,
  closeLabel,
}: Pick<SurfaceProps, "title" | "description"> & { closeLabel: string }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <RadixDialog.Title className="text-lg font-semibold leading-7 text-fg">
          {title}
        </RadixDialog.Title>
        <RadixDialog.Description className="mt-1 text-sm text-fg-muted">
          {description}
        </RadixDialog.Description>
      </div>
      <CloseButton label={closeLabel} />
    </div>
  );
}

function guard(
  dirty: boolean | undefined,
  onDirtyDismiss: (() => void) | undefined,
) {
  return (event: Event) => {
    if (!dirty) return;
    event.preventDefault();
    onDirtyDismiss?.();
  };
}

/**
 * Centered modal. Overlay `bg-canvas/80 backdrop-blur-sm`, content
 * `rounded-modal border-line-strong bg-surface shadow-modal` (spec §5.6).
 * The overlay is a centering grid wrapping the content, so no transforms are
 * needed to center and RTL just works. Focus is trapped and returns to the trigger.
 */
export function DialogContent({
  title,
  description,
  children,
  className,
  closeLabel = "Close",
  dirty,
  onDirtyDismiss,
}: SurfaceProps) {
  const intercept = guard(dirty, onDirtyDismiss);
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-canvas/80 p-4 backdrop-blur-sm data-[state=open]:animate-fade-in motion-reduce:animate-none">
        <RadixDialog.Content
          onEscapeKeyDown={intercept}
          onInteractOutside={intercept}
          className={cn(
            "max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-modal border border-line-strong bg-surface p-6 shadow-modal data-[state=open]:animate-dialog-in motion-reduce:animate-none",
            className,
          )}
        >
          <Heading
            title={title}
            description={description}
            closeLabel={closeLabel}
          />
          {children}
        </RadixDialog.Content>
      </RadixDialog.Overlay>
    </RadixDialog.Portal>
  );
}

/** Same primitive anchored to the end edge (`end-0`, so RTL mirrors), full height, `w-[min(560px,100vw)]`. */
export function DrawerContent({
  title,
  description,
  children,
  className,
  closeLabel = "Close",
  dirty,
  onDirtyDismiss,
  side = "end",
}: DrawerProps) {
  const intercept = guard(dirty, onDirtyDismiss);
  return (
    <RadixDialog.Portal>
      <RadixDialog.Overlay className="fixed inset-0 z-40 bg-canvas/80 backdrop-blur-sm data-[state=open]:animate-fade-in motion-reduce:animate-none" />
      <RadixDialog.Content
        onEscapeKeyDown={intercept}
        onInteractOutside={intercept}
        className={cn(
          side === "end" ? "end-0 border-s" : "start-0 border-e",
          "fixed inset-y-0 z-50 flex w-[min(560px,100vw)] flex-col overflow-y-auto border-line-strong bg-surface p-6 shadow-modal data-[state=open]:animate-dialog-in motion-reduce:animate-none",
          className,
        )}
      >
        <Heading
          title={title}
          description={description}
          closeLabel={closeLabel}
        />
        {children}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

/** Secondary "Cancel" at the start edge, primary action at the end edge. */
export function DialogFooter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("mt-6 flex items-center justify-between gap-3", className)}
    >
      {children}
    </div>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** States the object: "Revoke API key for edge-01?" */
  title: string;
  /** States the consequence, in one sentence. */
  description: string;
  /** The exact verb: "Revoke key" — never a bare "OK" (spec §5.6). */
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  loading?: boolean;
  closeLabel?: string;
}

/** Destructive confirmation: title names the object, body the consequence, primary button is `danger-solid`. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  loading,
  closeLabel,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={title}
        description={description}
        closeLabel={closeLabel}
      >
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{cancelLabel}</Button>
          </DialogClose>
          <Button variant="danger-solid" loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
