"use client";
import { useMemo } from "react";
import { extent, linear } from "@/lib/chart";
import { isLit, litShare, type Layer, type SeasonPoint } from "@/lib/timeMachine";
import { useI18n } from "../I18n";

const W = 600;
const H = 330;
const PAD = 34;
// Akmola lies right under North Kazakhstan, so its label goes below its points.
const LABEL_BELOW = new Set(["akmola"]);

function project(points: SeasonPoint[]) {
  const lats = extent(points.map((p) => p.lat)) ?? [0, 1];
  const lons = extent(points.map((p) => p.lon)) ?? [0, 1];
  // Equirectangular: longitude degrees shrink with latitude, so scale them by cos(mean latitude).
  const k = Math.cos((((lats[0] + lats[1]) / 2) * Math.PI) / 180);
  const spanX = Math.max((lons[1] - lons[0]) * k, 0.05);
  const spanY = Math.max(lats[1] - lats[0], 0.05);
  const scale = Math.min((W - 2 * PAD) / spanX, (H - 2 * PAD) / spanY);
  const offX = (W - spanX * scale) / 2;
  const offY = (H - spanY * scale) / 2;
  return {
    sx: linear(lons[0], lons[1], offX, offX + spanX * scale),
    sy: linear(lats[0], lats[1], offY + spanY * scale, offY),
  };
}

export function SeasonMap({
  points,
  layer,
  today,
  regions,
}: {
  points: SeasonPoint[];
  layer: Layer;
  today: string;
  regions: { id: string; name: string }[];
}) {
  const { t, fmt } = useI18n();
  const { sx, sy } = useMemo(() => project(points), [points]);
  const title = t(layer === "smai" ? "tmMapSmai" : "tmMapNdvi");
  const share = fmt.share(litShare(points, layer, today));
  const labels = regions.map((r) => {
    const own = points.filter((p) => p.region === r.id);
    const below = LABEL_BELOW.has(r.id);
    const ys = own.map((p) => sy(p.lat));
    return {
      ...r,
      share: fmt.share(litShare(own, layer, today)),
      x: own.reduce((sum, p) => sum + sx(p.lon), 0) / Math.max(own.length, 1),
      y: below ? Math.max(...ys) + 24 : Math.min(...ys) - 14,
    };
  });
  return (
    <figure className="sheet panel tm-map" data-testid={`map-${layer}`}>
      <figcaption>
        <h3>{title}</h3>
        <p className="tm-count" data-testid={`count-${layer}`}>
          {t("tmLit", { share })}
        </p>
      </figcaption>
      <svg
        role="img"
        viewBox={`0 0 ${W} ${H}`}
        aria-label={t("tmMapDesc", {
          title,
          date: fmt.date(today),
          share,
          n: points.length,
          regions: labels.map((l) => `${l.name} ${l.share}`).join(", "),
        })}
      >
        {points.map((p) => {
          const lit = isLit(p, layer, today);
          return (
            <circle key={p.id} className={lit ? "tm-dot lit" : "tm-dot"} cx={sx(p.lon)} cy={sy(p.lat)} r={lit ? 6 : 4.5} />
          );
        })}
        {labels.map((l) => (
          <text key={l.id} x={l.x} y={l.y} textAnchor="middle">
            {l.name} <tspan>{l.share}</tspan>
          </text>
        ))}
      </svg>
    </figure>
  );
}
