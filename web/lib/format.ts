import type { Lang } from "./schemas";

// Some browsers ship no Kazakh locale data and print "M06 30", so Kazakh uses
// Russian number format (identical) and its own month names.
const locales: Record<Lang, string> = { ru: "ru-RU", kk: "ru-RU", en: "en-GB" };
const kkMonths = [
  "қаңтар", "ақпан", "наурыз", "сәуір", "мамыр", "маусым",
  "шілде", "тамыз", "қыркүйек", "қазан", "қараша", "желтоқсан",
];
const NBSP = "\u00a0";

export type Formatter = ReturnType<typeof makeFormat>;

// Every function turns a missing value into the same "no data" text. Unknown is never shown as 0.
export function makeFormat(lang: Lang, noData: string) {
  const locale = locales[lang];
  function num(value: number | null | undefined, digits = 1): string {
    if (value === null || value === undefined || !Number.isFinite(value))
      return noData;
    return new Intl.NumberFormat(locale, {
      maximumFractionDigits: digits,
      minimumFractionDigits: 0,
    })
      .format(value)
      .replace(/^-(?=[0.,]*$)/, "") // -0.02 rounded to "-0" is just 0
      .replace("-", "\u2212");
  }
  // Takes a share in 0..1 and shows percent.
  function share(value: number | null | undefined): string {
    if (value === null || value === undefined || !Number.isFinite(value))
      return noData;
    return `${Math.round(value * 100)}${NBSP}%`;
  }
  // Takes a value that is already in percent.
  function percent(value: number | null | undefined): string {
    if (value === null || value === undefined || !Number.isFinite(value))
      return noData;
    return `${Math.round(value)}${NBSP}%`;
  }
  function date(value: string | null | undefined): string {
    if (!value) return noData;
    const ms = Date.parse(`${value}T00:00:00Z`);
    if (Number.isNaN(ms)) return noData;
    if (lang === "kk") {
      const day = new Date(ms);
      return `${day.getUTCDate()} ${kkMonths[day.getUTCMonth()]}`;
    }
    return new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(ms);
  }
  function month(ms: number): string {
    if (lang === "kk") return kkMonths[new Date(ms).getUTCMonth()];
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      timeZone: "UTC",
    }).format(ms);
  }
  return { num, share, percent, date, month, noData };
}

export function toMs(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}