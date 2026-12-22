import { z } from "zod";

// Shapes of the "My fields" API (docs/CONTRACT_FARM.md, ported from nispvl).
// Unknown numbers are null, never 0. Extra keys from the server are ignored.
const num = z.number().nullable();
export const i18nText = z.object({ ru: z.string(), kk: z.string(), en: z.string().optional() });
const langSchema = z.enum(["ru", "kk", "en"]);

export const userSchema = z.object({
  id: z.number().int(),
  email: z.string(),
  name: z.string(),
  farm_name: z.string(),
  lang: langSchema,
  is_demo: z.boolean(),
  created_at: z.string().nullable().optional(),
});

export const polygonSchema = z.object({
  type: z.literal("Polygon"),
  coordinates: z.array(z.array(z.array(z.number()).min(2))).min(1),
});

export const textures = ["sand", "sandy_loam", "loam", "clay_loam", "clay"] as const;
export const soilInfoSchema = z.object({
  humus_pct: num,
  ph: num,
  texture: z.enum(textures).nullable(),
  soil_type: z.string(),
  survey_year: z.number().int().nullable(),
  notes: z.string(),
});

export const historyItemSchema = z.object({ year: z.number().int(), crop: z.string() });

export const fieldSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  region: z.string(),
  geometry: polygonSchema,
  area_ha: z.number(),
  centroid_lat: z.number(),
  centroid_lon: z.number(),
  soil: soilInfoSchema,
  notes: z.string(),
  history: z.array(historyItemSchema),
  history_is_scenario: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});
export const fieldsSchema = z.object({ fields: z.array(fieldSchema) });

export const farmConfigSchema = z.object({
  crops: z.array(z.object({ id: z.string(), name: i18nText })).min(1),
  regions: z.array(z.object({ id: z.string(), name: i18nText })).min(1),
  history: z.object({ min_years: z.number().int(), max_years: z.number().int() }),
  priorities: z.array(z.object({ id: z.string(), name: i18nText, weights: z.record(z.string(), z.number()) })).min(1),
  default_variants: z.array(z.object({ id: z.string(), name: i18nText, crops: z.array(z.string()).min(1) })).min(1),
  horizon: z.object({ default_years: z.number().int(), min_years: z.number().int(), max_years: z.number().int() }),
});

export const jobSchema = z.object({
  id: z.string(),
  kind: z.string().optional(),
  status: z.enum(["running", "done", "failed"]),
  done: z.number(),
  total: z.number(),
  error: z.string().nullable().optional(),
});

export const warningSchema = z.object({
  code: z.string(),
  source: z.string(),
  params: z.record(z.string(), z.unknown()).default({}),
});

const sourceMeta = z.object({
  id: z.string(),
  title: z.string(),
  resolution_m: num.optional(),
  origin: z.string().nullable().optional(),
  spatial_resolution: i18nText,
  provenance: i18nText.optional(),
});

const jobState = z.object({
  source: z.string(),
  status: z.string().optional(),
  job: jobSchema.nullish(),
});

export const overviewSchema = z.object({
  field: z.object({ area_ha: z.number() }),
  climate: z.object({
    origin: z.string().nullable().optional(),
    series_from: z.number().int(),
    series_to: z.union([z.string(), z.number()]),
    normal_precip_mm: num,
    elevation_m: num.optional(),
  }),
  drought: z.object({
    dry_years: z.array(z.number().int()),
    every_nth: num,
    share: num.optional(),
    window: z.object({ from: z.number(), to: z.number(), n_years: z.number() }).nullable().optional(),
  }),
  ndvi: z.object({
    state: z.object({ status: z.string() }),
    trend: z
      .object({
        label: z.enum(["rising", "declining", "stable", "insufficient"]),
        from_year: z.number().optional(),
        to_year: z.number().optional(),
        p_value: num.optional(),
      })
      .nullish(),
  }),
  soil_moisture: z.object({
    basis: z.enum(["smap", "power"]),
    state: z.object({ status: z.string() }).optional(),
  }),
  soil: z.object({
    summary: z
      .object({
        awc_mm: num.optional(),
        texture_class: z.string().nullable().optional(),
        topsoil: z.object({
          humus_pct: num,
          clay_pct: num,
          sand_pct: num,
          ph: num,
        }),
      })
      .nullable(),
  }),
  conditions: z.object({
    p_season_normal: num,
    stock_normal: num,
    moisture_basis: z.enum(["smap", "power"]),
  }),
  resolutions: z.array(
    z.object({ source: z.string(), title: z.string(), spatial_resolution: i18nText, temporal_coverage: i18nText }),
  ),
  warnings: z.array(warningSchema),
});

