import { useCallback, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CameraOff, TriangleAlert, Video, WifiOff } from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Panel,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  cn,
  useToast,
} from "@raai/ui";
import { getClipOverlay, getClips, getLiveSource } from "@raai/api-client";
import type { CameraInfo, Detection } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { useCameras } from "../../app/data/queries";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { useUiStore, type ScreenLayerKey } from "../../app/state/uiStore";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { useSearchState } from "../common/useSearchState";
import { downloadBlob } from "../reports/exportCsv";
import { CorrectDetectionDialog } from "./CorrectDetectionDialog";
import { DetectionsPanel } from "./DetectionsPanel";
import { VideoOverlayPlayer, type PlayerHandle } from "./VideoOverlayPlayer";
import { ReadOnlyBadge } from "../common/ReadOnlyBadge";

type Source = "live" | "recorded";
const DEFAULTS = { cameraId: "", source: "recorded", clipId: "" };
const LAYER_KEYS: ScreenLayerKey[] = [
  "boxes",
  "keypoints",
  "skeleton",
  "mask",
  "labels",
  "hud",
];

function CameraThumb({
  camera,
  selected,
  disabled,
  onSelect,
}: {
  camera: CameraInfo;
  selected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const { t } = useTranslation();
  const dot =
    camera.status === "online"
      ? "bg-primary"
      : camera.status === "degraded"
        ? "bg-warning"
        : "bg-danger";
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={`${camera.name}, ${t(`status.${camera.status}`)}`}
      className={cn(
        "relative w-40 shrink-0 overflow-hidden rounded-control border bg-surface text-start transition-colors duration-150 ease-standard focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50",
        selected ? "border-primary" : "border-line hover:border-line-strong",
      )}
    >
      <span className="relative block aspect-video bg-sunken">
        {camera.status === "offline" ? (
          <span className="flex size-full items-center justify-center text-fg-muted">
            <CameraOff className="size-6" aria-hidden="true" />
          </span>
        ) : (
          camera.posterUrl && (
            <img
              src={camera.posterUrl}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          )
        )}
      </span>
      <span className="flex items-center gap-2 px-2 py-1.5 text-xs text-fg">
        <span
          className={cn("size-2 shrink-0 rounded-full", dot)}
          aria-hidden="true"
        />
        <span className="truncate">{camera.name}</span>
      </span>
    </button>
  );
}

function PlayerSkeleton() {
  return <Skeleton className="aspect-video w-full rounded-card" />;
}

/**
 * Screen: the full camera picture with each cow's details drawn on it, live or
 * recorded (spec §7.8, DEC-30). Live video exists only on the farm network, so
 * off it the page explains why instead of showing an empty box.
 */
