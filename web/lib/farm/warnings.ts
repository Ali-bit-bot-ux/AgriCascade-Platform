import type { DictKey, Vars } from "@/lib/i18n";
import type { DataWarning } from "./schemas";

const known: Record<string, DictKey> = {
  source_unavailable: "warnSourceUnavailable",
  source_not_configured: "warnSourceNotConfigured",
  offline_no_cache: "warnOfflineNoCache",
  climate_fallback_demo: "warnClimateFallbackDemo",
  soil_fallback_demo: "warnSoilFallbackDemo",
  region_reference_missing: "warnRegionReference",
  ndvi_few_pixels: "warnNdviFewPixels",
  ndvi_missing_years: "warnNdviMissingYears",
  smap_not_configured: "warnSmapNotConfigured",
  resolution_power: "warnResolutionPower",
  resolution_smap: "warnResolutionSmap",
  soil_is_model_map: "warnSoilModelMap",
  soil_missing_awc: "warnSoilMissingAwc",
  soil_humus_suspicious: "warnHumusSuspicious",
  cell_larger_than_field: "warnCellLarger",
  smap_before_2015_unavailable: "warnSmapBefore2015",
  moisture_fallback_gwettop: "warnMoistureFallback",
  gwettop_threshold_fallback: "warnGwettopThreshold",
  smap_threshold_fallback: "warnSmapThreshold",
  ndvi_field_mean_proxy: "warnNdviProxy",
  ndvi_pending_fetch: "warnNdviPending",
};

// The SMAP 2025-2026 disagreement with ERA5-Land and POWER. The exact code comes from the backend;
// any smap warning that mentions 2025 is treated as this one.
export function isSmap2025(code: string): boolean {
  return /smap/i.test(code) && /2025|diverg|disagree/i.test(code);
}

export function warningKey(w: DataWarning): DictKey {
  if (isSmap2025(w.code)) return "warnSmap2025";
  return known[w.code] ?? "warnUnknown";
}

// Placeholders get the warning parameters; lists are joined, anything else is ignored.
export function warningVars(w: DataWarning): Vars {
  const vars: Vars = { source: w.source.toUpperCase(), code: w.code, detail: "" };
  for (const [k, v] of Object.entries(w.params)) {
    if (typeof v === "number" || typeof v === "string") vars[k] = v;
    else if (Array.isArray(v)) vars[k] = v.map(String).join(", ");
  }
  return vars;
}
