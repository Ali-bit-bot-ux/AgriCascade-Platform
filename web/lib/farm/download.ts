import { FarmError, errorCode, sessionEnded } from "./api";

export type ReportFormat = "pdf" | "xlsx";
// A saved run is reported as it was calculated; current settings are calculated anew and not stored.
export type ReportSource = { savedId: number } | { body: Record<string, unknown> };

export function reportRequest(fieldId: number, format: ReportFormat, lang: string, source: ReportSource): { url: string; init: RequestInit } {
  const base = `/api/farm/fields/${fieldId}/report.${format}`;
  if ("savedId" in source) {
    const query = new URLSearchParams({ lang, analysis_id: String(source.savedId) });
    return { url: `${base}?${query.toString()}`, init: { method: "GET" } };
  }
  return {
    url: base,
    init: {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "agro" },
      body: JSON.stringify({ ...source.body, lang }),
    },
  };
}

// File name from the field name: characters that file systems reject are replaced.
export function reportName(fieldName: string, format: ReportFormat): string {
  const safe = fieldName.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  return `AgriCascade${safe ? ` - ${safe}` : ""}.${format}`;
}

export async function fetchReport(url: string, init: RequestInit): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new FarmError(0, "network");
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    if (response.status === 401) sessionEnded();
    throw new FarmError(response.status, errorCode(body));
  }
  return response.blob();
}

export function saveFile(blob: Blob, name: string): void {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // The browser needs the address until the download has started.
  window.setTimeout(() => URL.revokeObjectURL(href), 10_000);
}
