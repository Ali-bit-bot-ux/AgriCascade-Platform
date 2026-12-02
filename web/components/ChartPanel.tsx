"use client";
import { bandPath, integerTicks, linePath, linear } from "@/lib/chart";
import type { Formatter } from "@/lib/format";

export type Row = { x: number; med: number | null; lo: number | null; hi: number | null };
export type Geometry = {
  left: number;
  plotW: number;
  panelH: number;
  sx: (ms: number) => number;
};

const THRESHOLD = "#9b2c1f";

// One stacked panel of the chart: band (25 to 75 percent), median line, one reference line.
export function ChartPanel({
  geo,
  fmt,
  title,
  rows,
  domain,
  y0,
  line,
  band,
  refLine,
  refLabel,
}: {
  geo: Geometry;
  fmt: Formatter;
  title: string;
  rows: Row[];
  domain: [number, number];
  y0: number;
  line: string;
  band: string;
  refLine: number;
  refLabel: string;
}) {
  const { left, plotW, panelH, sx } = geo;
  const d0 = domain[0] - 0.3;
  const d1 = domain[1] + 0.3;
  const sy = linear(d0, d1, y0 + panelH, y0);
  const bandD = bandPath(
    rows.map((r) => ({
      x: sx(r.x),
      lo: r.lo === null ? null : sy(r.lo),
      hi: r.hi === null ? null : sy(r.hi),
    })),
  );
  const lineD = linePath(rows.map((r) => ({ x: sx(r.x), y: r.med === null ? null : sy(r.med) })));
  const isZero = refLine === 0;
  return (
    <g>
      <text x={left} y={y0 - 8} className="panel-title">
        {title}
      </text>
      <rect x={left} y={y0} width={plotW} height={panelH} fill="#fff" stroke="#c8d6c4" />
      {integerTicks(d0, d1).map((v) => (
        <g key={v}>
          <line x1={left} x2={left + plotW} y1={sy(v)} y2={sy(v)} stroke="#e3ebdf" />
          <text x={left - 6} y={sy(v) + 4} textAnchor="end">
            {fmt.num(v, 0)}
          </text>
        </g>
      ))}
      {bandD && <path d={bandD} fill={band} opacity={0.85} />}
      <line
        x1={left}
        x2={left + plotW}
        y1={sy(refLine)}
        y2={sy(refLine)}
        stroke={isZero ? "#6b7d6f" : THRESHOLD}
        strokeWidth={isZero ? 1.2 : 2}
        strokeDasharray={isZero ? "2 3" : "7 4"}
      />
      <text x={left + plotW - 4} y={sy(refLine) - 5} textAnchor="end">
        {refLabel}
      </text>
      <path d={lineD} fill="none" stroke={line} strokeWidth={2.5} strokeLinejoin="round" />
      {rows.map((r) =>
        r.med === null ? null : (
          <circle key={r.x} cx={sx(r.x)} cy={sy(r.med)} r={3.2} fill={line} stroke="#fff" strokeWidth={1} />
        ),
      )}
    </g>
  );
}