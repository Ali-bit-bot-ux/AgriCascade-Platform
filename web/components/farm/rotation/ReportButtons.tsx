"use client";
import { useState } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { fetchReport, reportName, reportRequest, saveFile, type ReportFormat, type ReportSource } from "@/lib/farm/download";
import { errorKey } from "@/lib/farm/errors";
import { useI18n } from "../../I18n";

// Downloads the shown calculation. The file is built on request, so it takes a few seconds.
export function ReportButtons({ fieldId, fieldName, source }: { fieldId: number; fieldName: string; source: ReportSource }) {
  const { t, lang } = useI18n();
  const [busy, setBusy] = useState<ReportFormat | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const download = async (format: ReportFormat) => {
    setBusy(format);
    setMessage(null);
    try {
      const { url, init } = reportRequest(fieldId, format, lang, source);
      const name = reportName(fieldName, format);
      saveFile(await fetchReport(url, init), name);
      setMessage({ ok: true, text: t("repDone", { name }) });
    } catch (e) {
      setMessage({ ok: false, text: t(errorKey(e)) });
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="sheet entry" aria-labelledby="report-title">
      <h3 id="report-title">{t("repTitle")}</h3>
      <p>{t("repText")}</p>
      <div className="inline-actions rot-report">
        <button type="button" className="primary" disabled={busy !== null} onClick={() => void download("pdf")}>
          <FileText aria-hidden="true" />
          {t(busy === "pdf" ? "repBusy" : "repPdf")}
        </button>
        <button type="button" className="secondary" disabled={busy !== null} onClick={() => void download("xlsx")}>
          <FileSpreadsheet aria-hidden="true" />
          {t(busy === "xlsx" ? "repBusy" : "repXlsx")}
        </button>
      </div>
      {message && (
        <p className={message.ok ? "notice" : "notice alert"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
    </section>
  );
}
