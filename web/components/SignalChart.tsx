"use client";
import { useEffect, useRef, useState } from "react";
import type { Signal } from "@/lib/schemas";
import { toMs } from "@/lib/format";
import {
  extent,
  linear,
  midpointMs,
  monthTicks,
} from "@/lib/chart";
import { useI18n } from "./I18n";
import { ChartPanel, type Row } from "./ChartPanel";

const SMAI_LINE = "#204330";
const SMAI_BAND = "#bfd8c3";
const NDVI_LINE = "#7a4b00";
const NDVI_BAND = "#ecd3a2";
const THRESHOLD = "#9b2c1f";

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(300, Math.floor(entry.contentRect.width)));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

export function chartRows(signal: Signal): { smai: Row[]; ndvi: Row[] } {
  return {
    smai: signal.smai.map((d) => ({ x: toMs(d.end), med: d.median, lo: d.p25, hi: d.p75 })),
    ndvi: signal.ndvi.map((d) => ({
      x: midpointMs(d.start, d.end),
      med: d.median_z,
      lo: d.p25_z,
      hi: d.p75_z,
    })),
  };
}

export function SignalChart({ signal }: { signal: Signal }) {
  const { t, fmt } = useI18n();
  const { ref, width } = useWidth();
  const { smai, ndvi } = chartRows(signal);
  const threshold = signal.rule.threshold;

  const xs = [...smai, ...ndvi].map((r) => r.x);
  const xRange = extent(xs);
  const smaiRange = extent([...smai.flatMap((r) => [r.lo, r.hi, r.med]), threshold, 0]);
  const ndviRange = extent([...ndvi.flatMap((r) => [r.lo, r.hi, r.med]), 0]);

  const left = 40;
  const right = 10;
  const panelH = 170;
  const gap = 34;
  const top = 22;
  const axisH = 28;
  const height = top + panelH + gap + panelH + axisH;
  const plotW = width - left - right;

  const summary = t("chartDesc", {
    smaiMin: fmt.num(extent(smai.map((r) => r.med))?.[0] ?? null, 1),
    smaiMax: fmt.num(extent(smai.map((r) => r.med))?.[1] ?? null, 1),
    threshold: fmt.num(threshold, 1),
    ndviMin: fmt.num(extent(ndvi.map((r) => r.med))?.[0] ?? null, 1),
    ndviMax: fmt.num(extent(ndvi.map((r) => r.med))?.[1] ?? null, 1),
  });

  if (!xRange || !smaiRange || !ndviRange) {
    return <p className="notice">{t("noData")}</p>;
  }
  const sx = linear(xRange[0], xRange[1], left, left + plotW);
  const geo = { left, plotW, panelH, sx };
  const axisY = top + panelH + gap + panelH;
  return (
    <div ref={ref} className="chart-wrap">
      <svg
        role="img"
        aria-label={`${t("chartTitle")}. ${summary}`}
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
      >
        <ChartPanel
          geo={geo}
          fmt={fmt}
          title={t("chartSmaiTitle")}
          rows={smai}
          domain={smaiRange}
          y0={top}
          line={SMAI_LINE}
          band={SMAI_BAND}
          refLine={threshold}
          refLabel={t("legendThreshold", { threshold: fmt.num(threshold, 1) })}
        />
        <ChartPanel
          geo={geo}
          fmt={fmt}
          title={t("chartNdviTitle")}
          rows={ndvi}
          domain={ndviRange}
          y0={top + panelH + gap}
          line={NDVI_LINE}
          band={NDVI_BAND}
          refLine={0}
          refLabel={t("legendZero")}
        />
        {monthTicks(xRange[0], xRange[1]).map((ms) => (
          <g key={ms}>
            <line x1={sx(ms)} x2={sx(ms)} y1={axisY} y2={axisY + 5} stroke="#6b7d6f" />
            <text x={sx(ms)} y={axisY + 19} textAnchor="middle">
              {fmt.month(ms)}
            </text>
          </g>
        ))}
      </svg>
      <ul className="legend">
        <li>
          <svg width="22" height="10" aria-hidden="true">
            <line x1="0" x2="22" y1="5" y2="5" stroke={SMAI_LINE} strokeWidth="2.5" />
          </svg>
          {t("legendMedian")}
        </li>
        <li>
          <svg width="22" height="12" aria-hidden="true">
            <rect width="22" height="12" fill={SMAI_BAND} />
          </svg>
          {t("legendBand")}
        </li>
        <li>
          <svg width="22" height="10" aria-hidden="true">
            <line x1="0" x2="22" y1="5" y2="5" stroke={THRESHOLD} strokeWidth="2" strokeDasharray="6 3" />
          </svg>
          {t("legendThreshold", { threshold: fmt.num(threshold, 1) })}
        </li>
      </ul>
    </div>
  );
}
