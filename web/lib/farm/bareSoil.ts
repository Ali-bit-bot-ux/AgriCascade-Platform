import type { BareMonth } from "./schemas";

const STOPS: [number, number, number][] = [
  [244, 239, 224],
  [226, 176, 87],
  [176, 92, 44],
  [92, 44, 26],
];

// Exposure 0..1 as a colour. Light = little bare soil under wind and dryness, dark = a lot.
export function exposureColor(value: number): string {
  const v = Math.min(1, Math.max(0, value)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(v));
  const f = v - i;
  const a = STOPS[i] as [number, number, number];
  const b = STOPS[i + 1] as [number, number, number];
  const mix = a.map((c, k) => Math.round(c + (((b[k] as number) - c) * f))) as [number, number, number];
  return `rgb(${mix.join(",")})`;
}

export function inkFor(value: number): string {
  const [r, g, b] = exposureColor(value).match(/\d+/g)?.map(Number) ?? [0, 0, 0];
  return (0.299 * (r ?? 0) + 0.587 * (g ?? 0) + 0.114 * (b ?? 0)) / 255 > 0.6 ? "#20382b" : "#ffffff";
}

// Value shown in a heat-map cell: only months with a computed exposure have one.
export function cellValue(cell: BareMonth | undefined): number | null {
  return cell && cell.state === "ok" ? cell.exposure : null;
}

// Month number of a "MM-DD" string from the cover-crop windows.
export function monthDay(value: string): { month: number; day: number } | null {
  const [m, d] = value.split("-").map(Number);
  return m && d && m >= 1 && m <= 12 ? { month: m, day: d } : null;
}
