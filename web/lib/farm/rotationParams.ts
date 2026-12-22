import type { DictKey } from "@/lib/i18n";

// Names of the model values, by the last part of their path. Units are part of the name.
export const paramKeys: Record<string, DictKey> = {
  base_yield_t_ha: "parYield",
  cost_kzt_ha: "parCost",
  price_kzt_t: "parPrice",
  water_need_mm: "parWater",
  ky: "parKy",
  nitrogen_balance_kg_ha: "parNitrogen",
  humus_balance_t_ha: "parHumus",
  yield_effect_pct: "parPredecessor",
  yield_penalty_pct: "parMonoYield",
  soil_penalty_points: "parMonoSoil",
  humus_t_per_point: "parHumusPoint",
  nitrogen_kg_per_point: "parNitrogenPoint",
  moisture_coef_max: "parMoistureMax",
  fallow_stock_gain_pct: "parFallowGain",
  presowing_stock_norm_mm: "parStockNorm",
  reference_season_precip_mm: "parRainRef",
  yield_index: "parYieldIndex",
};
