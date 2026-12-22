"use client";
import { Plus, Trash2 } from "lucide-react";
import type { FarmConfig } from "@/lib/farm/schemas";
import { fitOwn, type RotationSettings } from "@/lib/farm/rotation";
import { useI18n } from "../../I18n";
import { SelectField } from "../fields";
import { useNames } from "./useNames";

type Props = {
  settings: RotationSettings;
  config: FarmConfig;
  dryYears: number[];
  onChange: (s: RotationSettings) => void;
};

// Settings of the comparison. Every change starts a new calculation; nothing is saved here.
export function RotationForm({ settings: s, config, dryYears, onChange }: Props) {
  const { t, fmt } = useI18n();
  const { text, crop } = useNames(config);
  const set = (patch: Partial<RotationSettings>) => onChange({ ...s, ...patch });
  const { min_years, max_years } = config.horizon;
  const horizons = Array.from({ length: max_years - min_years + 1 }, (_, i) => min_years + i);
  const weights = config.priorities.find((p) => p.id === s.priority)?.weights;
  const own = s.own;
  return (
    <section className="sheet entry" aria-labelledby="rot-title">
      <h3 id="rot-title">{t("rotTitle")}</h3>
      <p className="intro">{t("rotIntro")}</p>
      <div className="rot-settings">
        <SelectField
          id="rot-priority"
          label={t("rotPriority")}
          value={s.priority}
          onChange={(priority) => set({ priority })}
          options={config.priorities.map((p) => ({ value: p.id, label: text(p.name) }))}
        />
        <SelectField
          id="rot-horizon"
          label={t("rotHorizon")}
          value={String(s.horizon)}
          onChange={(v) => set({ horizon: Number(v), own: own && fitOwn(own, Number(v)) })}
          options={horizons.map((n) => ({ value: String(n), label: String(n) }))}
        />
        <SelectField
          id="rot-stress"
          label={t("rotStressYear")}
          value={s.stressYear === null ? "" : String(s.stressYear)}
          onChange={(v) => set({ stressYear: v === "" ? null : Number(v) })}
          options={[{ value: "", label: t("rotStressAuto") }, ...dryYears.map((y) => ({ value: String(y), label: String(y) }))]}
        />
      </div>
      {weights && (
        <p className="hint">
          {t("rotWeights", {
            income: fmt.share(weights.income),
            risk: fmt.share(weights.risk),
            soil: fmt.share(weights.soil),
            water: fmt.share(weights.water),
          })}
        </p>
      )}
      {own === null ? (
        <button
          type="button"
          className="secondary rot-own-add"
          onClick={() => set({ own: fitOwn(config.default_variants[0].crops, s.horizon) })}
        >
          <Plus aria-hidden="true" />
          {t("rotOwnAdd")}
        </button>
      ) : (
        <fieldset className="rot-own">
          <legend>{t("rotOwnTitle")}</legend>
          <div className="rot-own-years">
            {own.map((id, i) => (
              <SelectField
                key={i}
                id={`rot-own-${i}`}
                label={t("rotOwnYear", { n: i + 1 })}
                value={id}
                onChange={(v) => set({ own: own.map((c, j) => (j === i ? v : c)) })}
                options={config.crops.map((c) => ({ value: c.id, label: crop(c.id) }))}
              />
            ))}
          </div>
          <button type="button" className="secondary" onClick={() => set({ own: null })}>
            <Trash2 aria-hidden="true" />
            {t("rotOwnRemove")}
          </button>
        </fieldset>
      )}
    </section>
  );
}
