import { useState } from "react";
import type { PoseKeypoint } from "@raai/types";
import { readToken } from "./tokens";
import { Skeleton } from "./Skeleton";
import { cn } from "./cn";

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageViewerProps {
  imageUrl: string;
  alt: string;
  keypoints?: PoseKeypoint[];
  boundingBox?: BoundingBox;
  /** 0-1 confidence threshold below which a keypoint is drawn faded. */
  keypointConfidenceThreshold?: number;
  className?: string;
}

/**
 * Image + bounding-box/keypoint overlay, shared by the Predictions detail
 * modal, Cow profile and the Labeling Tool (spec §5.6, §7.4, §7.10). Colors
 * come from the live design tokens, never a hardcoded hex value.
 */
export function ImageViewer({
  imageUrl,
  alt,
  keypoints = [],
  boundingBox,
  keypointConfidenceThreshold = 0.3,
  className,
}: ImageViewerProps) {
  const [naturalSize, setNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const boxColor = readToken("warning");
  const dotColor = readToken("primary");

  return (
    <div className={cn("relative inline-block max-w-full", className)}>
      {!naturalSize && <Skeleton className="aspect-video w-full" />}
      <img
        src={imageUrl}
        alt={alt}
        className={cn(
          "block max-w-full rounded-card",
          !naturalSize && "hidden",
        )}
        onLoad={(e) => {
          const img = e.currentTarget;
          setNaturalSize({
            width: img.naturalWidth,
            height: img.naturalHeight,
          });
        }}
      />
      {naturalSize && (
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox={`0 0 ${naturalSize.width} ${naturalSize.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {boundingBox && (
            <rect
              x={boundingBox.x}
              y={boundingBox.y}
              width={boundingBox.width}
              height={boundingBox.height}
              fill="none"
              stroke={boxColor}
              strokeWidth={Math.max(naturalSize.width * 0.004, 2)}
            />
          )}
          {keypoints.map((kp, index) => (
            <circle
              key={index}
              cx={kp.x}
              cy={kp.y}
              r={Math.max(naturalSize.width * 0.006, 3)}
              fill={dotColor}
              opacity={kp.score >= keypointConfidenceThreshold ? 1 : 0.35}
            />
          ))}
        </svg>
      )}
    </div>
  );
}
