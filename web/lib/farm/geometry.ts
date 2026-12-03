import type { Polygon } from "./schemas";

const R = 6_371_008.8;
const rad = (d: number) => (d * Math.PI) / 180;
export const MIN_AREA_HA = 0.01;
export const MAX_AREA_HA = 50_000;

function ringArea(ring: number[][]): number {
  let total = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1 = 0, lat1 = 0] = ring[i] ?? [];
    const [lon2 = 0, lat2 = 0] = ring[i + 1] ?? [];
    total += rad(lon2 - lon1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }
  return (Math.abs(total) * R * R) / 2;
}

// Spherical polygon area in hectares (the same formula as the backend).
export function areaHa(p: Polygon): number {
  const [outer, ...holes] = p.coordinates;
  if (!outer) return 0;
  return (ringArea(outer) - holes.reduce((s, h) => s + ringArea(h), 0)) / 10_000;
}

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const validPos = (c: unknown): c is number[] =>
  Array.isArray(c) && c.length >= 2 && num(c[0]) && num(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90;

function toPolygon(rings: unknown): Polygon | null {
  if (!Array.isArray(rings) || rings.length === 0) return null;
  const out: number[][][] = [];
  for (const ring of rings) {
    if (!Array.isArray(ring) || !ring.every(validPos)) return null;
    const pts = (ring as number[][]).map((c) => [c[0] as number, c[1] as number]);
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (first && last && (first[0] !== last[0] || first[1] !== last[1])) pts.push([...first]);
    if (pts.length < 4) return null;
    out.push(pts);
  }
  return { type: "Polygon", coordinates: out };
}

// One polygon out of GeoJSON: Polygon, Feature, FeatureCollection, or a MultiPolygon with one part.
export function extractPolygon(obj: unknown): Polygon | null {
  if (!obj || typeof obj !== "object") return null;
  const o = obj as { type?: string; geometry?: unknown; features?: unknown[]; coordinates?: unknown };
  if (o.type === "Feature") return extractPolygon(o.geometry);
  if (o.type === "FeatureCollection") {
    for (const f of o.features ?? []) {
      const p = extractPolygon(f);
      if (p) return p;
    }
    return null;
  }
  if (o.type === "MultiPolygon" && Array.isArray(o.coordinates) && o.coordinates.length === 1) {
    return toPolygon(o.coordinates[0]);
  }
  if (o.type === "Polygon") return toPolygon(o.coordinates);
  return null;
}

function kmlCoordinates(text: string): number[][] {
  return text
    .trim()
    .split(/\s+/)
    .map((tuple) => tuple.split(",").map(Number))
    .filter((c) => c.length >= 2 && c.every(Number.isFinite))
    .map((c) => [c[0] as number, c[1] as number]);
}

// KML holds longitude,latitude[,altitude] tuples. The first Polygon is used; its inner rings become holes.
export function parseKml(text: string): Polygon | null {
  const polygon = /<(?:\w+:)?Polygon[\s>][\s\S]*?<\/(?:\w+:)?Polygon>/i.exec(text)?.[0];
  if (!polygon) return null;
  const rings = [...polygon.matchAll(/<(?:\w+:)?coordinates[^>]*>([\s\S]*?)<\/(?:\w+:)?coordinates>/gi)].map((m) =>
    kmlCoordinates(m[1] ?? ""),
  );
  return toPolygon(rings);
}

// Reads a GeoJSON or KML file body. Anything else is not a contour.
export function parseContourText(text: string, fileName: string): Polygon | null {
  if (fileName.toLowerCase().endsWith(".kml") || text.trimStart().startsWith("<")) return parseKml(text);
  try {
    return extractPolygon(JSON.parse(text));
  } catch {
    return null;
  }
}

// "lat, lon" per line (comma or semicolon, decimal comma allowed). Returns a closed polygon,
// or an error code: need_three (fewer than 3 points) or bad_line (with the 1-based line number).
export type CoordsResult = { polygon: Polygon } | { error: "need_three" } | { error: "bad_line"; line: number };

export function parseCoordinates(text: string): CoordsResult {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  const ring: number[][] = [];
  for (const [i, raw] of lines.entries()) {
    const m = raw.trim().replace(/,(?=\d)/g, ".").match(/^(-?\d+(?:\.\d+)?)\s*[;,\s]\s*(-?\d+(?:\.\d+)?)$/);
    if (!m) return { error: "bad_line", line: i + 1 };
    const lat = Number(m[1]);
    const lon = Number(m[2]);
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return { error: "bad_line", line: i + 1 };
    ring.push([lon, lat]);
  }
  const polygon = toPolygon([ring]);
  return polygon ? { polygon } : { error: "need_three" };
}

export function formatCoordinates(p: Polygon): string {
  const ring = p.coordinates[0] ?? [];
  const open = ring.length > 1 ? ring.slice(0, -1) : ring;
  return open.map((c) => `${(c[1] ?? 0).toFixed(6)}, ${(c[0] ?? 0).toFixed(6)}`).join("\n");
}

export function bboxOf(p: Polygon): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x = 0, y = 0] of p.coordinates[0] ?? []) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return [minX, minY, maxX, maxY];
}

// Outline points scaled into a box, for the SVG preview. Longitude is shrunk by cos(latitude).
export function outlinePoints(p: Polygon, size: number, pad = 4): string {
  const [minX, minY, maxX, maxY] = bboxOf(p);
  const k = Math.cos(rad((minY + maxY) / 2));
  const w = Math.max((maxX - minX) * k, 1e-9);
  const h = Math.max(maxY - minY, 1e-9);
  const scale = (size - 2 * pad) / Math.max(w, h);
  const ox = (size - w * scale) / 2;
  const oy = (size - h * scale) / 2;
  return (p.coordinates[0] ?? [])
    .map(([x = 0, y = 0]) => `${(ox + (x - minX) * k * scale).toFixed(1)},${(size - oy - (y - minY) * scale).toFixed(1)}`)
    .join(" ");
}

export type GeometryProblem = "none" | "too_small" | "too_big";
export function areaProblem(p: Polygon | null): GeometryProblem {
  if (!p) return "none";
  const a = areaHa(p);
  return a <= MIN_AREA_HA ? "too_small" : a > MAX_AREA_HA ? "too_big" : "none";
}
