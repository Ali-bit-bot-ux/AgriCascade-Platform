"use client";
import "leaflet/dist/leaflet.css";
import "@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css";
import type {} from "@geoman-io/leaflet-geoman-free";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { Polygon } from "@/lib/farm/schemas";
import { useI18n } from "../I18n";

// Tiles come from these hosts and only after a map is opened (this component is never part of a list):
//   tile.openstreetmap.org (OpenStreetMap), server.arcgisonline.com (Esri World Imagery).
const BASES = {
  osm: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  sat: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    maxZoom: 18,
  },
} as const;
type Base = keyof typeof BASES | "none";
const ERRORS_BEFORE_NOTE = 3;
const STYLE = { color: "#2f6b45", weight: 3, fillColor: "#7fb286", fillOpacity: 0.25 };
const START: [number, number] = [52.3, 69.0];

type Ctx = { L: typeof Leaflet; map: Leaflet.Map };

const round = (n: number) => Math.round(n * 1e6) / 1e6;
function toPolygon(layer: Leaflet.Polygon): Polygon | null {
  const g = layer.toGeoJSON().geometry;
  if (g.type !== "Polygon") return null;
  return { type: "Polygon", coordinates: g.coordinates.map((r) => r.map((c) => [round(c[0] ?? 0), round(c[1] ?? 0)])) };
}

export default function MapView({
  geometry,
  editable,
  onChange,
}: {
  geometry: Polygon | null;
  editable: boolean;
  onChange?: (p: Polygon | null) => void;
}) {
  const { t, lang } = useI18n();
  const host = useRef<HTMLDivElement>(null);
  const layerRef = useRef<Leaflet.Polygon | null>(null);
  const lastJson = useRef("");
  const onChangeRef = useRef(onChange);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [base, setBase] = useState<Base>(() => (typeof navigator !== "undefined" && !navigator.onLine ? "none" : "osm"));
  const [tileErrors, setTileErrors] = useState(0);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Create the map (and the drawing tools) once.
  useEffect(() => {
    let cancelled = false;
    let created: Leaflet.Map | null = null;
    void (async () => {
      const L = (await import("leaflet")).default;
      (window as unknown as { L: typeof L }).L = L;
      if (editable) await import("@geoman-io/leaflet-geoman-free");
      if (cancelled || !host.current) return;
      const map = L.map(host.current, { center: START, zoom: 5, worldCopyJump: false });
      created = map;
      setCtx({ L, map });
    })();
    return () => {
      cancelled = true;
      created?.remove();
      layerRef.current = null;
      lastJson.current = "";
      setCtx(null);
    };
  }, [editable]);

  // Base layer: replaced when the choice changes. Several failed tiles mean there is no network.
  useEffect(() => {
    if (!ctx || base === "none") return;
    const def = BASES[base];
    let failed = 0;
    const layer = ctx.L.tileLayer(def.url, { attribution: def.attribution, maxZoom: def.maxZoom });
    layer.on("tileerror", () => {
      failed += 1;
      if (failed === ERRORS_BEFORE_NOTE) setTileErrors((n) => n + 1);
    });
    layer.on("tileload", () => setTileErrors(0));
    layer.addTo(ctx.map);
    return () => {
      layer.remove();
    };
  }, [ctx, base]);

  // Drawing tools: one polygon at a time.
  useEffect(() => {
    if (!ctx || !editable) return;
    const { map } = ctx;
    map.pm.addControls({
      position: "topleft",
      drawMarker: false,
      drawCircleMarker: false,
      drawPolyline: false,
      drawRectangle: true,
      drawCircle: false,
      drawText: false,
      cutPolygon: false,
      rotateMode: false,
      dragMode: false,
    });
    map.pm.setGlobalOptions({ pathOptions: STYLE, snappable: true });
    map.pm.setLang(lang === "en" ? "en" : "ru");
    // The tool buttons are icons; their names live in a sibling tooltip, out of reach of screen readers.
    map.getContainer().querySelectorAll<HTMLElement>(".button-container").forEach((box) => {
      if (box.title) box.querySelector(".leaflet-buttons-control-button")?.setAttribute("aria-label", box.title);
    });
    const emit = (layer: Leaflet.Polygon) => {
      const p = toPolygon(layer);
      lastJson.current = JSON.stringify(p);
      onChangeRef.current?.(p);
    };
    const onCreate = (e: { layer: Leaflet.Layer }) => {
      if (layerRef.current && layerRef.current !== e.layer) map.removeLayer(layerRef.current);
      const layer = e.layer as Leaflet.Polygon;
      layer.setStyle(STYLE);
      layerRef.current = layer;
      layer.on("pm:edit", () => emit(layer));
      emit(layer);
    };
    const onRemove = (e: { layer: Leaflet.Layer }) => {
      if (e.layer !== layerRef.current) return;
      layerRef.current = null;
      lastJson.current = "null";
      onChangeRef.current?.(null);
    };
    map.on("pm:create", onCreate as Leaflet.LeafletEventHandlerFn);
    map.on("pm:remove", onRemove as Leaflet.LeafletEventHandlerFn);
    return () => {
      map.off("pm:create", onCreate as Leaflet.LeafletEventHandlerFn);
      map.off("pm:remove", onRemove as Leaflet.LeafletEventHandlerFn);
      map.pm.removeControls();
    };
  }, [ctx, editable, lang]);

  // Show the contour from outside: a loaded field, an imported file or typed coordinates.
  useEffect(() => {
    if (!ctx) return;
    const json = JSON.stringify(geometry);
    if (json === lastJson.current) return;
    lastJson.current = json;
    if (layerRef.current) {
      ctx.map.removeLayer(layerRef.current);
      layerRef.current = null;
    }
    if (!geometry) return;
    const latlngs = geometry.coordinates.map((ring) =>
      ring.map(([x = 0, y = 0]) => [y, x] as Leaflet.LatLngTuple),
    );
    const layer = ctx.L.polygon(latlngs, STYLE).addTo(ctx.map);
    layerRef.current = layer;
    if (editable) {
      layer.on("pm:edit", () => {
        const p = toPolygon(layer);
        lastJson.current = JSON.stringify(p);
        onChangeRef.current?.(p);
      });
    }
    ctx.map.fitBounds(layer.getBounds(), { padding: [40, 40], maxZoom: 15 });
  }, [ctx, geometry, editable]);

  const note = base !== "none" && tileErrors > 0;
  return (
    <div className="mapview">
      <div className="map-tools no-print">
        <label htmlFor="basemap">{t("mapBase")}</label>
        <select id="basemap" value={base} onChange={(e) => setBase(e.target.value as Base)}>
          <option value="osm">{t("mapBaseOsm")}</option>
          <option value="sat">{t("mapBaseSat")}</option>
          <option value="none">{t("mapBaseNone")}</option>
        </select>
      </div>
      <div ref={host} className="map-canvas" data-testid="map" role="application" aria-label={t("mapLabel")} />
      {note && (
        <p className="notice warn" role="status" data-testid="tiles-offline">
          {t("mapTilesOffline")}
        </p>
      )}
    </div>
  );
}
