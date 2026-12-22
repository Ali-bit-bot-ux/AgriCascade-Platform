import type { FarmConfig, FieldRecord } from "./schemas";
import type { RotationParam, Variant } from "./rotationSchemas";

export const weightIds = ["income", "risk", "soil", "water"] as const;
export type Weights = Record<(typeof weightIds)[number], number>;
// Own importance of each criterion, from 0 (does not matter) to this.
export const MAX_WEIGHT = 5;

export type RotationSettings = {
  priority: string;
  // The user's own importance levels; null uses the weights of the priority.
  weights: Weights | null;
  horizon: number;
  // A dry year of this field for the stress test; null lets the model choose.
  stressYear: number | null;
  // The user's own rotation next to the ready ones; one crop per year.
  own: string[] | null;
};
type OwnName = { ru: string; kk: string; en: string };
export const OWN_ID = "own";

export function defaultSettings(config: FarmConfig): RotationSettings {
  return { priority: config.priorities[0].id, weights: null, horizon: config.horizon.default_years, stressYear: null, own: null };
}

// Keeps the own rotation as long as the plan: extra years go, missing years repeat it from the start.
export function fitOwn(own: readonly string[], horizon: number): string[] {
  return Array.from({ length: horizon }, (_, i) => own[i % own.length]);
}

// Starts own weights from the chosen priority, so switching to them does not jump to other results.
export function weightsFrom(config: FarmConfig, priority: string): Weights {
  const base = config.priorities.find((p) => p.id === priority)?.weights ?? {};
  const top = Math.max(...weightIds.map((k) => base[k] ?? 0)) || 1;
  const level = (k: (typeof weightIds)[number]) => Math.round(((base[k] ?? 0) / top) * MAX_WEIGHT);
  return { income: level("income"), risk: level("risk"), soil: level("soil"), water: level("water") };
}

// Shares of the score, in 0..1; null when nothing matters and no score is possible.
export function weightShares(weights: Weights): Weights | null {
  const total = weightIds.reduce((sum, k) => sum + weights[k], 0);
  if (total <= 0) return null;
  const share = (k: (typeof weightIds)[number]) => weights[k] / total;
  return { income: share("income"), risk: share("risk"), soil: share("soil"), water: share("water") };
}

// Settings shared by the calculation and by saving it.
function settingsBody(s: RotationSettings, config: FarmConfig, name: OwnName) {
  return {
    priority: s.priority,
    horizon_years: s.horizon,
    ...(s.weights === null ? {} : { weights: s.weights }),
    ...(s.stressYear === null ? {} : { stress_year: s.stressYear }),
    ...(s.own === null
      ? {}
      : {
          variants: [
            ...config.default_variants.map((v) => ({ id: v.id, name: v.name, crops: v.crops })),
            { id: OWN_ID, name, crops: fitOwn(s.own, s.horizon), custom: true },
          ],
        }),
  };
}

export function compareBody(field: FieldRecord, s: RotationSettings, config: FarmConfig, name: OwnName) {
  return { geometry: field.geometry, region: field.region, history: field.history, ...settingsBody(s, config, name) };
}

export function saveBody(title: string, s: RotationSettings, config: FarmConfig, name: OwnName) {
  return { title: title.trim(), ...settingsBody(s, config, name) };
}

export type Scale = { min: number; max: number; at: (value: number) => number };
// One scale for the income ranges of all variants. It always contains zero, so a loss is visible.
export function incomeScale(variants: readonly Variant[]): Scale {
  const values = variants.flatMap((v) => [v.economics.margin_price_minus20_kzt_ha, v.economics.margin_price_plus20_kzt_ha]);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  return { min, max, at: (value) => ((value - min) / span) * 100 };
}

// Every model value behind a variant, once each, unsupported ones first.
export function variantParams(v: Variant): RotationParam[] {
  const all = Object.values(v.scores).flatMap((s) => s.params);
  const unique = [...new Map(all.map((p) => [p.path, p])).values()];
  const rank = (p: RotationParam) => (p.status === "verified" ? 1 : 0);
  return unique.sort((a, b) => rank(a) - rank(b) || a.path.localeCompare(b.path));
}

// "crops.lentil.price_kzt_t" -> value kind and the crop it belongs to.
export function splitParam(path: string, cropIds: readonly string[]): { kind: string; crop: string | null } {
  const parts = path.split(".");
  const kind = parts[parts.length - 1] ?? path;
  if (parts[0] === "crops") return { kind, crop: parts[1] ?? null };
  const before = parts[0] === "predecessors" ? /_after_(.+)$/.exec(parts[1] ?? "")?.[1] : undefined;
  return { kind, crop: before && cropIds.includes(before) ? before : null };
}

// Sources come from a data file; only plain web links become links.
export function safeUrl(url: string | null | undefined): string | null {
  return url && /^https?:\/\//.test(url) ? url : null;
}
