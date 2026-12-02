"use client";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { useI18n } from "./I18n";

export function Loading({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <p className="notice" role="status">
      <Loader2 size={18} aria-hidden="true" />
      {label ?? t("loading")}
    </p>
  );
}

export function ErrorBox({ onRetry, message }: { onRetry: () => void; message?: string }) {
  const { t } = useI18n();
  return (
    <div className="notice alert" role="alert">
      <AlertTriangle size={18} aria-hidden="true" />
      <div>
        <strong>{t("errorTitle")}</strong>
        {message ?? t("errorText")}
        <button type="button" className="secondary retry" onClick={onRetry}>
          <RotateCcw aria-hidden="true" />
          {t("retry")}
        </button>
      </div>
    </div>
  );
}