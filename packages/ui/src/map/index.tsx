import "leaflet/dist/leaflet.css";
import { useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import type { Farm } from "@raai/types";
import { readToken } from "../tokens";

export interface FarmMapPoint {
  farm: Farm;
  latitude: number;
  longitude: number;
  /** Herd health summary shown in the pin popup — the whole point of putting farms on a map (spec §7.2). */
  healthSummary?: string;
  /** Pin color: the farm's worst pending health level (primary = all clear, warning = suspected, danger = sick). */
  tone?: "primary" | "warning" | "danger";
}

export interface FarmsMapProps {
  points: FarmMapPoint[];
  onSelectFarm?: (farm: Farm) => void;
  /** Default center when there are no points yet. */
  fallbackCenter?: [number, number];
  className?: string;
}

/** Dark-map marker icons colored with the live design tokens instead of Leaflet's default blue pin. */
function useMarkerIcons() {
  return useMemo(() => {
    const make = (token: string) => {
      const color = readToken(token);
      const ring = readToken("primary-fg");
      return L.divIcon({
        className: "",
        html: `<span style="display:block;width:14px;height:14px;border-radius:9999px;background:${color};border:2px solid ${ring};box-shadow:0 0 0 2px ${color}55"></span>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });
    };
    return {
      primary: make("primary"),
      warning: make("warning"),
      danger: make("danger"),
    };
  }, []);
}

/**
 * Farms map view (spec §7.2). Dark CARTO basemap to match the rest of the
 * app rather than Leaflet's default light OpenStreetMap tiles. `Farm`
 * doesn't carry lat/lng in the shared schema (Mahmoud's `location` is
 * free-text) — geocoding or a schema change is needed before this renders
 * real pins; `points` stays an explicit prop so the caller (mock data, for
 * now) supplies coordinates however that gets resolved.
 */
export function FarmsMap({
  points,
  onSelectFarm,
  fallbackCenter = [30.0444, 31.2357],
  className,
}: FarmsMapProps) {
  const icons = useMarkerIcons();
  const center: [number, number] =
    points.length > 0
      ? [points[0].latitude, points[0].longitude]
      : fallbackCenter;

  return (
    <div
      className={className}
      style={{
        height: 360,
        width: "100%",
        borderRadius: "var(--radius-card)",
        overflow: "hidden",
      }}
    >
      <MapContainer
        center={center}
        zoom={7}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/attributions">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        {points.map(({ farm, latitude, longitude, healthSummary, tone }) => (
          <Marker
            key={farm.id}
            position={[latitude, longitude]}
            icon={icons[tone ?? "primary"]}
            title={farm.name}
            alt={farm.name}
            eventHandlers={{ click: () => onSelectFarm?.(farm) }}
          >
            <Popup>
              <strong>{farm.name}</strong>
              {farm.location && <div>{farm.location}</div>}
              {healthSummary && <div>{healthSummary}</div>}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