export default function ScreenPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const caps = useCapabilities();
  const { pushToast } = useToast();
  const { farm } = useActiveFarm();
  const farmId = farm?.id ?? "";
  useDocumentTitle(t("nav.screen"));

  const layers = useUiStore((s) => s.screenLayers);
  const setLayer = useUiStore((s) => s.setScreenLayer);
  const [layersOpen, setLayersOpen] = useState(true);
  const playerRef = useRef<PlayerHandle>(null);
  const [frameDetections, setFrameDetections] = useState<Detection[]>([]);
  const [correcting, setCorrecting] = useState<Detection | null>(null);

  const { values, update } = useSearchState(DEFAULTS);
  const source: Source = values.source === "live" ? "live" : "recorded";
  const cameras = useCameras(farmId);
  const camera =
    cameras.data?.find((c) => c.id === values.cameraId) ??
    cameras.data?.find((c) => c.status !== "offline") ??
    cameras.data?.[0];

  const clips = useQuery({
    queryKey: qk.clips(camera?.id ?? "none"),
    queryFn: () => getClips(apiClient, { cameraId: camera?.id ?? "" }),
    enabled: Boolean(camera) && source === "recorded",
  });
  const clip =
    clips.data?.find((c) => c.id === values.clipId) ?? clips.data?.[0];

  const live = useQuery({
    queryKey: qk.liveSource(camera?.id ?? "none"),
    queryFn: () => getLiveSource(apiClient, camera?.id ?? ""),
    enabled: Boolean(camera) && source === "live",
  });

  const overlayClipId = source === "live" ? live.data?.overlayClipId : clip?.id;
  const overlay = useQuery({
    queryKey: qk.overlay(overlayClipId ?? "none"),
    queryFn: () => getClipOverlay(apiClient, overlayClipId ?? ""),
    enabled: Boolean(overlayClipId),
    staleTime: Number.POSITIVE_INFINITY,
  });

  const byFrame = useMemo(() => {
    const map = new Map<number, Detection[]>();
    for (const d of overlay.data?.detections ?? []) {
      const list = map.get(d.frame);
      if (list) list.push(d);
      else map.set(d.frame, [d]);
    }
    return map;
  }, [overlay.data]);

  const onFrame = useCallback((_frame: number, dets: Detection[]) => {
    setFrameDetections((prev) => (prev === dets ? prev : dets));
  }, []);

  const takeSnapshot = async () => {
    const shot = await playerRef.current?.snapshot();
    if (!shot) return;
    const name = (camera?.name ?? "camera")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    downloadBlob(shot.blob, `raai-snapshot-${name}-${shot.frame}.png`);
    pushToast({ tone: "success", title: t("screen.snapshotSaved") });
  };

  const unavailableText =
    live.data && !live.data.available
      ? live.data.reason === "camera_offline"
        ? t("screen.live.cameraOffline")
        : t("screen.live.notOnFarmNetwork")
      : "";

  let player: React.ReactNode;
  if (cameras.isPending) {
    player = <PlayerSkeleton />;
  } else if (!camera) {
    player = (
      <EmptyState
        icon={Video}
        title={t("screen.noCamerasTitle")}
        description={t("screen.noCamerasBody")}
      />
    );
  } else if (source === "recorded") {
    if (clips.isPending) player = <PlayerSkeleton />;
    else if (clips.isError)
      player = (
        <ErrorState
          title={t("screen.clipsError")}
          description={t("common.errorBody")}
          onRetry={() => clips.refetch()}
          retryLabel={t("common.tryAgain")}
          detailsLabel={t("common.technicalDetails")}
          technicalMessage={
            clips.error instanceof Error ? clips.error.message : undefined
          }
        />
      );
    else if (!clip)
      player = (
        <EmptyState
          icon={Video}
          title={t("screen.noClipsTitle")}
          description={t("screen.noClipsBody")}
        />
      );
    else
      player = (
        <VideoOverlayPlayer
          key={clip.id}
          ref={playerRef}
          src={clip.videoUrl}
          poster={clip.posterUrl}
          cameraName={camera.name}
          width={clip.width}
          height={clip.height}
          fps={clip.fps}
          frameCount={clip.frameCount}
          detectionsByFrame={byFrame}
          layers={layers}
          onFrame={onFrame}
          onToggleLayersPanel={() => setLayersOpen((v) => !v)}
          onSnapshot={() => void takeSnapshot()}
        />
      );
  } else if (live.isPending) {
    player = <PlayerSkeleton />;
  } else if (live.isError) {
    player = (
      <ErrorState
        title={t("screen.liveError")}
        description={t("common.errorBody")}
        onRetry={() => live.refetch()}
        retryLabel={t("common.tryAgain")}
        detailsLabel={t("common.technicalDetails")}
        technicalMessage={
          live.error instanceof Error ? live.error.message : undefined
        }
      />
    );
  } else if (!live.data?.available || !live.data.url) {
    player = (
      <EmptyState
        icon={WifiOff}
        title={t("screen.live.unavailableTitle")}
        description={unavailableText}
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button
              variant="primary"
              onClick={() => update({ source: "recorded" })}
            >
              {t("screen.live.openRecorded")}
            </Button>
            {caps.manageDevices && (
              <Button asChild variant="secondary">
                <Link to={paths.devices}>{t("screen.live.goToDevices")}</Link>
              </Button>
            )}
          </div>
        }
      />
    );
  } else {
    player = (
      <VideoOverlayPlayer
        key={live.data.url}
        ref={playerRef}
        src={live.data.url}
        cameraName={camera.name}
        width={1280}
        height={720}
        fps={overlay.data?.fps ?? 29.97}
        frameCount={overlay.data?.frameCount ?? 291}
        detectionsByFrame={byFrame}
        layers={layers}
        live
        onFrame={onFrame}
        onToggleLayersPanel={() => setLayersOpen((v) => !v)}
        onSnapshot={() => void takeSnapshot()}
      />
    );
  }

  const showPanels =
    Boolean(camera) &&
    (source === "recorded" ? Boolean(clip) : Boolean(live.data?.available));

  return (
    <>
      <PageHeader
        title={t("nav.screen")}
        description={t("screen.description")}
        badge={<ReadOnlyBadge />}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl<Source>
              aria-label={t("screen.sourceLabel")}
              value={source}
              onChange={(v) => update({ source: v, clipId: null })}
              options={[
                { value: "live", label: t("screen.live.label") },
                { value: "recorded", label: t("screen.recorded") },
              ]}
            />
            <div className="w-56">
              <Select
                aria-label={t("screen.cameraLabel")}
                value={camera?.id ?? ""}
                onChange={(e) =>
                  update({ cameraId: e.target.value, clipId: null })
                }
              >
                {cameras.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.status === "offline" ? ` (${t("status.offline")})` : ""}
                  </option>
                ))}
              </Select>
            </div>
            {source === "recorded" && (clips.data?.length ?? 0) > 0 && (
              <div className="w-64">
                <Select
                  aria-label={t("screen.clipLabel")}
                  value={clip?.id ?? ""}
                  onChange={(e) => update({ clipId: e.target.value })}
                >
                  {clips.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {f.dateTime(c.startedAt)} ·{" "}
                      {f.number(Math.round(c.durationSec * 10) / 10)}{" "}
                      {t("units.secondsShort")}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>
        }
      />

      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 [&>*]:min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex flex-col gap-3">
            {source === "live" && live.data?.available && (
              <div className="flex gap-2">
                <Badge
                  tone="danger"
                  dot
                  className="[&>span:first-child]:motion-safe:animate-pulse"
                >
                  {t("screen.live.label")}
                </Badge>
                {live.data.simulated && (
                  <Badge tone="neutral">{t("screen.simulated")}</Badge>
                )}
              </div>
            )}
            {overlay.isError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-card border border-warning/45 bg-warning/12 px-4 py-3 text-sm text-fg"
              >
                <TriangleAlert
                  className="size-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                {t("screen.overlayError")}
              </div>
            )}
            {player}
            {overlay.data?.simulated && source === "recorded" && (
              <div>
                <Badge tone="neutral">{t("screen.simulatedOverlay")}</Badge>
              </div>
            )}
          </div>

          {showPanels && (
            <div className="flex flex-col gap-4">
              <DetectionsPanel
                detections={frameDetections}
                onCorrect={setCorrecting}
              />
              {layersOpen && (
                <Panel title={t("screen.layers")}>
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {LAYER_KEYS.map((key) => (
                      <li key={key}>
                        <Switch
                          checked={layers[key]}
                          onCheckedChange={(on) => setLayer(key, on)}
                          label={t(`screen.layer.${key}`)}
                        />
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          )}
        </div>

        <section aria-label={t("screen.camerasStrip")}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t("screen.camerasStrip")}
          </h2>
          {cameras.isPending ? (
            <Skeleton className="h-28 w-full" />
          ) : (
            <ul className="flex gap-3 overflow-x-auto pb-2">
              {cameras.data?.map((c) => (
                <li key={c.id}>
                  <CameraThumb
                    camera={c}
                    selected={c.id === camera?.id}
                    disabled={source === "live" && c.status === "offline"}
                    onSelect={() => update({ cameraId: c.id, clipId: null })}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <CorrectDetectionDialog
        detection={correcting}
        clipId={overlayClipId ?? ""}
        open={correcting !== null}
        onOpenChange={(open) => !open && setCorrecting(null)}
      />
    </>
  );
}
