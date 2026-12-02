import type { Signal, Verdict } from "./schemas";
import type { DictKey } from "./i18n";
import { toMs } from "./format";

export const verdictLabelKey: Record<Verdict, DictKey> = {
  calm: "verdictCalm",
  watch: "verdictWatch",
  warning: "verdictWarning",
};
export const verdictTextKey: Record<Verdict, DictKey> = {
  calm: "verdictCalmText",
  watch: "verdictWatchText",
  warning: "verdictWarningText",
};

export type Condition = boolean | null;

// The two conditions behind the verdict, shown separately so the reader can see why.
// A missing number gives null (unknown), never false.
export function conditions(signal: Signal): { smai: Condition; rain: Condition } {
  const share = signal.alarm.smai_share;
  return {
    smai: share === null ? null : share >= 0.5,
    rain: signal.precip.below_p20,
  };
}

// Days from the SMAI alarm to the NDVI alarm in this one season. Positive means SMAI came first.
export function leadDays(signal: Signal): number | null {
  const { smai_date, ndvi_date } = signal.alarm;
  if (!smai_date || !ndvi_date) return null;
  const diff = (toMs(ndvi_date) - toMs(smai_date)) / 86_400_000;
  return Number.isFinite(diff) ? Math.round(diff) : null;
}

// Share (0..1) of false alarms among alarms, as "about N of 100".
export function falseAlarmsPer100(precision: number | null): number | null {
  if (precision === null || !Number.isFinite(precision)) return null;
  return Math.round((1 - precision) * 100);
}