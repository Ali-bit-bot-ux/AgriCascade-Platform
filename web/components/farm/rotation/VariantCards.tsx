"use client";
import { CircleCheck } from "lucide-react";
import type { DictKey } from "@/lib/i18n";
import type { FarmConfig } from "@/lib/farm/schemas";
import { incomeScale } from "@/lib/farm/rotation";
import type { Rotation, Variant } from "@/lib/farm/rotationSchemas";
import { useI18n } from "../../I18n";
import { useNames } from "./useNames";

const confidenceKeys: Record<Variant["confidence"]["level"], DictKey> = {
  low: "rotConfLow",
  medium: "rotConfMedium",
  high: "rotConfHigh",
};

// All options side by side. The income is always shown with its price range on a common scale.
export function VariantCards({
  data,
  config,
  selected,
  onSelect,
}: {
  data: Rotation;
  config: FarmConfig;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const { t, fmt } = useI18n();
  const { crop, variant } = useNames(config);
  const scale = incomeScale(data.variants);
  const signed = (n: number) => `${n > 0 ? "+" : ""}${fmt.num(n, 0)}`;
  return (
    <section className="sheet panel" aria-labelledby="rot-variants">
      <h3 id="rot-variants">
        {t("rotVariantsTitle", { from: data.start_year, to: data.start_year + data.horizon_years - 1 })}
      </h3>
      <p className="small">{t("rotScoreHint")}</p>
      <p className="small">{t("rotIncomeHint")}</p>
      <ul className="rot-cards">
        {data.variants.map((v) => {
          const low = v.economics.margin_price_minus20_kzt_ha;
          const high = v.economics.margin_price_plus20_kzt_ha;
          const best = v.id === data.best_variant_id;
          const shown = v.id === selected;
          return (
            <li key={v.id} className="rot-card" data-testid={`variant-${v.id}`} data-best={best}>
              <div>
                <div className="rot-badge">
                  {best && (
                    <span className="risk-tag">
                      <CircleCheck size={15} aria-hidden="true" />
                      {t("rotFits")}
                    </span>
                  )}
                </div>
                <h4>{variant(v)}</h4>
                <p className="small">{t("rotScore", { score: fmt.num(v.weighted_score, 2) })}</p>
              </div>
              <ol className="rot-crops">
                {v.years.map((y) => (
                  <li key={y.index} data-crop={y.crop}>
                    <span className="small">{y.year}</span> {crop(y.crop)}
                  </li>
                ))}
              </ol>
              <div>
                <p className="small">{t("rotIncome")}</p>
                <p className="rot-income">{fmt.num(v.totals.income_kzt_ha, 0)}</p>
                <div className="rot-range" aria-hidden="true">
                  <span className="rot-zero" style={{ left: `${scale.at(0)}%` }} />
                  <span className="rot-band" style={{ left: `${scale.at(low)}%`, width: `${scale.at(high) - scale.at(low)}%` }} />
                  <span className="rot-mark" style={{ left: `${scale.at(v.totals.income_kzt_ha)}%` }} />
                </div>
                <p className="small">{t("rotIncomeRange", { low: fmt.num(low, 0), high: fmt.num(high, 0) })}</p>
              </div>
              <dl className="rot-facts">
                <div>
                  <dt>{t("rotDroughtLoss")}</dt>
                  <dd>{v.totals.drought_loss_pct === null ? t("noData") : `${fmt.num(v.totals.drought_loss_pct, 1)} %`}</dd>
                </div>
                <div>
                  <dt>{t("rotSoilChange")}</dt>
                  <dd>
                    {signed(v.totals.soil_index_change)} {t("rotPoints")}
                  </dd>
                </div>
                <div>
                  <dt>{t("rotBareDays")}</dt>
                  <dd>{fmt.num(v.bare_days_per_year, 0)}</dd>
                </div>
              </dl>
              <p className="small">
                <span className="kind" data-kind={v.confidence.level === "high" ? undefined : "estimate"}>
                  {t(confidenceKeys[v.confidence.level])}
                </span>{" "}
                {t("rotConfidence", { supported: v.confidence.params_supported, total: v.confidence.params_total })}
              </p>
              <button
                type="button"
                className="secondary"
                aria-pressed={shown}
                aria-label={`${t(shown ? "rotDetailsShown" : "rotDetails")}: ${variant(v)}`}
                onClick={() => onSelect(v.id)}
              >
                {t(shown ? "rotDetailsShown" : "rotDetails")}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="small">{t("rotBareNote")}</p>
    </section>
  );
}
