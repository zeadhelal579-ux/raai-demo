import {
  useCallback,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "../Button";
import { Skeleton } from "../Skeleton";
import { cn } from "../cn";
import {
  HANDLES,
  MIN_BOX,
  boxFromPoints,
  boxesEqual,
  clampBox,
  clampPoint,
  moveBox,
  resizeBox,
  roundBox,
  type Box,
  type Handle,
  type Point,
  type Size,
} from "./geometry";

export interface BoundingBoxEditorLabels {
  /** Accessible name of the whole editor. */
  group: string;
  /** What the pointer and keyboard can do (read by screen readers, shown as a hint). */
  instructions: string;
  /** The live caption, for example `x 303 · y 98 · w 544 · h 374`. */
  coordinates: (box: Box) => string;
  /** Caption while no box has been drawn yet. */
  noBox: string;
  /** Text of the reset button. */
  reset: string;
}

export interface BoundingBoxEditorProps {
  imageUrl: string;
  alt: string;
  /** The current box in image pixels, or `null` when none is drawn. */
  value: Box | null;
  onChange: (box: Box | null) => void;
  /** The model's box; the reset button puts it back. */
  suggestion?: Box | null;
  labels: BoundingBoxEditorLabels;
  disabled?: boolean;
  className?: string;
}

type Gesture =
  | { kind: "move"; origin: Point; start: Box; pointerId: number }
  | {
      kind: "resize";
      handle: Handle;
      origin: Point;
      start: Box;
      pointerId: number;
    }
  | { kind: "draw"; origin: Point; start: Box | null; pointerId: number };

const HANDLE_POSITION: Record<Handle, { left: string; top: string }> = {
  nw: { left: "0%", top: "0%" },
  n: { left: "50%", top: "0%" },
  ne: { left: "100%", top: "0%" },
  e: { left: "100%", top: "50%" },
  se: { left: "100%", top: "100%" },
  s: { left: "50%", top: "100%" },
  sw: { left: "0%", top: "100%" },
  w: { left: "0%", top: "50%" },
};

const HANDLE_CURSOR: Record<Handle, string> = {
  nw: "cursor-nwse-resize",
  se: "cursor-nwse-resize",
  ne: "cursor-nesw-resize",
  sw: "cursor-nesw-resize",
  n: "cursor-ns-resize",
  s: "cursor-ns-resize",
  e: "cursor-ew-resize",
  w: "cursor-ew-resize",
};

/**
 * Bounding-box editor for the Labeling Tool (spec §7.10, D-062). Move the box
 * by dragging inside it, resize it with any of the eight handles, or draw a
 * new one on the empty picture. Arrow keys nudge by 1 px (Shift: 10 px), Esc
 * cancels a drag, and the box is always clamped to the image. Coordinates are
 * in source-image pixels, so the saved values do not depend on how big the
 * picture happens to be on screen. The surface is `dir="ltr"`: geometry does
 * not mirror in Arabic.
 */
export function BoundingBoxEditor({
  imageUrl,
  alt,
  value,
  onChange,
  suggestion = null,
  labels,
  disabled = false,
  className,
}: BoundingBoxEditorProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [dragging, setDragging] = useState(false);
  const captionId = useId();
  const hintId = useId();

  const toImagePoint = useCallback(
    (event: { clientX: number; clientY: number }): Point | null => {
      const surface = surfaceRef.current;
      if (!surface || !size) return null;
      const rect = surface.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      return clampPoint(
        {
          x: ((event.clientX - rect.left) / rect.width) * size.width,
          y: ((event.clientY - rect.top) / rect.height) * size.height,
        },
        size,
      );
    },
    [size],
  );

  const begin = (
    event: ReactPointerEvent<HTMLElement>,
    make: (origin: Point, pointerId: number) => Gesture,
  ) => {
    if (disabled || !size || event.button !== 0) return;
    const origin = toImagePoint(event);
    if (!origin) return;
    event.preventDefault();
    event.stopPropagation();
    surfaceRef.current?.focus({ preventScroll: true });
    surfaceRef.current?.setPointerCapture?.(event.pointerId);
    gestureRef.current = make(origin, event.pointerId);
    setDragging(true);
  };

  const finish = () => {
    gestureRef.current = null;
    setDragging(false);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || !size || event.pointerId !== gesture.pointerId) return;
    const point = toImagePoint(event);
    if (!point) return;
    if (gesture.kind === "move") {
      onChange(
        moveBox(
          gesture.start,
          point.x - gesture.origin.x,
          point.y - gesture.origin.y,
          size,
        ),
      );
    } else if (gesture.kind === "resize") {
      onChange(
        resizeBox(
          gesture.start,
          gesture.handle,
          point.x - gesture.origin.x,
          point.y - gesture.origin.y,
          size,
        ),
      );
    } else {
      onChange(boxFromPoints(gesture.origin, point, size));
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = gestureRef.current;
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    surfaceRef.current?.releasePointerCapture?.(event.pointerId);
    if (gesture.kind === "draw") {
      // A click, or a sliver, is not a box: put the previous one back.
      const drawn = value;
      if (!drawn || drawn.width < MIN_BOX || drawn.height < MIN_BOX) {
        onChange(gesture.start);
      }
    }
    finish();
  };

  const cancelGesture = () => {
    const gesture = gestureRef.current;
    if (!gesture) return false;
    surfaceRef.current?.releasePointerCapture?.(gesture.pointerId);
    onChange(gesture.start);
    finish();
    return true;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (event.key === "Escape") {
      if (cancelGesture()) event.stopPropagation();
      return;
    }
    if (!value || !size || gestureRef.current) return;
    const step = event.shiftKey ? 10 : 1;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = delta[event.key];
    if (!move) return;
    event.preventDefault();
    // The arrows belong to the box while the picture has focus; page-level
    // shortcuts (previous/next task) must not also fire.
    event.stopPropagation();
    onChange(moveBox(value, move[0], move[1], size));
  };

  const shown = value && size ? clampBox(value, size, 1) : null;
  const canReset = Boolean(suggestion) && !boxesEqual(value, suggestion);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div
        ref={surfaceRef}
        dir="ltr"
        role="group"
        tabIndex={disabled ? -1 : 0}
        aria-label={labels.group}
        aria-describedby={`${hintId} ${captionId}`}
        data-editor-surface=""
        onKeyDown={onKeyDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerDown={(event) =>
          begin(event, (origin, pointerId) => ({
            kind: "draw",
            origin,
            start: value,
            pointerId,
          }))
        }
        className={cn(
          "relative inline-block max-w-full touch-none select-none self-start overflow-hidden rounded-card border border-line bg-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          !disabled && "cursor-crosshair",
          dragging && "cursor-grabbing",
        )}
      >
        {!size && <Skeleton className="aspect-video w-[min(720px,100%)]" />}
        <img
          src={imageUrl}
          alt={alt}
          draggable={false}
          onLoad={(event) =>
            setSize({
              width: event.currentTarget.naturalWidth,
              height: event.currentTarget.naturalHeight,
            })
          }
          className={cn("block h-auto max-w-full", !size && "hidden")}
        />
        {shown && size && (
          <div
            data-bounding-box=""
            onPointerDown={(event) =>
              begin(event, (origin, pointerId) => ({
                kind: "move",
                origin,
                start: shown,
                pointerId,
              }))
            }
            className={cn(
              "absolute border-2 border-primary bg-primary/10",
              !disabled && "cursor-move",
            )}
            style={{
              left: `${(shown.x / size.width) * 100}%`,
              top: `${(shown.y / size.height) * 100}%`,
              width: `${(shown.width / size.width) * 100}%`,
              height: `${(shown.height / size.height) * 100}%`,
            }}
          >
            {!disabled &&
              HANDLES.map((handle) => (
                <span
                  key={handle}
                  data-handle={handle}
                  aria-hidden="true"
                  onPointerDown={(event) =>
                    begin(event, (origin, pointerId) => ({
                      kind: "resize",
                      handle,
                      origin,
                      start: shown,
                      pointerId,
                    }))
                  }
                  className={cn(
                    "absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center",
                    HANDLE_CURSOR[handle],
                  )}
                  style={HANDLE_POSITION[handle]}
                >
                  <span className="size-3 rounded-sm bg-primary ring-2 ring-canvas" />
                </span>
              ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p
          id={captionId}
          data-box-caption=""
          className="font-mono text-xs tabular-nums text-fg-muted"
        >
          {value ? labels.coordinates(roundBox(value)) : labels.noBox}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled || !canReset}
          onClick={() => onChange(suggestion ?? null)}
          className="ms-auto"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          {labels.reset}
        </Button>
      </div>
      <p id={hintId} className="text-xs text-fg-subtle">
        {labels.instructions}
      </p>
    </div>
  );
}
