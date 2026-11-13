import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Camera,
  Maximize2,
  Pause,
  Play,
  StepBack,
  StepForward,
} from "lucide-react";
import { Button, Kbd, Select, cn } from "@raai/ui";
import type { Detection } from "@raai/types";
import type { ScreenLayers } from "../../app/state/uiStore";
import { useFormat } from "../common/useFormat";
import { OVERLAY } from "./overlayPalette";
import { drawFrame } from "./overlayRenderer";

export interface PlayerHandle {
  /** The current frame, at the video's native resolution, with the overlay drawn on it. */
  snapshot: () => Promise<{ blob: Blob; frame: number } | null>;
}

interface Props {
  src: string;
  poster?: string;
  cameraName: string;
  width: number;
  height: number;
  fps: number;
  frameCount: number;
  detectionsByFrame: Map<number, Detection[]>;
  layers: ScreenLayers;
  /** Live view: a looping picture with the scrubber disabled. */
  live?: boolean;
  /** Called at most every 100 ms while playing, and at once on seek / pause (spec §7.8: never per frame). */
  onFrame: (frame: number, detections: Detection[]) => void;
  onToggleLayersPanel: () => void;
  onSnapshot: () => void;
}

const SPEEDS = [0.5, 1, 2];

function mmss(seconds: number): string {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = safe - m * 60;
  return `${String(m).padStart(2, "0")}:${s.toFixed(1).padStart(4, "0")}`;
}

function isTypingTarget(el: EventTarget | null): boolean {
  const node = el as HTMLElement | null;
  if (!node) return false;
  const tag = node.tagName;
  return (
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    (tag === "INPUT" && (node as HTMLInputElement).type !== "range")
  );
}

/**
 * Video with a data-driven detection overlay (spec §7.8). The picture and the
 * canvas share one box with the video's own aspect ratio, so source-pixel
 * coordinates map straight onto it. Per-frame data lives in refs and is drawn
 * imperatively; React state is refreshed at most 10 times a second.
 */
