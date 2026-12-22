import { z } from "zod";
import { i18nText, warningSchema } from "./schemas";

// Shapes of the crop rotation API (docs/CONTRACT_ROTATION.md). Extra keys are ignored.
const num = z.number().nullable();

export const paramSchema = z.object({
  path: z.string(),
  value: z.unknown(),
  status: z.string(),
  evidence: z.string(),
  source: z.string(),
  url: z.string().nullable().optional(),
});
const score = z.object({ score: z.number(), params: z.array(paramSchema) });

export const variantSchema = z.object({
  id: z.string(),
  name: i18nText.nullable(),
  custom: z.boolean(),
  crops: z.array(z.string()).min(1),
  years: z.array(
    z.object({
      index: z.number().int(),
      year: z.number().int(),
      crop: z.string(),
      yield_t_ha: z.number(),
      yield_dry_t_ha: z.number(),
      income_kzt_ha: z.number(),
      income_dry_kzt_ha: z.number(),
    }),
  ),
  totals: z.object({
    income_kzt_ha: z.number(),
    soil_index_change: z.number(),
    water_deficit_mean_mm: num,
    drought_loss_pct: num,
  }),
  stress: z.object({
    worst_year_index: z.number().int(),
    worst_loss_kzt_ha: z.number(),
    total_normal_kzt_ha: z.number(),
  }),
  scores: z.object({ soil: score, water: score, income: score, risk: score }),
  weighted_score: z.number(),
  confidence: z.object({
    params_total: z.number().int(),
    params_supported: z.number().int(),
    level: z.enum(["low", "medium", "high"]),
  }),
  economics: z.object({
    cost_kzt_ha: z.number(),
    margin_price_minus20_kzt_ha: z.number(),
    margin_price_plus20_kzt_ha: z.number(),
    breakeven_price_factor: num,
  }),
  explanation: z.array(z.object({ code: z.string(), ru: z.string(), kk: z.string(), en: z.string().optional() })),
  bare_days_per_year: num,
});

export const rotationSchema = z.object({
  start_year: z.number().int(),
  horizon_years: z.number().int(),
  priority: z.string(),
  weights_custom: z.boolean(),
  weights: z.object({ soil: z.number(), water: z.number(), income: z.number(), risk: z.number() }),
  variants: z.array(variantSchema).min(1),
  best_variant_id: z.string(),
  history: z.array(z.object({ year: z.number().int(), crop: z.string() })),
  drought: z.object({
    stress_year: z.number().int().nullable(),
    dry_years: z.array(z.number().int()),
  }),
  warnings: z.array(warningSchema),
});

const savedBase = z.object({
  id: z.number().int(),
  title: z.string(),
  created_at: z.string(),
});
export const savedListSchema = z.object({
  analyses: z.array(
    savedBase.extend({
      summary: z.object({
        best_variant_name: i18nText.nullable(),
        priority: z.string(),
        horizon_years: z.number().int(),
        weights_custom: z.boolean().default(false),
      }),
    }),
  ),
});
export const savedSchema = savedBase.extend({ result: rotationSchema });

export type Rotation = z.infer<typeof rotationSchema>;
export type Variant = z.infer<typeof variantSchema>;
export type RotationParam = z.infer<typeof paramSchema>;
export type SavedItem = z.infer<typeof savedListSchema>["analyses"][number];
