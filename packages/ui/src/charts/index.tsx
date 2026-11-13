import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { readChartTokens } from "../tokens";
import { Skeleton } from "../Skeleton";
import { cn } from "../cn";

/**
 * Chart primitives (spec §5.6 "Charts"). Every chart:
 *  - reads its colors from the live design tokens (never a hex value),
 *  - names every series in human language (never a raw key such as `avgWeightKg`, D-017),
 *  - is `role="img"` with an `aria-label` AND is followed by a visually hidden
 *    data table carrying the same numbers (so the data is never trapped in pixels),
 *  - has a fixed height and shows a skeleton while loading.
 * Dates and numbers are formatted by caller-supplied functions bound to the
 * active language (`formatDate`, `formatValue`) — this package stays i18n-free.
 */

export type ChartTone = "primary" | "warning" | "danger" | "info" | "muted";

type Tokens = ReturnType<typeof readChartTokens>;

function toneColor(tokens: Tokens, tone: ChartTone): string {
  return tone === "muted" ? tokens.fgMuted : tokens[tone];
}

/** Re-reads the CSS custom properties after mount so charts always match the theme. */
function useChartTokens(): Tokens {
  const [tokens, setTokens] = useState<Tokens>(() => readChartTokens());
  useEffect(() => {
    setTokens(readChartTokens());
  }, []);
  return tokens;
}

interface ChartTable {
  caption: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

interface FrameProps {
  /** Describes what the chart shows AND its headline takeaway. */
  ariaLabel: string;
  height: number;
  isLoading?: boolean;
  table: ChartTable;
  children: ReactNode;
  className?: string;
}

function ChartFrame({
  ariaLabel,
  height,
  isLoading,
  table,
  children,
  className,
}: FrameProps) {
  if (isLoading) {
    return (
      <Skeleton
        className={cn("w-full rounded-card", className)}
        style={{ height }}
      />
    );
  }
  return (
    <div className={className}>
      <div
        role="img"
        aria-label={ariaLabel}
        style={{ height }}
        className="w-full"
        dir="ltr"
      >
        {/* The label above and the table below carry the information; the drawn chart is decoration for assistive tech. */}
        <div aria-hidden="true" className="size-full">
          {children}
        </div>
      </div>
      {/* Sibling, not child: children of role="img" are presentational and would hide the table from assistive tech. */}
      <div className="sr-only">
        <table>
          <caption>{table.caption}</caption>
          <thead>
            <tr>
              {table.headers.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ChartLegend({
  items,
}: {
  items: Array<{ name: string; color: string }>;
}) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted">
      {items.map((item) => (
        <li key={item.name} className="inline-flex items-center gap-2">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: item.color }}
            aria-hidden="true"
          />
          {item.name}
        </li>
      ))}
    </ul>
  );
}

interface TooltipPayload {
  name?: string;
  value?: number | string;
  color?: string;
}

function ChartTooltip({
  active,
  payload,
  label,
  formatLabel,
  formatValue,
}: {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string | number;
  formatLabel?: (label: string) => string;
  formatValue?: (value: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-control border border-line-strong bg-raised px-3 py-2 text-xs text-fg shadow-popover">
      {label !== undefined && (
        <p className="mb-1 font-medium">
          {formatLabel ? formatLabel(String(label)) : label}
        </p>
      )}
      {payload.map((entry, i) => (
        <p key={i} className="flex items-center gap-1.5 text-fg-muted">
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: entry.color }}
            aria-hidden="true"
          />
          {entry.name}:{" "}
          <span className="tabular-nums text-fg">
            {typeof entry.value === "number" && formatValue
              ? formatValue(entry.value)
              : entry.value}
          </span>
        </p>
      ))}
    </div>
  );
}

export interface LineSeries {
  /** Data key in each row. */
  key: string;
  /** Human name, shown in the legend, tooltip and table — never the raw key. */
  name: string;
  tone: ChartTone;
}

export interface LineTrendChartProps<
  Row extends Record<string, string | number>,
