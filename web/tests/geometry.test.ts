import { describe, expect, it } from "vitest";
import {
  areaHa,
  areaProblem,
  extractPolygon,
  formatCoordinates,
  outlinePoints,
  parseContourText,
  parseCoordinates,
  parseKml,
} from "@/lib/farm/geometry";

// About 1 km by 1 km at latitude 52: roughly 68 ha.
const square = {
  type: "Polygon" as const,
  coordinates: [[[70, 52], [70.0146, 52], [70.0146, 52.009], [70, 52.009], [70, 52]]],
};

describe("areaHa", () => {
  it("gives a plausible area for a 1 km square", () => {
    const a = areaHa(square);
    expect(a).toBeGreaterThan(60);
    expect(a).toBeLessThan(110);
  });
  it("subtracts holes", () => {
    const hole = [[70.004, 52.003], [70.008, 52.003], [70.008, 52.006], [70.004, 52.006], [70.004, 52.003]];
    expect(areaHa({ type: "Polygon", coordinates: [...square.coordinates, hole] })).toBeLessThan(areaHa(square));
  });
});

describe("extractPolygon", () => {
  it("reads Polygon, Feature, FeatureCollection and single-part MultiPolygon", () => {
    expect(extractPolygon(square)).toEqual(square);
    expect(extractPolygon({ type: "Feature", geometry: square, properties: {} })).toEqual(square);
    expect(extractPolygon({ type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [1, 2] } }, { type: "Feature", geometry: square }] })).toEqual(square);
    expect(extractPolygon({ type: "MultiPolygon", coordinates: [square.coordinates] })).toEqual(square);
  });
  it("refuses multi-part, points and junk", () => {
    expect(extractPolygon({ type: "MultiPolygon", coordinates: [square.coordinates, square.coordinates] })).toBeNull();
    expect(extractPolygon({ type: "Point", coordinates: [1, 2] })).toBeNull();
    expect(extractPolygon(null)).toBeNull();
    expect(extractPolygon("x")).toBeNull();
  });
  it("closes an open ring and rejects out-of-range or short rings", () => {
    const open = { type: "Polygon", coordinates: [[[70, 52], [71, 52], [71, 53]]] };
    expect(extractPolygon(open)?.coordinates[0]).toHaveLength(4);
    expect(extractPolygon({ type: "Polygon", coordinates: [[[200, 52], [71, 52], [71, 53], [200, 52]]] })).toBeNull();
    expect(extractPolygon({ type: "Polygon", coordinates: [[[70, 52], [71, 52]]] })).toBeNull();
  });
});

describe("KML and files", () => {
  const kml = `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><Polygon><outerBoundaryIs><LinearRing><coordinates>
    70,52,0 70.01,52,0 70.01,52.01,0 70,52.01,0 70,52,0</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>`;
  it("parses longitude,latitude tuples", () => {
    const p = parseKml(kml);
    expect(p?.coordinates[0]?.[0]).toEqual([70, 52]);
    expect(p?.coordinates[0]).toHaveLength(5);
  });
  it("returns null without a polygon", () => {
    expect(parseKml("<kml><Placemark><Point><coordinates>1,2</coordinates></Point></Placemark></kml>")).toBeNull();
    expect(parseKml("not xml")).toBeNull();
  });
  it("picks the parser from the name or the first character", () => {
    expect(parseContourText(kml, "f.kml")).not.toBeNull();
    expect(parseContourText(JSON.stringify(square), "f.geojson")).toEqual(square);
    expect(parseContourText("{broken", "f.json")).toBeNull();
  });
});

describe("typed coordinates", () => {
  it("reads latitude, longitude lines in several separators and closes the ring", () => {
    const r = parseCoordinates("51.69, 70.93\n51.69;70.95\n51.70 70.95\n");
    expect("polygon" in r && r.polygon.coordinates[0]).toEqual([[70.93, 51.69], [70.95, 51.69], [70.95, 51.7], [70.93, 51.69]]);
  });
  it("accepts a decimal comma", () => {
    const r = parseCoordinates("51,69; 70,93\n51,69; 70,95\n51,70; 70,95");
    expect("polygon" in r).toBe(true);
  });
  it("reports the bad line and too few points", () => {
    expect(parseCoordinates("51.69, 70.93\nabc")).toEqual({ error: "bad_line", line: 2 });
    expect(parseCoordinates("95, 70")).toEqual({ error: "bad_line", line: 1 });
    expect(parseCoordinates("51.69, 70.93\n51.7, 70.95")).toEqual({ error: "need_three" });
    expect(parseCoordinates("")).toEqual({ error: "need_three" });
  });
  it("round-trips through formatCoordinates", () => {
    const r = parseCoordinates("51.69, 70.93\n51.69, 70.95\n51.70, 70.95");
    if (!("polygon" in r)) throw new Error("no polygon");
    const again = parseCoordinates(formatCoordinates(r.polygon));
    expect("polygon" in again && again.polygon).toEqual(r.polygon);
  });
});

describe("area limits and outline", () => {
  it("flags too small and too big contours", () => {
    const tiny = { type: "Polygon" as const, coordinates: [[[70, 52], [70.0001, 52], [70.0001, 52.0001], [70, 52]]] };
    expect(areaProblem(tiny)).toBe("too_small");
    const huge = { type: "Polygon" as const, coordinates: [[[60, 50], [70, 50], [70, 55], [60, 55], [60, 50]]] };
    expect(areaProblem(huge)).toBe("too_big");
    expect(areaProblem(square)).toBe("none");
    expect(areaProblem(null)).toBe("none");
  });
  it("keeps the outline points inside the box", () => {
    for (const pair of outlinePoints(square, 56).split(" ")) {
      const [x, y] = pair.split(",").map(Number) as [number, number];
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(56);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(56);
    }
  });
});
