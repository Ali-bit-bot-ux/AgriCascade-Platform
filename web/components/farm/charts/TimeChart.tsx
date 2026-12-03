"use client";
import { bandPath, extent, linePath, linear } from "@/lib/chart";
import { niceTicks } from "@/lib/farm/chartTicks";
import { useI18n } from "../../I18n";

// Hand-written SVG in the style of the slice 1 signal chart (no chart library): about 2 KB of
// markup per chart, nothing to load, text and keyboard friendly. Every chart has a table next to it.
export type Series =
  | { kind: "bars"; label: string; color: string; barWidth: number; pts: { x: number; y: number | null; mark?: boolean; faded?: boolean }[] }
  | { kind: "line"; label: string; color: string; dashed?: boolean; pts: { x: number; y: number | null }[] }
  | { kind: "dots"; label: string; color: string; pts: { x: number; y: number | null }[] }
  | { kind: "band"; label: string; color: string; pts: { x: number; lo: number | null; hi: number | null }[] };

export type Tick = { x: number; label: string };
const W = 640;
const H = 250;
const M = { left: 48, right: 12, top: 12, bottom: 34 };

function values(series: Series[]): (number | null)[] {
  return series.flatMap((s) => (s.kind === "band" ? s.pts.flatMap((p) => [p.lo, p.hi]) : s.pts.map((p) => p.y)));
}

export function TimeChart({
  title,
  unit,
  series,
  ticks,
  digits = 0,
  zero = false,
  refLine,
  empty,
}: {
  title: string;
  unit: string;
  series: Series[];
  ticks: Tick[];
  digits?: number;
  zero?: boolean;
  refLine?: { y: number; label: string };
  empty: string;
}) {
  const { fmt } = useI18n();
  const range = extent([...values(series), ...(zero ? [0] : []), ...(refLine ? [refLine.y] : [])]);
  const xs = series.flatMap((s) => s.pts.map((p) => p.x));
  if (!range || xs.length === 0) return <p className="notice">{empty}</p>;
  const pad = (range[1] - range[0]) * 0.08 || 1;
  const [y0, y1] = [zero ? Math.min(0, range[0]) : range[0] - pad, range[1] + pad];
  const slack = Math.max(...series.map((s) => (s.kind === "bars" ? s.barWidth : 0)), 0) / 2;
  const sx = linear(Math.min(...xs) - slack, Math.max(...xs) + slack, M.left, W - M.right);
  const sy = linear(y0, y1, H - M.bottom, M.top);
  const plotW = W - M.left - M.right;
  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}, ${unit}`}>
        <rect x={M.left} y={M.top} width={plotW} height={H - M.top - M.bottom} fill="#fff" stroke="#c8d6c4" />
        {niceTicks(y0, y1).map((v) => (
          <g key={v}>
            <line x1={M.left} x2={W - M.right} y1={sy(v)} y2={sy(v)} stroke="#e3ebdf" />
            <text x={M.left - 6} y={sy(v) + 4} textAnchor="end">
              {fmt.num(v, digits)}
            </text>
          </g>
        ))}
        {ticks.map((tk) => (
          <text key={tk.x} x={sx(tk.x)} y={H - 12} textAnchor="middle">
            {tk.label}
          </text>
        ))}
        {series.map((s) => {
          if (s.kind === "band") {
            const d = bandPath(s.pts.map((p) => ({ x: sx(p.x), lo: p.lo === null ? null : sy(p.lo), hi: p.hi === null ? null : sy(p.hi) })));
            return d ? <path key={s.label} d={d} fill={s.color} opacity={0.6} /> : null;
          }
          if (s.kind === "bars") {
            const w = Math.max(2, Math.abs(sx(s.barWidth) - sx(0)) * 0.7);
            return (
              <g key={s.label}>
                {s.pts.map((p) =>
                  p.y === null ? null : (
                    <rect
                      key={p.x}
                      x={sx(p.x) - w / 2}
                      y={Math.min(sy(p.y), sy(Math.max(0, y0)))}
                      width={w}
                      height={Math.abs(sy(Math.max(0, y0)) - sy(p.y))}
                      fill={s.color}
                      opacity={p.faded ? 0.4 : 1}
                      stroke={p.mark ? "#20382b" : "none"}
                      strokeWidth={p.mark ? 2 : 0}
                    />
                  ),
                )}
              </g>
            );
          }
          if (s.kind === "dots") {
            return (
              <g key={s.label}>
                {s.pts.map((p) =>
                  p.y === null ? null : <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r={2.6} fill={s.color} />,
                )}
              </g>
            );
          }
          return (
            <path
              key={s.label}
              d={linePath(s.pts.map((p) => ({ x: sx(p.x), y: p.y === null ? null : sy(p.y) })))}
              fill="none"
              stroke={s.color}
              strokeWidth={2.2}
              strokeLinejoin="round"
              strokeDasharray={s.dashed ? "6 4" : undefined}
            />
          );
        })}
        {refLine && (
          <g>
            <line x1={M.left} x2={W - M.right} y1={sy(refLine.y)} y2={sy(refLine.y)} stroke="#9b2c1f" strokeDasharray="7 4" strokeWidth={1.6} />
            <text x={W - M.right - 4} y={sy(refLine.y) - 5} textAnchor="end">
              {refLine.label}
            </text>
          </g>
        )}
      </svg>
      <ul className="legend">
        {series.map((s) => (
          <li key={s.label}>
            <svg width="22" height="10" aria-hidden="true">
              {s.kind === "band" || s.kind === "bars" ? (
                <rect width="22" height="10" fill={s.color} opacity={s.kind === "band" ? 0.6 : 1} />
              ) : s.kind === "dots" ? (
                <circle cx="11" cy="5" r="3.5" fill={s.color} />
              ) : (
                <line x1="0" x2="22" y1="5" y2="5" stroke={s.color} strokeWidth="2.4" strokeDasharray={s.dashed ? "5 3" : undefined} />
              )}
            </svg>
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