> {
  data: Row[];
  xKey: keyof Row & string;
  xLabel?: string;
  series: LineSeries[];
  ariaLabel: string;
  formatX?: (value: string) => string;
  formatValue?: (value: number) => string;
  yUnit?: string;
  /** Fixed value-axis range; omit to let the chart pick one. A near-flat series needs padding or it looks wild. */
  yDomain?: [number, number];
  height?: number;
  isLoading?: boolean;
  className?: string;
}

/** Multi-series line chart: weight trends (Farm Detail, Cow profile) and training loss curves (Experiment detail). */
export function LineTrendChart<Row extends Record<string, string | number>>({
  data,
  xKey,
  xLabel,
  series,
  ariaLabel,
  formatX,
  formatValue,
  yUnit,
  yDomain,
  height = 240,
  isLoading,
  className,
}: LineTrendChartProps<Row>) {
  const t = useChartTokens();
  const fx = (v: string | number) => (formatX ? formatX(String(v)) : String(v));
  return (
    <ChartFrame
      className={className}
      ariaLabel={ariaLabel}
      height={height}
      isLoading={isLoading}
      table={{
        caption: ariaLabel,
        headers: [xLabel ?? xKey, ...series.map((s) => s.name)],
        rows: data.map((row) => [
          fx(row[xKey]),
          ...series.map((s) =>
            formatValue ? formatValue(Number(row[s.key])) : row[s.key],
          ),
        ]),
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          accessibilityLayer={false}
          data={data}
          margin={{ top: 8, right: 8, bottom: 8, left: 0 }}
        >
          <CartesianGrid stroke={t.line} vertical={false} />
          <XAxis
            dataKey={xKey}
            tickFormatter={fx}
            tick={{ fontSize: 12, fill: t.fgMuted }}
            stroke={t.line}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 12, fill: t.fgMuted }}
            stroke={t.line}
            tickLine={false}
            unit={yUnit ? ` ${yUnit}` : undefined}
            domain={yDomain ?? ["auto", "auto"]}
            width={56}
          />
          <Tooltip
            content={
              <ChartTooltip formatLabel={fx} formatValue={formatValue} />
            }
            cursor={{ stroke: t.lineStrong }}
          />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={toneColor(t, s.tone)}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      {series.length > 1 && (
        <ChartLegend
          items={series.map((s) => ({
            name: s.name,
            color: toneColor(t, s.tone),
          }))}
        />
      )}
    </ChartFrame>
  );
}

export interface BarDatum {
  label: string;
  value: number;
}

export interface BarDistributionChartProps {
  data: BarDatum[];
  /** Human name of what the bars count, e.g. "Cows". */
  seriesName: string;
  xLabel: string;
  ariaLabel: string;
  formatValue?: (value: number) => string;
  tone?: ChartTone;
  height?: number;
  isLoading?: boolean;
  className?: string;
}

/** Histogram / distribution bars — Farm Detail weight distribution (spec §7.3). */
export function BarDistributionChart({
  data,
  seriesName,
  xLabel,
  ariaLabel,
  formatValue,
  tone = "primary",
  height = 240,
  isLoading,
  className,
}: BarDistributionChartProps) {
  const t = useChartTokens();
  return (
    <ChartFrame
      className={className}
      ariaLabel={ariaLabel}
      height={height}
      isLoading={isLoading}
      table={{
        caption: ariaLabel,
        headers: [xLabel, seriesName],
        rows: data.map((d) => [
          d.label,
          formatValue ? formatValue(d.value) : d.value,
        ]),
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          accessibilityLayer={false}
          data={data}
          margin={{ top: 8, right: 8, bottom: 8, left: 0 }}
        >
          <CartesianGrid stroke={t.line} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: t.fgMuted }}
            stroke={t.line}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 12, fill: t.fgMuted }}
            stroke={t.line}
            tickLine={false}
            allowDecimals={false}
            width={40}
          />
          <Tooltip
            content={<ChartTooltip formatValue={formatValue} />}
            cursor={{ fill: t.raised }}
          />
          <Bar
            dataKey="value"
            name={seriesName}
            fill={toneColor(t, tone)}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

