"use client";
import { useEffect, useRef } from "react";
import { useI18n } from "../I18n";

// A modal question. Focus starts on the safe button and returns to the opener when it closes.
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    el?.showModal();
    return () => {
      el?.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog ref={dialog} className="confirm" aria-labelledby="confirm-title" onCancel={onCancel}>
      <div className="dialog-content">
        <h2 id="confirm-title">{title}</h2>
        <p>{text}</p>
        <div className="form-actions">
          <button type="button" className="secondary" autoFocus onClick={onCancel}>
            {t("cancel")}
          </button>
          <button type="button" className={danger ? "primary danger" : "primary"} disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
