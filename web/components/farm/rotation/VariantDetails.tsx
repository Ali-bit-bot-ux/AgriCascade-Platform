"use client";
import type { FarmConfig } from "@/lib/farm/schemas";
import { safeUrl, splitParam, variantParams } from "@/lib/farm/rotation";
import { paramKeys } from "@/lib/farm/rotationParams";
import type { Rotation, Variant } from "@/lib/farm/rotationSchemas";
import { useI18n } from "../../I18n";
import { useNames } from "./useNames";

// One option in full: reasons in plain words, every year, the drought test and all values with sources.
export function VariantDetails({ data, variant: v, config }: { data: Rotation; variant: Variant; config: FarmConfig }) {
  const { t, fmt } = useI18n();
  const names = useNames(config);
  const factor = v.economics.breakeven_price_factor;
  const worst = v.years.find((y) => y.index === v.stress.worst_year_index);
  return (
    <section className="sheet panel" aria-labelledby="rot-why" data-testid="variant-details">
      <h3 id="rot-why">{t("rotWhyTitle", { name: names.variant(v) })}</h3>
      <ul className="rot-why">
        {v.explanation.map((e, i) => (
          <li key={`${e.code}-${i}`}>{names.text(e)}</li>
        ))}
      </ul>
      <h4>{t("rotYearsTitle")}</h4>
      {data.drought.stress_year !== null && <p className="small">{t("rotYearsHint", { year: data.drought.stress_year })}</p>}
      <div className="table-scroll">
        <table>
          <caption className="sr-only">{t("rotYearsTitle")}</caption>
          <thead>
            <tr>
              {(["rotColYear", "rotColCrop", "rotColYield", "rotColYieldDry", "rotColIncome", "rotColIncomeDry"] as const).map((k) => (
                <th key={k} scope="col">
                  {t(k)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {v.years.map((y) => (
              <tr key={y.index}>
                <th scope="row">{y.year}</th>
                <td>{names.crop(y.crop)}</td>
                <td>{y.crop === "fallow" ? "—" : fmt.num(y.yield_t_ha, 2)}</td>
                <td>{y.crop === "fallow" ? "—" : fmt.num(y.yield_dry_t_ha, 2)}</td>
                <td>{fmt.num(y.income_kzt_ha, 0)}</td>
                <td>{fmt.num(y.income_dry_kzt_ha, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {worst && v.stress.worst_loss_kzt_ha > 0 && (
        <p>
          {t("rotWorst", {
            year: worst.year,
            loss: fmt.num(v.stress.worst_loss_kzt_ha, 0),
            total: fmt.num(v.stress.total_normal_kzt_ha - v.stress.worst_loss_kzt_ha, 0),
          })}
        </p>
      )}
      {factor !== null && (
        <p>{factor <= 1 ? t("rotBreakeven", { pct: fmt.share(1 - factor) }) : t("rotNoProfit", { pct: fmt.share(factor - 1) })}</p>
      )}
      <ParamTable variant={v} config={config} />
    </section>
  );
}

function ParamTable({ variant, config }: { variant: Variant; config: FarmConfig }) {
  const { t, fmt, lang } = useI18n();
  const { crop } = useNames(config);
  const params = variantParams(variant);
  const cropIds = config.crops.map((c) => c.id);
  const label = (path: string) => {
    const { kind, crop: id } = splitParam(path, cropIds);
    const name = paramKeys[kind] ? t(paramKeys[kind]) : kind;
    return id ? `${crop(id)}: ${name}` : name;
  };
  return (
    <details className="data-table">
      <summary>{t("rotParamsTitle", { n: params.length })}</summary>
      {lang !== "ru" && <p className="small">{t("rotParamsLang")}</p>}
      <div className="table-scroll">
        <table>
          <caption className="sr-only">{t("rotParamsTitle", { n: params.length })}</caption>
          <thead>
            <tr>
              <th scope="col">{t("colParameter")}</th>
              <th scope="col">{t("colValue")}</th>
              <th scope="col">{t("colStatus")}</th>
              <th scope="col">{t("colSource")}</th>
            </tr>
          </thead>
          <tbody>
            {params.map((p) => {
              const url = safeUrl(p.url);
              return (
                <tr key={p.path}>
                  <th scope="row">{label(p.path)}</th>
                  <td>{typeof p.value === "number" ? fmt.num(p.value, 2) : String(p.value)}</td>
                  <td>{p.status === "verified" ? t("statusVerified") : t("statusAssumption")}</td>
                  <td className="rot-source" lang="ru">
                    {url ? (
                      <a href={url} target="_blank" rel="noreferrer">
                        {p.source}
                      </a>
                    ) : (
                      p.source
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
