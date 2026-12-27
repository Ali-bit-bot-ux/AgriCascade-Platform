// Mocks derived from docs/CONTRACT.md for tests only. They are not data and never ship in the app.
import type { Advice, Catalog, Signal, Validation, Verdict } from "@/lib/schemas";

export const catalog: Catalog = {
  regions: [
    { id: "sko", name: { ru: "Северо-Казахстанская область", kk: "Солтүстік Қазақстан облысы" } },
    { id: "kostanay", name: { ru: "Костанайская область", kk: "Қостанай облысы" } },
    { id: "akmola", name: { ru: "Акмолинская область", kk: "Ақмола облысы" } },
    { id: "pavlodar", name: { ru: "Павлодарская область", kk: "Павлодар облысы" } },
  ],
  years: [2015, 2024],
  soils: [
    {
      id: "chestnut_dark_light",
      name: { ru: "Каштановые тёмные и светлые", kk: "Қара және ашық қара-қоңыр" },
      wrb: "Kastanozems",
      awc_mm_per_m: 155,
      vulnerability: { ru: "Корка на поверхности", kk: "Беткі қабық" },
    },
    {
      id: "sandy_arenosol",
      name: { ru: "Пески и супеси", kk: "Құм және құмдауыт" },
      wrb: "Arenosols",
      awc_mm_per_m: null,
      vulnerability: null,
    },
    {
      id: "chernozem_southern_ordinary",
      name: { ru: "Чернозёмы обыкновенные и южные", kk: "Кәдімгі және оңтүстік қара топырақ" },
      wrb: "Chernozems",
      awc_mm_per_m: 180,
      vulnerability: { ru: "Растрескивание", kk: "Жарылу" },
    },
  ],
  crops: [
    {
      id: "spring_wheat",
      name: { ru: "Пшеница яровая", kk: "Жаздық бидай" },
      type: { ru: "Зерновая", kk: "Дәнді" },
      risk_soil_ids: ["sandy_arenosol"],
      optimal_soil_ids: ["chernozem_southern_ordinary"],
      stages: [
        { index: 0, name: { ru: "Всходы", kk: "Көктеу" } },
        { index: 1, name: { ru: "Трубкование", kk: "Түтіктену" } },
      ],
    },
    {
      id: "sunflower",
      name: { ru: "Подсолнечник", kk: "Күнбағыс" },
      type: { ru: "Масличная", kk: "Майлы" },
      risk_soil_ids: [],
      optimal_soil_ids: ["chestnut_dark_light"],
      stages: [{ index: 0, name: { ru: "Всходы", kk: "Көктеу" } }],
    },
  ],
};

const base = {
  rule: { threshold: -1, dekads: 2, window: ["2021-05-21", "2021-07-31"] as [string, string] },
  points_total: 3,
  smai: [
    { period: 51, end: "2021-05-20", median: 0.3, p25: -0.2, p75: 0.8, n_points: 3 },
    { period: 52, end: "2021-05-31", median: -0.4, p25: -1.0, p75: 0.2, n_points: 3 },
    { period: 53, end: "2021-06-10", median: null, p25: null, p75: null, n_points: 0 },
    { period: 54, end: "2021-06-20", median: -1.6, p25: -2.1, p75: -1.1, n_points: 3 },
    { period: 55, end: "2021-06-30", median: -1.9, p25: -2.4, p75: -1.2, n_points: 3 },
  ],
  ndvi: [
    { start: "2021-05-25", end: "2021-06-09", median_z: 0.1, p25_z: -0.5, p75_z: 0.6, n_points: 3 },
    { start: "2021-06-10", end: "2021-06-25", median_z: -0.8, p25_z: -1.3, p75_z: -0.2, n_points: 3 },
    { start: "2021-06-26", end: "2021-07-11", median_z: null, p25_z: null, p75_z: null, n_points: 0 },
  ],
  points: [
    { id: "p_00", lat: 53.6, lon: 69.8, smai_alarm: "2021-06-20", ndvi_alarm: null, event: true },
    { id: "p_01", lat: 54.1, lon: 70.9, smai_alarm: null, ndvi_alarm: null, event: false },
    { id: "p_02", lat: 53.9, lon: 68.7, smai_alarm: "2021-06-30", ndvi_alarm: "2021-07-11", event: null },
  ],
};

export function makeSignal(verdict: Verdict, region = "sko", year = 2021): Signal {
  const warning = verdict === "warning";
  const calm = verdict === "calm";
  return {
    ...base,
    region,
    year,
    precip: {
      may_june_mm: calm ? 142.0 : 61.0,
      percentile_vs_other_years: calm ? 78.0 : 11.0,
      below_p20: warning,
    },
    alarm: {
      smai_share: warning || verdict === "watch" ? 0.6 : 0.1,
      smai_date: warning || verdict === "watch" ? "2021-06-30" : null,
      ndvi_share: warning ? 0.5 : null,
      ndvi_date: warning ? "2021-07-11" : null,
    },
    outcome: { event_share: warning ? 0.7 : 0.1, event: warning },
    verdict,
  };
}

export function signalForYear(region: string, year: number): Signal {
  const verdict: Verdict = year === 2021 ? "warning" : year === 2018 ? "watch" : "calm";
  return makeSignal(verdict, region, year);
}

export const validation: Validation = {
  points: 138,
  years: [2015, 2024],
  hypothesis_supported: false,
  smai: { precision: 0.353, recall: 0.727, false_alarm_rate: 0.332, youden: 0.3948, youden_ci: [0.212, 0.57] },
  precip: { precision: 0.524, recall: 0.673, false_alarm_rate: 0.153, youden: 0.52, youden_ci: [0.328, 0.667] },
  lead_days: { median: 15, ci: [9, 20], n: 193, n_events: 275 },
  second_test: { years: [2000, 2014], median: -1, ci: [-1, 14], n: 249, n_events: 374 },
};

const evidence = { level: "partial" as const, label: "Частичные данные", note: "Опыт в схожих условиях" };

export function makeAdvice(soilFit: Advice["soil_fit"] = "optimal", lang: "ru" | "kk" = "ru"): Advice {
  const kk = lang === "kk";
  return {
    crop: { id: "spring_wheat", name: kk ? "Жаздық бидай" : "Пшеница яровая" },
    soil: { id: "chestnut_dark_light", name: kk ? "Қара-қоңыр" : "Каштановые" },
    soil_fit: soilFit,
    stage_warning: null,
    match: "exact",
    evidence,
    risk_mechanism: kk ? "Қабық түзілу қаупі" : "Риск корки на поверхности",
    actions: {
      emergency: [kk ? "Бетті қопсыту" : "Рыхление корки"],
      season: [kk ? "Сабан қалдыру" : "Оставить стерню"],
      strategic: [],
    },
    practices: [
      {
        id: "no_till",
        name: kk ? "Жырту жоқ егіс" : "No-Till",
        horizon: "season",
        effect: "Сохранение влаги",
        protocol: null,
        limitations: "Нужна техника",
        evidence,
        reference_ids: ["R1"],
      },
    ],
    references: [
      {
        id: "R1",
        title: "No-till in dry steppe",
        authors: "Иванов И.",
        year: 2019,
        journal: "Agronomy",
        url: "https://doi.org/10.0000/example",
        access: "abstract",
        finding: null,
      },
    ],
  };
}
