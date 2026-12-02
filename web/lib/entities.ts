import type { ContentLang, Lang } from "./schemas";

// English names only. The dataset has no English text (docs/CONTRACT.md),
// so everything else stays Russian or Kazakh.
export const cropEnglish: Record<string, string> = {
  spring_wheat: "Spring wheat",
  winter_wheat: "Winter wheat",
  spring_barley: "Spring barley",
  oats: "Oats",
  maize_corn: "Maize",
  millet: "Common millet",
  sorghum: "Sorghum",
  sunflower: "Sunflower",
  safflower: "Safflower",
  spring_rapeseed: "Spring rapeseed",
  flax_linseed: "Oilseed flax",
  chickpea: "Chickpea",
  lentil: "Lentil",
  pea: "Field pea",
  alfalfa: "Alfalfa",
  cotton: "Cotton",
};

export const soilEnglish: Record<string, string> = {
  chernozem_southern_ordinary: "Ordinary and southern chernozems",
  chestnut_dark_light: "Dark and light chestnut soils",
  sierozem_calcareous: "Light, typical and dark sierozems",
  solonchak_solonetz: "Solonetz, solonchak and saline soils",
  sandy_arenosol: "Sands and sandy loams",
  alluvial_meadow: "Alluvial floodplain meadow soils",
  brown_semi_desert: "Brown and grey-brown semi-desert soils",
};

export const regionEnglish: Record<string, string> = {
  sko: "North Kazakhstan",
  kostanay: "Kostanay",
  akmola: "Akmola",
  pavlodar: "Pavlodar",
};

type Named = { id: string; name: { ru: string; kk: string } };
type Names = Record<string, string>;

export function contentLang(lang: Lang): ContentLang {
  return lang === "kk" ? "kk" : "ru";
}

// Name shown in the interface language. In English an unmapped id falls back to Russian.
export function entityName(item: Named, lang: Lang, english: Names): string {
  if (lang === "en") return english[item.id] ?? item.name.ru;
  return item.name[lang];
}
