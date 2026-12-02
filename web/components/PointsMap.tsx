"use client";
import type { Signal } from "@/lib/schemas";
import { extent, linear } from "@/lib/chart";
import { useI18n } from "./I18n";

type Point = Signal["points"][number];
const W = 600;
const H = 380;
const PAD = 28;
const ALARM = "#9b2c1f";
const CALM = "#2f6b45";

// One marker per point. Shape = what NDVI showed, fill = whether SMAI raised an alarm.
// Neither is carried by colour alone.
export function Marker({ x, y, event, alarm }: { x: number; y: number; event: boolean | null; alarm: boolean }) {
  const fill = alarm ? ALARM : "#fff";
  const stroke = alarm ? "#5e150c" : CALM;
  if (event === null)
    return (
      <path
        d={`M${x - 5} ${y - 5}L${x + 5} ${y + 5}M${x + 5} ${y - 5}L${x - 5} ${y + 5}`}
        stroke={alarm ? ALARM : "#4a5c4f"}
        strokeWidth={2.2}
        fill="none"
      />
    );
  return event ? (
    <rect x={x - 5.5} y={y - 5.5} width={11} height={11} fill={fill} stroke={stroke} strokeWidth={1.8} />
  ) : (
    <circle cx={x} cy={y} r={6} fill={fill} stroke={stroke} strokeWidth={1.8} />
  );
}

export function PointsMap({ points }: { points: Point[] }) {
  const { t, fmt } = useI18n();
  const lats = extent(points.map((p) => p.lat));
  const lons = extent(points.map((p) => p.lon));
  const withData = lats !== null && lons !== null;
  let body = <p className="notice">{t("noData")}</p>;
  if (withData) {
    // Equirectangular: longitude degrees shrink with latitude, so scale them by cos(mean latitude).
    const midLat = (lats[0] + lats[1]) / 2;
    const k = Math.cos((midLat * Math.PI) / 180);
    const spanX = Math.max((lons[1] - lons[0]) * k, 0.05);
    const spanY = Math.max(lats[1] - lats[0], 0.05);
    const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
    const offX = (W - spanX * scale) / 2;
    const offY = (H - spanY * scale) / 2;
    const sx = linear(lons[0], lons[1], offX, offX + spanX * scale);
    const sy = linear(lats[0], lats[1], offY + spanY * scale, offY);
    body = (
      <svg
        role="img"
        aria-label={`${t("mapTitle")}. ${t("mapDesc", { n: points.length })}`}
        viewBox={`0 0 ${W} ${H}`}
      >
        <text x={W / 2} y={16} textAnchor="middle">
          {t("mapNorth")} {fmt.num(lats[1], 2)}°
        </text>
        <text x={W / 2} y={H - 8} textAnchor="middle">
          {t("mapSouth")} {fmt.num(lats[0], 2)}°
        </text>
        <text x={6} y={H / 2} dominantBaseline="middle">
          {fmt.num(lons[0], 1)}°
        </text>
        <text x={W - 6} y={H / 2} textAnchor="end" dominantBaseline="middle">
          {fmt.num(lons[1], 1)}°
        </text>
        {points.map((p) => (
          <Marker key={p.id} x={sx(p.lon)} y={sy(p.lat)} event={p.event} alarm={p.smai_alarm !== null} />
        ))}
      </svg>
    );
  }
  return (
    <section className="sheet panel map-wrap" aria-labelledby="map-title">
      <h3 id="map-title">{t("mapTitle")}</h3>
      {body}
      <ul className="legend">
        {[
          { alarm: true, event: false, label: t("mapLegendAlarm") },
          { alarm: false, event: false, label: t("mapLegendNoAlarm") },
          { alarm: false, event: true, label: t("mapLegendEvent") },
          { alarm: false, event: false, label: t("mapLegendNoEvent") },
          { alarm: false, event: null, label: t("mapLegendUnknown") },
        ].map((item) => (
          <li key={item.label}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <Marker x={9} y={9} event={item.event} alarm={item.alarm} />
            </svg>
            {item.label}
          </li>
        ))}
      </ul>
      <details className="data-table">
        <summary>{t("mapTable")}</summary>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">{t("colPoint")}</th>
                <th scope="col">{t("colLat")}</th>
                <th scope="col">{t("colLon")}</th>
                <th scope="col">{t("colSmaiAlarm")}</th>
                <th scope="col">{t("colNdviAlarm")}</th>
                <th scope="col">{t("colEvent")}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.id}>
                  <th scope="row">{p.id}</th>
                  <td>{fmt.num(p.lat, 2)}</td>
                  <td>{fmt.num(p.lon, 2)}</td>
                  <td>{fmt.date(p.smai_alarm)}</td>
                  <td>{fmt.date(p.ndvi_alarm)}</td>
                  <td>{p.event === null ? t("noData") : p.event ? t("yes") : t("no")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}