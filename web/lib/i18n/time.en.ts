import type { timeRu } from "./time.ru";

export const timeEn: { [K in keyof typeof timeRu]: string } = {
  navTime: "Time machine",
  tmTitle: "Time machine: past seasons",
  tmIntro:
    "In some seasons soil dries out before it shows in the plants, in others it does not. See for yourself on past seasons: soil moisture on the left, crop greenness on the right.",
  tmYear: "Season",
  tmYearDry: "drought",
  tmYearCalm: "calm",
  tmPlay: "Play",
  tmPause: "Pause",
  tmSlider: "Date in the season",
  tmMapSmai: "Soil moisture (SMAI)",
  tmMapNdvi: "Crop greenness (NDVI)",
  tmLit: "{share} of points with an alarm",
  tmMapDesc: "{title}, {date}. Points with an alarm: {share} of {n}. By region: {regions}.",
  tmLegendOn: "Alarm raised",
  tmLegendOff: "No alarm yet",
  tmLegendPoints: "{n} cropland points in four regions",
  tmFirst:
    "A soil alarm is not possible before {smai}, a plant alarm not before {ndvi}: the rule watches the season from {start}. Soil data come every ten days and NDVI every 16 days, so the dates are only that precise.",
  tmShort_sko: "North Kazakhstan",
  tmShort_kostanay: "Kostanay",
  tmShort_akmola: "Akmola",
  tmShort_pavlodar: "Pavlodar",

  tmTableTitle: "By region",
  tmTableNow: "Alarm by {date}",
  tmTableSeason: "Season result",
  tmColSmai: "Soil",
  tmColNdvi: "Plants",
  tmColSmaiDate: "Usual date: soil",
  tmColNdviDate: "Usual date: plants",
  tmColLead: "Soil earlier by, days",
  tmColBad: "Bad season",
  tmColFalse: "Needless soil alarms",
  tmAll: "All regions",
  tmOf: "{a} of {b}",
  tmFew: "too few points",
  tmTableNote:
    "The usual date is the median over points that raised an alarm; if fewer than half did, no date is shown. The lead is counted at each point where both alarms fired, so it is not the difference between the dates. A minus means the soil was late. A bad season is weak greenness from 25 June to 15 August, not yield.",

  tmLeadTitle: "How much earlier the soil alarm came",
  tmLeadBig: "{n} days",
  tmLeadAll:
    "Median over all four regions in {year}. The middle half of points ranges from {lo} to {hi} days; counted over {n} points where both alarms fired. Soil was earlier at {share} of them.",
  tmLeadBest:
    "In North Kazakhstan the median is {n} days. This is the best case, and we picked it already knowing the result. It is not typical.",
  tmLeadNone: "Both alarms fired at only {n} points. That is too few to speak of a lead.",

  tmWrongTitle: "Where the system was wrong",
  tmWrongYear: "The 2021 season",
  tmWrongPavlodarTitle: "Pavlodar: an alarm, but no bad season",
  tmWrongPavlodar:
    "Soil raised an alarm at {alarms} of {n} points, but greenness was weak later at only {bad}. Needless alarms: {false}. Plants raised an alarm too, at {ndvi} points.",
  tmWrongAkmolaTitle: "Akmola: a bad season, but soil did not beat the plants",
  tmWrongAkmola:
    "Greenness was weak at {bad} of {n} points. By the median, the soil alarm came {late} days later than the plant alarm, and at {missed} bad points there was none at all.",

  tmYearsTitle: "All four seasons",
  tmYearsIntro:
    "Normal conditions come from {from}–{to} only. The seasons shown are not part of them, so the system does not peek at the answer.",
  tmColYear: "Season",
  tmColRain: "Rainfall rule",
  tmColMissed: "Missed points",
  tmYearsNote:
    "Needless alarm: soil gave a signal, but greenness stayed normal. Missed: the season was bad and soil stayed silent. The rainfall rule is simple: little rain fell in May and June. Its answer is known only on 30 June.",

  tmCheckNote:
    "This is a separate check over {from}–{to}. It has {points} points: these and a few in Karaganda region. Its normal conditions and alarm rule differ, so the numbers do not match the tables above.",

  tmNextTitle: "What to do next",
  tmNextAdvice: "Advice for a crop and soil",
  tmNextRotation: "Crop rotation for a field",
  tmNextNote: "Rotation is calculated for a specific field. A ready example needs no sign-up.",
};
