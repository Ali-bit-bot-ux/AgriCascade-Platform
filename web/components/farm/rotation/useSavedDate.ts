"use client";
import { useI18n } from "../../I18n";

// "2026-12-22T01:02:03+00:00" -> "22 декабря 2026".
export function useSavedDate(): (iso: string) => string {
  const { fmt } = useI18n();
  return (iso) => `${fmt.date(iso.slice(0, 10))} ${iso.slice(0, 4)}`;
}
