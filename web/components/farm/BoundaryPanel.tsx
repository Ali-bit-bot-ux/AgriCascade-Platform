"use client";
import { useRef, useState } from "react";
import { Trash2, Upload } from "lucide-react";
import { areaHa, formatCoordinates, parseContourText, parseCoordinates } from "@/lib/farm/geometry";
import type { Polygon } from "@/lib/farm/schemas";
import { useI18n } from "../I18n";
import { LazyMap } from "./LazyMap";

const MAX_FILE_BYTES = 5_000_000;

// Three ways to set the contour: draw on the map, import a GeoJSON/KML file, or type coordinates.
// The last two work with the keyboard and without any map tiles.
export function BoundaryPanel({
  geometry,
  error,
  onChange,
}: {
  geometry: Polygon | null;
  error: string | null;
  onChange: (p: Polygon | null) => void;
}) {
  const { t, fmt } = useI18n();
  const [fileError, setFileError] = useState(false);
  const [coordText, setCoordText] = useState("");
  const [coordError, setCoordError] = useState<string | null>(null);
  const [shown, setShown] = useState<Polygon | null>(null);
  const file = useRef<HTMLInputElement>(null);

  // Keep the text box in step with the contour when it changes from outside the box.
  if (geometry !== shown) {
    setShown(geometry);
    setCoordText(geometry ? formatCoordinates(geometry) : "");
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setFileError(false);
    const text = f.size > MAX_FILE_BYTES ? null : await f.text();
    const polygon = text === null ? null : parseContourText(text, f.name);
    if (!polygon) setFileError(true);
    else onChange(polygon);
    if (file.current) file.current.value = "";
  };

  const applyCoords = () => {
    const result = parseCoordinates(coordText);
    if ("polygon" in result) {
      setCoordError(null);
      onChange(result.polygon);
    } else {
      setCoordError(result.error === "need_three" ? t("coordsNeedThree") : t("coordsBadLine", { line: result.line }));
    }
  };

  return (
    <section className="sheet entry" aria-labelledby="boundary-title">
      <div className="row-between wrap-row">
        <h3 id="boundary-title">{t("boundaryTitle")}</h3>
        <span className="area-readout" data-testid="area" aria-live="polite">
          {geometry ? `${t("areaLabel")}: ${fmt.num(areaHa(geometry), 1)} ${t("unitHa")}` : t("boundaryNone")}
        </span>
      </div>
      <p className="hint">{t("boundaryHint")}</p>
      <LazyMap geometry={geometry} editable onChange={onChange} />
      {error && (
        <p className="field-error" role="alert" data-testid="geometry-error">
          {error}
        </p>
      )}
      <div className="form-actions split">
        <div className="inline-actions">
          <label className="secondary file-btn">
            <Upload aria-hidden="true" />
            {t("importFile")}
            <input
              ref={file}
              type="file"
              className="sr-only"
              data-testid="import-file"
              accept=".geojson,.json,.kml,application/geo+json,application/vnd.google-earth.kml+xml"
              onChange={(e) => void onFile(e.target.files?.[0])}
            />
          </label>
          {geometry && (
            <button type="button" className="secondary" onClick={() => onChange(null)}>
              <Trash2 aria-hidden="true" />
              {t("clearBoundary")}
            </button>
          )}
        </div>
        {fileError && (
          <p className="field-error" role="alert">
            {t("importError")}
          </p>
        )}
      </div>
      <details className="data-table">
        <summary>{t("coordsTitle")}</summary>
        <p className="hint">{t("coordsHint")}</p>
        <label htmlFor="coords" className="sr-only">
          {t("coordsTitle")}
        </label>
        <textarea
          id="coords"
          className="text-input mono"
          rows={5}
          placeholder={"51.690000, 70.930000\n51.690000, 70.950000\n51.700000, 70.950000"}
          value={coordText}
          onChange={(e) => setCoordText(e.target.value)}
          aria-describedby={coordError ? "coords-error" : undefined}
        />
        {coordError && (
          <p id="coords-error" className="field-error" role="alert">
            {coordError}
          </p>
        )}
        <button type="button" className="secondary" onClick={applyCoords}>
          {t("coordsApply")}
        </button>
      </details>
    </section>
  );
}
