import { z } from "zod";

// Binding shapes from docs/CONTRACT.md. Unknown numbers are null, never 0.
const num = z.number().nullable();
const date = z.string().nullable();
const text = z.object({ ru: z.string(), kk: z.string() });

export const catalogSchema = z.object({
  regions: z.array(z.object({ id: z.string(), name: text })).min(1),
  years: z.tuple([z.number().int(), z.number().int()]),
  soils: z
    .array(
      z.object({
        id: z.string(),
        name: text,
        wrb: z.string().nullable(),
        awc_mm_per_m: num,
        vulnerability: text.nullable(),
      }),
    )
    .min(1),
  crops: z
    .array(
      z.object({
        id: z.string(),
        name: text,
        type: text.nullable(),
        risk_soil_ids: z.array(z.string()),
        optimal_soil_ids: z.array(z.string()),
        stages: z.array(z.object({ index: z.number().int(), name: text })),
      }),
    )
    .min(1),
});

export const verdictSchema = z.enum(["calm", "watch", "warning"]);

export const signalSchema = z.object({
  region: z.string(),
  year: z.number().int(),
  rule: z.object({
    threshold: z.number(),
    dekads: z.number().int(),
    window: z.tuple([z.string(), z.string()]),
  }),
  points_total: z.number().int(),
  smai: z.array(
    z.object({
      period: z.number().int(),
      end: z.string(),
      median: num,
      p25: num,
      p75: num,
      n_points: z.number().int(),
    }),
  ),
  ndvi: z.array(
    z.object({
      start: z.string(),
      end: z.string(),
      median_z: num,
      p25_z: num,
      p75_z: num,
      n_points: z.number().int(),
    }),
  ),
  precip: z.object({
    may_june_mm: num,
    percentile_vs_other_years: num,
    below_p20: z.boolean().nullable(),
  }),
  alarm: z.object({
    smai_share: num,
    smai_date: date,
    ndvi_share: num,
    ndvi_date: date,
  }),
  outcome: z.object({ event_share: num, event: z.boolean().nullable() }),
  points: z.array(
    z.object({
      id: z.string(),
      lat: z.number(),
      lon: z.number(),
      smai_alarm: date,
      ndvi_alarm: date,
      event: z.boolean().nullable(),
    }),
  ),
  verdict: verdictSchema,
});

const scoreBlock = z.object({
  precision: num,
  recall: num,
  false_alarm_rate: num,
  youden: num,
  youden_ci: z.tuple([z.number(), z.number()]).nullable(),
});

export const validationSchema = z.object({
  points: z.number().int(),
  years: z.tuple([z.number().int(), z.number().int()]),
  hypothesis_supported: z.boolean(),
  smai: scoreBlock,
  precip: scoreBlock,
  lead_days: z.object({
    median: num,
    ci: z.tuple([z.number(), z.number()]).nullable(),
    n: z.number().int(),
    n_events: z.number().int(),
  }),
  // The lead time checked again on earlier seasons.
  second_test: z
    .object({
      years: z.tuple([z.number().int(), z.number().int()]),
      median: z.number(),
      ci: z.tuple([z.number(), z.number()]),
      n: z.number().int(),
      n_events: z.number().int(),
    })
    .nullable(),
});

const evidence = z.object({
  level: z.enum(["literature", "partial", "unverified"]),
  label: z.string(),
  note: z.string().nullable(),
});

export const adviceSchema = z.object({
  crop: z.object({ id: z.string(), name: z.string() }),
  soil: z.object({ id: z.string(), name: z.string() }),
  soil_fit: z.enum(["optimal", "risk", "neutral"]),
  stage_warning: z.string().nullable(),
  match: z.enum(["exact", "soil_only", "template"]),
  evidence,
  risk_mechanism: z.string().nullable(),
  actions: z.object({
    emergency: z.array(z.string()),
    season: z.array(z.string()),
    strategic: z.array(z.string()),
  }),
  practices: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      horizon: z.enum(["emergency", "season", "strategic"]),
      effect: z.string().nullable(),
      protocol: z.string().nullable(),
      limitations: z.string().nullable(),
      evidence,
      reference_ids: z.array(z.string()),
    }),
  ),
  references: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      authors: z.string().nullable(),
      year: z.number().int().nullable(),
      journal: z.string().nullable(),
      url: z.string().nullable(),
      access: z.enum(["abstract", "full_text", "metadata_only"]),
      finding: z.string().nullable(),
    }),
  ),
});

export type Catalog = z.infer<typeof catalogSchema>;
export type Signal = z.infer<typeof signalSchema>;
export type Verdict = z.infer<typeof verdictSchema>;
export type Validation = z.infer<typeof validationSchema>;
export type Advice = z.infer<typeof adviceSchema>;
export type Lang = "ru" | "kk" | "en";
export type ContentLang = "ru" | "kk";
