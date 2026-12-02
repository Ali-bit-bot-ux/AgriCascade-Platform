"use client";
import type { Signal } from "@/lib/schemas";
import { useI18n } from "./I18n";

// Text alternative to the chart: the same numbers as tables.
export function SignalTables({ signal }: { signal: Signal }) {
  const { t, fmt } = useI18n();
  return (
    <details className="data-table">
      <summary>{t("chartTable")}</summary>
      <div className="table-scroll">
        <table>
          <caption>{t("tableSmai")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("colDate")}</th>
              <th scope="col">{t("colMedian")}</th>
              <th scope="col">{t("colP25")}</th>
              <th scope="col">{t("colP75")}</th>
              <th scope="col">{t("colPoints")}</th>
            </tr>
          </thead>
          <tbody>
            {signal.smai.map((d) => (
              <tr key={d.period}>
                <th scope="row">{fmt.date(d.end)}</th>
                <td>{fmt.num(d.median, 2)}</td>
                <td>{fmt.num(d.p25, 2)}</td>
                <td>{fmt.num(d.p75, 2)}</td>
                <td>{d.n_points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="table-scroll" style={{ marginTop: 12 }}>
        <table>
          <caption>{t("tableNdvi")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("colPeriod")}</th>
              <th scope="col">{t("colMedian")}</th>
              <th scope="col">{t("colP25")}</th>
              <th scope="col">{t("colP75")}</th>
              <th scope="col">{t("colPoints")}</th>
            </tr>
          </thead>
          <tbody>
            {signal.ndvi.map((d) => (
              <tr key={d.start}>
                <th scope="row">
                  {fmt.date(d.start)} – {fmt.date(d.end)}
                </th>
                <td>{fmt.num(d.median_z, 2)}</td>
                <td>{fmt.num(d.p25_z, 2)}</td>
                <td>{fmt.num(d.p75_z, 2)}</td>
                <td>{d.n_points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}