const monthSchema = z.object({
  month: z.string(),
  precip_mm: num,
  precip_normal_mm: num,
  precip_pct_of_normal: num,
  t_mean: num,
  t_normal: num,
  t_anomaly: num,
  hot_days: z.number().nullable(),
});

export const monitoringSchema = z.object({
  range: z.object({ start: z.string(), end: z.string() }),
  climate: z.object({
    months: z.array(monthSchema),
    baseline: z.tuple([z.number(), z.number()]),
    available: z.tuple([z.string(), z.string()]),
  }),
  ndvi: z.object({
    available: z.boolean(),
    composites: z.array(
      z.object({
        date: z.string(),
        ndvi: num,
        valid_fraction: num,
        median: num,
        p10: num,
        p90: num,
      }),
    ),
    n_field_pixels: z.number().nullish(),
  }),
  soil_moisture: z.object({
    available: z.boolean(),
    days: z.array(z.object({ date: z.string(), sm: z.number() })),
  }),
  sources: z.record(z.string(), sourceMeta),
  jobs: z.array(jobState),
  hot_day_threshold_c: z.number(),
});

export const seasonRowSchema = z.object({
  year: z.number().int(),
  precip_mm: num,
  precip_anomaly_z: num,
  is_dry: z.boolean(),
  t_mean: num,
  t_anomaly: num,
  hot_days: num,
  ndvi_max: num,
  ndvi_max_date: z.string().nullable(),
  smap_spring: num,
  smap_ratio: num,
});
export const seasonsSchema = z.object({
  years: z.array(seasonRowSchema),
  baseline: z.object({ years: z.tuple([z.number(), z.number()]) }),
  hot_day_threshold_c: z.number(),
});

export const riskLevelSchema = z.enum(["low", "moderate", "high", "unknown"]);
export const riskSchema = z.object({
  latest_season: z.number().int(),
  overall: riskLevelSchema,
  warnings: z.array(warningSchema),
});

const bareMonth = z.object({
  month: z.number().int(),
  state: z.enum(["ok", "snow", "missing"]),
  bare_days: num,
  erosive_wind_days: num,
  dry_days: num,
  joint_days: num,
  days_in_month: z.number().int(),
  exposure: num,
  moisture_source: z.string().nullable(),
  quality: z.enum(["ok", "partial", "missing"]),
});
export const bareSoilSchema = z.object({
  period: z.object({ start_year: z.number().int(), end_year: z.number().int() }),
  status: z.string(),
  jobs: z.array(jobState),
  headline: z.object({ top_months: z.array(z.number().int()), max_median_exposure: num }),
  definition: z.object({ exposure: i18nText }),
  thresholds: z.array(
    z.object({ id: z.string(), value: z.number(), unit: z.string(), source: z.string(), status: z.string() }),
  ),
  years: z.array(z.object({ year: z.number().int(), months: z.array(bareMonth) })),
  climatology: z.array(
    z.object({ month: z.number().int(), exposure_median: num, exposure_p90: num, n_years: z.number().int() }),
  ),
  cover_crop_windows: z.array(
    z.object({
      start: z.string(),
      end: z.string(),
      basis: i18nText,
      uncertainty: z.enum(["low", "medium", "high"]),
    }),
  ),
  // Why there is no window, with general advice; sent only when the list above is empty.
  cover_crop_note: z.object({ basis: i18nText, advice: i18nText.nullable().optional() }).nullable().optional(),
  sources: z.array(sourceMeta),
  warnings: z.array(warningSchema),
});

export const emptySchema = z.undefined();

export type User = z.infer<typeof userSchema>;
export type Polygon = z.infer<typeof polygonSchema>;
export type SoilInfo = z.infer<typeof soilInfoSchema>;
export type HistoryItem = z.infer<typeof historyItemSchema>;
export type FieldRecord = z.infer<typeof fieldSchema>;
export type FarmConfig = z.infer<typeof farmConfigSchema>;
export type Job = z.infer<typeof jobSchema>;
export type DataWarning = z.infer<typeof warningSchema>;
export type Overview = z.infer<typeof overviewSchema>;
export type Monitoring = z.infer<typeof monitoringSchema>;
export type Seasons = z.infer<typeof seasonsSchema>;
export type SeasonRow = z.infer<typeof seasonRowSchema>;
export type RiskLevel = z.infer<typeof riskLevelSchema>;
export type Risk = z.infer<typeof riskSchema>;
export type BareSoil = z.infer<typeof bareSoilSchema>;
export type BareMonth = z.infer<typeof bareMonth>;
export type JobState = z.infer<typeof jobState>;
export type SourceMeta = z.infer<typeof sourceMeta>;
export type FieldInput = {
  name: string;
  region: string;
  geometry: Polygon;
  history: HistoryItem[];
  history_is_scenario: boolean;
  soil: SoilInfo;
  notes: string;
};
