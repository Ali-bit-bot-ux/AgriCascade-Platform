import { outlinePoints } from "@/lib/farm/geometry";
import type { Polygon } from "@/lib/farm/schemas";

// The field contour as a plain SVG. It needs no map tiles, so it works offline.
export function FieldOutline({ geometry, size = 56, label }: { geometry: Polygon; size?: number; label: string }) {
  return (
    <svg
      className="outline"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
    >
      <rect width={size} height={size} rx="8" fill="#f2f4ea" stroke="#d9e3d4" />
      <polygon points={outlinePoints(geometry, size)} fill="#9fc7a2" fillOpacity="0.55" stroke="#2f6b45" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
