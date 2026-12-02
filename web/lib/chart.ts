import { toMs } from "./format";

export type Pt = { x: number; y: number | null };
export type Band = { x: number; lo: number | null; hi: number | null };

export function linear(d0: number, d1: number, r0: number, r1: number) {
  const span = d1 - d0 || 1;
  return (v: number) => r0 + ((v - d0) / span) * (r1 - r0);
}

export function extent(values: (number | null)[]): [number, number] | null {
  const real = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (real.length === 0) return null;
  return [Math.min(...real), Math.max(...real)];
}

// A line that breaks where a value is missing instead of connecting across the gap.
export function linePath(points: Pt[]): string {
  let path = "";
  let pen = false;
  for (const p of points) {
    if (p.y === null) {
      pen = false;
      continue;
    }
    path += `${pen ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    pen = true;
  }
  return path;
}

// Filled band between two lines, one closed shape per unbroken run.
export function bandPath(points: Band[]): string {
  const runs: Band[][] = [];
  let run: Band[] = [];
  for (const p of points) {
    if (p.lo === null || p.hi === null) {
      if (run.length) runs.push(run);
      run = [];
    } else run.push(p);
  }
  if (run.length) runs.push(run);
  return runs
    .map((r) => {
      const top = r.map((p) => `${p.x.toFixed(1)} ${(p.hi as number).toFixed(1)}`);
      const bottom = [...r]
        .reverse()
        .map((p) => `${p.x.toFixed(1)} ${(p.lo as number).toFixed(1)}`);
      return `M${[...top, ...bottom].join("L")}Z`;
    })
    .join("");
}

// Whole-number ticks that cover the domain.
export function integerTicks(min: number, max: number): number[] {
  const first = Math.ceil(min);
  const last = Math.floor(max);
  const step = Math.max(1, Math.ceil((last - first) / 5));
  const ticks: number[] = [];
  for (let v = first; v <= last; v += step) ticks.push(v);
  return ticks;
}

// First day of each month inside the range.
export function monthTicks(fromMs: number, toMsValue: number): number[] {
  const out: number[] = [];
  const start = new Date(fromMs);
  let y = start.getUTCFullYear();
  let m = start.getUTCMonth();
  for (;;) {
    const ms = Date.UTC(y, m, 1);
    if (ms > toMsValue) break;
    if (ms >= fromMs) out.push(ms);
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return out;
}

export function midpointMs(start: string, end: string): number {
  return (toMs(start) + toMs(end)) / 2;
}