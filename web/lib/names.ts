import type { Catalog, Lang } from "./schemas";
import { cropEnglish, entityName, regionEnglish, soilEnglish } from "./entities";
import type { Field } from "./field";

// Looks up display names for the chosen field in the interface language.
export function describeField(catalog: Catalog, field: Field, lang: Lang) {
  const region = catalog.regions.find((r) => r.id === field.region) ?? catalog.regions[0];
  const soil = catalog.soils.find((s) => s.id === field.soil) ?? catalog.soils[0];
  const crop = catalog.crops.find((c) => c.id === field.crop) ?? catalog.crops[0];
  const stage = crop.stages.find((s) => s.index === field.stage) ?? null;
  const content = lang === "kk" ? "kk" : "ru";
  const fit: "optimal" | "risk" | "neutral" = crop.risk_soil_ids.includes(soil.id)
    ? "risk"
    : crop.optimal_soil_ids.includes(soil.id)
      ? "optimal"
      : "neutral";
  return {
    regionName: entityName(region, lang, regionEnglish),
    soilName: entityName(soil, lang, soilEnglish),
    cropName: entityName(crop, lang, cropEnglish),
    // Stage names exist only in Russian and Kazakh; English falls back to Russian.
    stageName: stage ? stage.name[content] : null,
    soil,
    crop,
    fit,
  };
}
export function stageLabel(name: { ru: string; kk: string }, lang: Lang): string {
  return lang === "kk" ? name.kk : name.ru;
}