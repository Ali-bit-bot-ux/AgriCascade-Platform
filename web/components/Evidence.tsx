"use client";
import { ShieldAlert, ShieldCheck, ShieldHalf } from "lucide-react";
import type { Advice } from "@/lib/schemas";
import { useI18n } from "./I18n";

type Ev = Advice["evidence"];

// Level is shown as an icon and as words. Colour is only a hint.
const icons = {
  literature: ShieldCheck,
  partial: ShieldHalf,
  unverified: ShieldAlert,
} satisfies Record<Ev["level"], typeof ShieldCheck>;

export function EvidenceBadge({ evidence }: { evidence: Ev }) {
  const { t, lang } = useI18n();
  const Icon = icons[evidence.level];
  return (
    <span className="evidence" data-level={evidence.level}>
      <Icon aria-hidden="true" />
      <span className="sr-only">{t("evidenceLabel")}: </span>
      <span lang={lang === "en" ? "ru" : undefined}>{evidence.label}</span>
    </span>
  );
}
