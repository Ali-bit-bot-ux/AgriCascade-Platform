import type { Catalog } from "./schemas";

export type Selection = {
  region: string | null;
  soil: string | null;
  crop: string | null;
  stage: number | null;
  year: number | null;
};
export type Field = {
  region: string;
  soil: string;
  crop: string;
  stage: number | null;
  year: number;
};
export const emptySelection: Selection = {
  region: null,
  soil: null,
  crop: null,
  stage: null,
  year: null,
};

function pick(ids: string[], wanted: string | null, preferred: string): string {
  if (wanted && ids.includes(wanted)) return wanted;
  return ids.includes(preferred) ? preferred : ids[0];
}

// Turns what the user chose into a valid field. Anything unknown falls back to a default,
// so the form can never hold an id that is missing from the catalog.
export function resolveField(catalog: Catalog, sel: Selection): Field {
  const [from, to] = catalog.years;
  const wantedYear = sel.year !== null && sel.year >= from && sel.year <= to;
  const year = wantedYear ? (sel.year as number) : Math.min(Math.max(2021, from), to);
  const crop = pick(catalog.crops.map((c) => c.id), sel.crop, "spring_wheat");
  const cropData = catalog.crops.find((c) => c.id === crop);
  const stageValid =
    sel.stage !== null && cropData?.stages.some((s) => s.index === sel.stage);
  return {
    region: pick(catalog.regions.map((r) => r.id), sel.region, "sko"),
    soil: pick(catalog.soils.map((s) => s.id), sel.soil, "chestnut_dark_light"),
    crop,
    stage: stageValid ? sel.stage : null,
    year,
  };
}

export function yearsRange(catalog: Catalog): number[] {
  const [from, to] = catalog.years;
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
}