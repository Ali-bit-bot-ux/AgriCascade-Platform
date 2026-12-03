"use client";
import dynamic from "next/dynamic";

// The map needs the browser (Leaflet touches window), and its code is only fetched when a map is shown.
export const LazyMap = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="map-canvas map-loading" />,
});
