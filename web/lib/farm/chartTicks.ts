import { monthTicks } from "@/lib/chart";

// About five round tick values inside [min, max].
export function niceTicks(min: number, max: number): number[] {
  const span = max - min;
  if (!(span > 0)) return [min];
  const raw = span / 5;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / unit) * unit; v <= max + 1e-9; v += unit) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

export const monthMs = (month: string): number => Date.parse(`${month}-01T00:00:00Z`);
export const dayMs = (day: string): number => Date.parse(`${day}T00:00:00Z`);

// Month-start ticks, thinned so labels do not collide (at most `max`).
export function thinMonthTicks(fromMs: number, toMs: number, max: number, label: (ms: number) => string) {
  const all = monthTicks(fromMs, toMs);
  const step = Math.max(1, Math.ceil(all.length / max));
  return all.filter((_, i) => i % step === 0).map((x) => ({ x, label: label(x) }));
}
