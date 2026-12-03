import { areaProblem } from "./geometry";
import type { FieldInput, FieldRecord, Polygon, SoilInfo } from "./schemas";
import { textures } from "./schemas";

export type HistoryRow = { year: string; crop: string };
// Numbers stay as text while the user types, so "5," or an empty box never turns into 0.
export type FormState = {
  name: string;
  region: string;
  geometry: Polygon | null;
  history: HistoryRow[];
  historyIsScenario: boolean;
  humus: string;
  ph: string;
  texture: string;
  surveyYear: string;
  soilType: string;
  soilNotes: string;
  notes: string;
};

export type ErrorCode =
  | "nameRequired"
  | "geometryMissing"
  | "geometryTooSmall"
  | "geometryTooBig"
  | "historyYear"
  | "historyDuplicate"
  | "historyCrop"
  | "humusRange"
  | "phRange"
  | "surveyRange";
export type Errors = Partial<Record<"name" | "geometry" | "history" | "humus" | "ph" | "surveyYear", ErrorCode>>;

export const emptyForm = (region: string): FormState => ({
  name: "",
  region,
  geometry: null,
  history: [],
  historyIsScenario: false,
  humus: "",
  ph: "",
  texture: "",
  surveyYear: "",
  soilType: "",
  soilNotes: "",
  notes: "",
});

const show = (v: number | null) => (v === null ? "" : String(v));

// soilIds: the seven catalog soils. Free text from older fields is not guessed; it shows as "I do not know".
export function fromField(f: FieldRecord, soilIds: readonly string[]): FormState {
  return {
    name: f.name,
    region: f.region,
    geometry: f.geometry,
    history: f.history.map((h) => ({ year: String(h.year), crop: h.crop })),
    historyIsScenario: f.history_is_scenario,
    humus: show(f.soil.humus_pct),
    ph: show(f.soil.ph),
    texture: f.soil.texture ?? "",
    surveyYear: show(f.soil.survey_year),
    soilType: soilIds.includes(f.soil.soil_type) ? f.soil.soil_type : "",
    soilNotes: f.soil.notes,
    notes: f.notes,
  };
}

// Empty text is null; anything that is not a finite number is NaN so validation can reject it.
export function toNumber(text: string): number | null {
  const s = text.trim().replace(",", ".");
  if (s === "") return null;
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}

const inRange = (v: number | null, lo: number, hi: number) => v === null || (Number.isFinite(v) && v >= lo && v <= hi);

export function validate(form: FormState): Errors {
  const e: Errors = {};
  if (form.name.trim() === "") e.name = "nameRequired";
  if (!form.geometry) e.geometry = "geometryMissing";
  else {
    const problem = areaProblem(form.geometry);
    if (problem === "too_small") e.geometry = "geometryTooSmall";
    if (problem === "too_big") e.geometry = "geometryTooBig";
  }
  const years = form.history.map((h) => toNumber(h.year));
  if (years.some((y) => y === null || !Number.isInteger(y) || (y as number) < 1990 || (y as number) > 2100)) {
    e.history = "historyYear";
  } else if (new Set(years).size !== years.length) e.history = "historyDuplicate";
  else if (form.history.some((h) => h.crop === "")) e.history = "historyCrop";
  if (!inRange(toNumber(form.humus), 0, 20)) e.humus = "humusRange";
  if (!inRange(toNumber(form.ph), 3, 11)) e.ph = "phRange";
  const survey = toNumber(form.surveyYear);
  if (!inRange(survey, 1950, 2100) || (survey !== null && !Number.isInteger(survey))) e.surveyYear = "surveyRange";
  return e;
}

export const isValid = (e: Errors) => Object.keys(e).length === 0;

// Only call with a valid form.
export function toInput(form: FormState): FieldInput {
  const texture = (textures as readonly string[]).includes(form.texture) ? (form.texture as SoilInfo["texture"]) : null;
  return {
    name: form.name.trim(),
    region: form.region,
    geometry: form.geometry as Polygon,
    history: form.history
      .map((h) => ({ year: Number(h.year), crop: h.crop }))
      .sort((a, b) => a.year - b.year),
    history_is_scenario: form.historyIsScenario,
    soil: {
      humus_pct: toNumber(form.humus),
      ph: toNumber(form.ph),
      texture,
      soil_type: form.soilType,
      survey_year: toNumber(form.surveyYear),
      notes: form.soilNotes.trim(),
    },
    notes: form.notes.trim(),
  };
}

export const isDirty = (a: FormState, b: FormState) => JSON.stringify(a) !== JSON.stringify(b);