export const VideoOverlayPlayer = forwardRef<PlayerHandle, Props>(
  function VideoOverlayPlayer(
    {
      src,
      poster,
      cameraName,
      width: initialWidth,
      height: initialHeight,
      fps,
      frameCount,
      detectionsByFrame,
      layers,
      live,
      onFrame,
      onToggleLayersPanel,
      onSnapshot,
    },
    ref,
  ) {
    const { t } = useTranslation();
    const f = useFormat();
    const wrapperRef = useRef<HTMLDivElement>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const frameRef = useRef(0);
    const detsRef = useRef<Detection[]>([]);
    const renderedFramesRef = useRef(0);
    const layersRef = useRef(layers);
    layersRef.current = layers;

    const [playing, setPlaying] = useState(false);
    const [time, setTime] = useState(0);
    const [duration, setDuration] = useState(frameCount / fps);
    const [speed, setSpeed] = useState(1);
    const [hud, setHud] = useState({
      frame: 0,
      fps: 0,
      dets: [] as Detection[],
    });
    const [videoError, setVideoError] = useState(false);
    // Source-pixel size: the props' guess first, the video's own size once its metadata is known.
    const [size, setSize] = useState({
      width: initialWidth,
      height: initialHeight,
    });
    const { width, height } = size;

    const drawOptions = useMemo(
      () => ({
        trackLabel: (d: Detection) =>
          `${d.tagId ?? t("screen.untracked", { id: d.trackId })} · ${t(`activity.${d.posture.toLowerCase()}`)}`,
        distanceLabel: (m: number) =>
          t("screen.distance", { value: m.toFixed(2) }),
      }),
      [t],
    );

    /** Reads the video's position, finds that frame's detections and paints them. */
    const paint = useCallback(() => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;
      const frame = Math.min(
        frameCount - 1,
        Math.max(0, Math.round(video.currentTime * fps)),
      );
      frameRef.current = frame;
      detsRef.current = detectionsByFrame.get(frame) ?? [];
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      drawFrame(ctx, detsRef.current, layersRef.current, {
        scale: canvas.width / width,
        dpr,
        ...drawOptions,
      });
    }, [detectionsByFrame, drawOptions, fps, frameCount, width]);

    /** Pushes the refs into React state (side panel, HUD, badges). */
    const flush = useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      setTime(video.currentTime);
      setHud((prev) =>
        prev.frame === frameRef.current && prev.dets === detsRef.current
          ? prev
          : { frame: frameRef.current, fps: prev.fps, dets: detsRef.current },
      );
      onFrame(frameRef.current, detsRef.current);
    }, [onFrame]);

    // Keep the canvas sized to the picture (DPR-aware) and repaint on resize.
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const resize = () => {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(canvas.clientWidth * dpr);
        canvas.height = Math.round(canvas.clientHeight * dpr);
        paint();
      };
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);
      return () => observer.disconnect();
    }, [paint]);

    // Paint at video-frame rate: requestVideoFrameCallback where it exists, rAF otherwise.
    useEffect(() => {
      const video = videoRef.current;
      if (!video) return;
      let handle = 0;
      let cancelled = false;
      const useVfc = typeof video.requestVideoFrameCallback === "function";
      const tick = () => {
        if (cancelled) return;
        paint();
        renderedFramesRef.current++;
        handle = useVfc
          ? video.requestVideoFrameCallback(tick)
          : requestAnimationFrame(tick);
      };
      handle = useVfc
        ? video.requestVideoFrameCallback(tick)
        : requestAnimationFrame(tick);
      return () => {
        cancelled = true;
        if (useVfc) video.cancelVideoFrameCallback?.(handle);
        else cancelAnimationFrame(handle);
      };
    }, [paint, src]);

    // Layers or detections changed: repaint now (even while paused).
    useEffect(() => {
      paint();
      flush();
    }, [layers, detectionsByFrame, paint, flush]);

    // The side panel and HUD refresh at most every 100 ms; FPS is sampled every 500 ms.
    useEffect(() => {
      let lastFps = performance.now();
      const id = setInterval(() => {
        const video = videoRef.current;
        if (!video) return;
        flush();
        const now = performance.now();
        if (now - lastFps >= 500) {
          const measured = (renderedFramesRef.current * 1000) / (now - lastFps);
          renderedFramesRef.current = 0;
          lastFps = now;
          setHud((prev) => ({ ...prev, fps: video.paused ? 0 : measured }));
        }
      }, 100);
      return () => clearInterval(id);
    }, [flush]);

    const togglePlay = useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) void video.play().catch(() => undefined);
      else video.pause();
    }, []);

    const seek = useCallback(
      (seconds: number) => {
        const video = videoRef.current;
        if (!video) return;
        video.currentTime = Math.min(
          video.duration || duration,
          Math.max(0, seconds),
        );
      },
      [duration],
    );

    const step = useCallback(
      (frames: number) => {
        const video = videoRef.current;
        if (!video) return;
        video.pause();
        seek(video.currentTime + frames / fps);
      },
      [fps, seek],
    );

    const toggleFullscreen = useCallback(() => {
      const wrapper = wrapperRef.current;
      if (!wrapper) return;
      if (document.fullscreenElement) void document.exitFullscreen();
      else void wrapper.requestFullscreen?.().catch(() => undefined);
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        snapshot: async () => {
          const video = videoRef.current;
          if (!video) return null;
          const w = video.videoWidth || width;
          const h = video.videoHeight || height;
          const frame = frameRef.current;

          // The overlay is drawn on its own transparent canvas, then composited over the picture.
          const overlay = document.createElement("canvas");
          overlay.width = w;
          overlay.height = h;
          const octx = overlay.getContext("2d");
          const composite = document.createElement("canvas");
          composite.width = w;
          composite.height = h;
          const cctx = composite.getContext("2d");
          if (!octx || !cctx) return null;
          drawFrame(
            octx,
            detectionsByFrame.get(frame) ?? [],
            layersRef.current,
            {
              scale: w / width,
              dpr: Math.max(1, w / 1280),
              ...drawOptions,
            },
          );
          cctx.drawImage(video, 0, 0, w, h);
          cctx.drawImage(overlay, 0, 0);
          return new Promise((resolve) =>
            composite.toBlob(
              (blob) => resolve(blob ? { blob, frame } : null),
              "image/png",
            ),
          );
        },
      }),
      [detectionsByFrame, drawOptions, height, width],
    );

    const onKeyDown = (e: React.KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const onButton = (e.target as HTMLElement).tagName === "BUTTON";
      const paused = videoRef.current?.paused ?? true;
      switch (e.key) {
        case " ":
          if (onButton) return; // let the focused button handle its own Space
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
        case "ArrowRight": {
          if ((e.target as HTMLElement).tagName === "INPUT") return; // the scrubber uses the arrows itself
          const dir = e.key === "ArrowLeft" ? -1 : 1;
          if (e.shiftKey) {
            e.preventDefault();
            seek((videoRef.current?.currentTime ?? 0) + dir);
          } else if (paused && !live) {
            e.preventDefault();
            step(dir);
          }
          break;
        }
        case "f":
        case "F":
          e.preventDefault();
          toggleFullscreen();
          break;
        case "m":
        case "M":
          e.preventDefault();
          onToggleLayersPanel();
          break;
      }
    };

    const first = hud.dets[0];
    const progress = duration > 0 ? (time / duration) * 100 : 0;

    return (
      <div
        ref={wrapperRef}
        role="group"
        aria-label={t("screen.playerLabel", { camera: cameraName })}
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="flex flex-col gap-3 bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        dir="ltr"
      >
        <div
          className="relative w-full overflow-hidden rounded-card border border-line bg-black"
          style={{ aspectRatio: `${width} / ${height}` }}
        >
          <video
            ref={videoRef}
            src={src}
            poster={poster}
            playsInline
            muted
            loop={live}
            preload="auto"
            aria-label={t("screen.videoLabel", { camera: cameraName })}
            className="absolute inset-0 size-full object-contain"
            onPlay={() => setPlaying(true)}
            onPause={() => {
              setPlaying(false);
              paint();
              flush();
            }}
            onSeeked={() => {
              paint();
              flush();
            }}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              setDuration(v.duration || frameCount / fps);
              if (v.videoWidth && v.videoHeight)
                setSize({ width: v.videoWidth, height: v.videoHeight });
            }}
            onLoadedData={() => {
              paint();
              flush();
              if (live) void videoRef.current?.play().catch(() => undefined);
            }}
            onError={() => setVideoError(true)}
          >
            {/* No speech in the footage; an empty captions track satisfies the captions requirement (WCAG 1.2.2). */}
            <track
              kind="captions"
              srcLang="en"
              label="English"
              src="data:text/vtt,WEBVTT"
            />
          </video>
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 size-full"
            aria-hidden="true"
          />

          {layers.hud && (
            <div className="pointer-events-none absolute start-2 top-2 rounded-md bg-canvas/70 p-2 font-mono text-xs leading-5 text-fg backdrop-blur">
              <div>
                {t("screen.hud.frame", {
                  frame: f.number(hud.frame),
                  total: f.number(frameCount),
                })}
              </div>
              <div>
                {t("screen.hud.fps")}{" "}
                <span style={{ color: OVERLAY.hudFps }}>
                  {hud.fps ? hud.fps.toFixed(1) : "—"}
                </span>
              </div>
              <div>
                {t("screen.hud.progress", { pct: progress.toFixed(1) })}
              </div>
              <div>
                {first ? t("screen.hud.tracking") : t("screen.hud.noDetection")}
              </div>
            </div>
          )}

          {first && (
            <div className="pointer-events-none absolute end-2 start-32 top-2 flex flex-wrap justify-center gap-1.5 text-xs text-white">
              <span
                className="rounded-md px-2 py-1"
                style={{ background: OVERLAY.badge.posture }}
              >
                {t("screen.badge.posture", {
                  value: t(`activity.${first.posture.toLowerCase()}`),
                })}
              </span>
              {first.weightKg !== undefined ? (
                <span
                  className="rounded-md px-2 py-1"
                  style={{ background: OVERLAY.badge.weight }}
                >
                  {t("screen.badge.weight", {
                    value: f.weight(first.weightKg),
                  })}
                </span>
              ) : (
                <span
                  className="rounded-md bg-raised px-2 py-1 text-fg"
                  title={
                    first.weightRejectedReason
                      ? t(`screen.noWeightWhy.${first.weightRejectedReason}`)
                      : undefined
                  }
                >
                  {first.weightRejectedReason
                    ? t(`screen.noWeight.${first.weightRejectedReason}`)
                    : t("screen.noWeight.unknown")}
                </span>
              )}
              {first.depthM !== undefined && (
                <span
                  className="rounded-md px-2 py-1"
                  style={{ background: OVERLAY.badge.depth }}
                >
                  {t("screen.badge.depth", { value: first.depthM.toFixed(2) })}
                </span>
              )}
              <span
                className="rounded-md px-2 py-1"
                style={{ background: OVERLAY.badge.poseConfidence }}
              >
                {t("screen.badge.pose", {
                  value: (first.poseConfidence * 100).toFixed(1),
                })}
              </span>
            </div>
          )}

          {!playing && !videoError && (
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={togglePlay}
              className="absolute start-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-canvas/70 text-primary backdrop-blur transition-colors duration-150 ease-standard hover:bg-canvas"
            >
              <Play className="size-8 fill-current" />
            </button>
          )}

          {videoError && (
            <div
              role="alert"
              className="absolute inset-0 flex items-center justify-center bg-canvas/90 p-6 text-center text-sm text-fg"
            >
              {t("screen.videoError")}
            </div>
          )}
        </div>

        <div className="flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1 rounded-card border border-line bg-surface px-3 py-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("screen.previousFrame")}
            disabled={live || playing}
            onClick={() => step(-1)}
          >
            <StepBack className="size-5" aria-hidden="true" />
          </Button>
          <Button
            variant="primary"
            size="icon"
            aria-label={playing ? t("screen.pause") : t("screen.play")}
            onClick={togglePlay}
          >
            {playing ? (
              <Pause className="size-5" aria-hidden="true" />
            ) : (
              <Play className="size-5" aria-hidden="true" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("screen.nextFrame")}
            disabled={live || playing}
            onClick={() => step(1)}
          >
            <StepForward className="size-5" aria-hidden="true" />
          </Button>
          <span className="font-mono text-xs tabular-nums text-fg-muted">
            {mmss(time)}
          </span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.01}
            value={Math.min(time, duration || 0)}
            disabled={live}
            aria-label={t("screen.scrubber")}
            aria-valuetext={t("screen.scrubberValue", {
              current: mmss(time),
              total: mmss(duration),
            })}
            onChange={(e) => seek(Number(e.target.value))}
            className={cn(
              "h-1.5 min-w-0 flex-1 accent-primary",
              live && "opacity-40",
            )}
          />
          <span className="font-mono text-xs tabular-nums text-fg-muted">
            {mmss(duration)}
          </span>
          <div className="w-20">
            <Select
              aria-label={t("screen.speed")}
              value={String(speed)}
              onChange={(e) => {
                const next = Number(e.target.value);
                setSpeed(next);
                if (videoRef.current) videoRef.current.playbackRate = next;
              }}
              className="h-9 px-2 text-sm"
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </Select>
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("screen.snapshot")}
            onClick={onSnapshot}
          >
            <Camera className="size-5" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("screen.fullscreen")}
            onClick={toggleFullscreen}
          >
            <Maximize2 className="size-5" aria-hidden="true" />
          </Button>
        </div>
        <p className="hidden flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted md:flex">
          <span>
            <Kbd>Space</Kbd> {t("screen.keys.play")}
          </span>
          <span>
            <Kbd>←</Kbd> <Kbd>→</Kbd> {t("screen.keys.frame")}
          </span>
          <span>
            <Kbd>Shift</Kbd>+<Kbd>←</Kbd> <Kbd>→</Kbd> {t("screen.keys.second")}
          </span>
          <span>
            <Kbd>F</Kbd> {t("screen.keys.fullscreen")}
          </span>
          <span>
            <Kbd>M</Kbd> {t("screen.keys.layers")}
          </span>
        </p>
      </div>
    );
  },
);