export interface DonutSlice {
  /** Human label, e.g. "Healthy". */
  name: string;
  value: number;
  tone: ChartTone;
}

export interface DonutChartProps {
  data: DonutSlice[];
  ariaLabel: string;
  /** Header of the value column in the hidden data table, e.g. "Cows". */
  valueLabel: string;
  nameLabel?: string;
  formatValue?: (value: number) => string;
  /** Big number in the donut hole, e.g. the herd total. */
  centerValue?: ReactNode;
  centerLabel?: ReactNode;
  /** The Dashboard draws its own legend (rows that link to the Cows list), so it hides this one. */
  hideLegend?: boolean;
  height?: number;
  isLoading?: boolean;
  className?: string;
}

/** Herd health donut — Healthy / Suspected / Sick (spec §7.2). The legend always names and counts each slice. */
export function DonutChart({
  data,
  ariaLabel,
  valueLabel,
  nameLabel = "Status",
  formatValue,
  centerValue,
  centerLabel,
  hideLegend = false,
  height = 220,
  isLoading,
  className,
}: DonutChartProps) {
  const t = useChartTokens();
  return (
    <ChartFrame
      className={className}
      ariaLabel={ariaLabel}
      height={height}
      isLoading={isLoading}
      table={{
        caption: ariaLabel,
        headers: [nameLabel, valueLabel],
        rows: data.map((d) => [
          d.name,
          formatValue ? formatValue(d.value) : d.value,
        ]),
      }}
    >
      <div className="relative h-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart accessibilityLayer={false}>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius="62%"
              outerRadius="90%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
              rootTabIndex={-1}
            >
              {data.map((slice) => (
                <Cell key={slice.name} fill={toneColor(t, slice.tone)} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip formatValue={formatValue} />} />
          </PieChart>
        </ResponsiveContainer>
        {(centerValue !== undefined || centerLabel) && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            {centerValue !== undefined && (
              <span className="font-mono text-3xl font-semibold leading-none tabular-nums text-fg">
                {centerValue}
              </span>
            )}
            {centerLabel && (
              <span className="mt-1 text-xs text-fg-muted">{centerLabel}</span>
            )}
          </div>
        )}
      </div>
      {!hideLegend && (
        <ChartLegend
          items={data.map((d) => ({
            name: `${d.name} · ${formatValue ? formatValue(d.value) : d.value}`,
            color: toneColor(t, d.tone),
          }))}
        />
      )}
    </ChartFrame>
  );
}

export interface HorizontalBarDatum {
  name: string;
  value: number;
}

/** Simple labelled horizontal bars — Experiments "Compare selected" (MAE per run, lower is better). */
export function HorizontalBars({
  data,
  ariaLabel,
  valueLabel,
  nameLabel = "Name",
  formatValue = (n) => n.toFixed(1),
  tone = "info",
  className,
}: {
  data: HorizontalBarDatum[];
  ariaLabel: string;
  valueLabel: string;
  nameLabel?: string;
  formatValue?: (value: number) => string;
  tone?: ChartTone;
  className?: string;
}) {
  const t = useChartTokens();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className={className}>
      <div role="img" aria-label={ariaLabel} className="flex flex-col gap-2">
        {data.map((d) => (
          <div key={d.name} className="flex items-center gap-3 text-sm">
            <span className="w-32 shrink-0 truncate text-fg-muted">
              {d.name}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-control">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(d.value / max) * 100}%`,
                  backgroundColor: toneColor(t, tone),
                }}
              />
            </div>
            <span className="w-14 shrink-0 text-end font-mono tabular-nums text-fg">
              {formatValue(d.value)}
            </span>
          </div>
        ))}
      </div>
      <div className="sr-only">
        <table>
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th scope="col">{nameLabel}</th>
              <th scope="col">{valueLabel}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.name}>
                <td>{d.name}</td>
                <td>{formatValue(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
