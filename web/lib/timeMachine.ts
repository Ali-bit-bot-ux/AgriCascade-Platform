import { z } from "zod";
import { toMs } from "./format";

// GET /api/time-machine, see docs/CONTRACT.md. Unknown numbers are null, never 0.
const num = z.number().nullable();
const date = z.string().nullable();

const statsSchema = z.object({
  points: z.number().int(),
  smai_alarms: z.number().int(),
  smai_share: z.number(),
  smai_date: date,
  ndvi_alarms: z.number().int(),
  ndvi_share: z.number(),
  ndvi_date: date,
  bad_points: z.number().int(),
  judged_points: z.number().int(),
  bad_share: num,
  false_alarms: z.number().int(),
  missed: z.number().int(),
  rain_share: num,
  lead: z.object({ median: num, p25: num, p75: num, n: z.number().int(), earlier_share: num }),
});

export const timeMachineSchema = z.object({
  baseline: z.tuple([z.number().int(), z.number().int()]),
  rule: z.object({ threshold: z.number(), dekads: z.number().int() }),
  seasons: z
    .array(
      z.object({
        year: z.number().int(),
        window: z.tuple([z.string(), z.string()]),
        first_possible: z.object({ smai: z.string(), ndvi: date }),
        rain_date: z.string(),
        total: statsSchema,
        regions: z.array(z.object({ region: z.string(), stats: statsSchema })).min(1),
        points: z.array(
          z.object({
            id: z.string(),
            region: z.string(),
            lat: z.number(),
            lon: z.number(),
            smai_alarm: date,
            ndvi_alarm: date,
            event: z.boolean().nullable(),
          }),
        ),
      }),
    )
    .min(1),
});

export type TimeMachineData = z.infer<typeof timeMachineSchema>;
export type Season = TimeMachineData["seasons"][number];
export type SeasonStats = Season["total"];
export type SeasonPoint = Season["points"][number];
export type Layer = "smai" | "ndvi";

const DAY = 86_400_000;
export const LAST_DAY = 91; // 1 May is day 0, 31 July is day 91

export function dayToDate(year: number, day: number): string {
  return new Date(Date.UTC(year, 4, 1) + day * DAY).toISOString().slice(0, 10);
}
export function dateToDay(value: string): number {
  return Math.round((toMs(value) - Date.UTC(Number(value.slice(0, 4)), 4, 1)) / DAY);
}

const alarmOf = (p: SeasonPoint, layer: Layer) => (layer === "smai" ? p.smai_alarm : p.ndvi_alarm);

// A point lights up on the day its alarm becomes known. ISO dates compare as text.
export function isLit(p: SeasonPoint, layer: Layer, today: string): boolean {
  const alarm = alarmOf(p, layer);
  return alarm !== null && alarm <= today;
}
export function litShare(points: SeasonPoint[], layer: Layer, today: string): number | null {
  return points.length === 0 ? null : points.filter((p) => isLit(p, layer, today)).length / points.length;
}

// Days on which something changes on either map. Used as playback steps when motion is reduced.
export function changeDays(points: SeasonPoint[]): number[] {
  const dates = points.flatMap((p) => [p.smai_alarm, p.ndvi_alarm]).filter((d): d is string => d !== null);
  return [...new Set([...dates.map(dateToDay), LAST_DAY])].sort((a, b) => a - b);
}
export function nextDay(day: number, reduced: boolean, changes: number[]): number {
  if (!reduced) return Math.min(day + 1, LAST_DAY);
  return changes.find((d) => d > day) ?? LAST_DAY;
}
