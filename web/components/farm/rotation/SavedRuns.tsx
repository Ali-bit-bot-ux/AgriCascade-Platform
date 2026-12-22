"use client";
import { useState } from "react";
import { FolderOpen, Save, Trash2 } from "lucide-react";
import { z } from "zod";
import { farmRequest } from "@/lib/farm/api";
import { errorKey } from "@/lib/farm/errors";
import type { FarmConfig } from "@/lib/farm/schemas";
import { savedListSchema, savedSchema, type SavedItem } from "@/lib/farm/rotationSchemas";
import { useFarm } from "@/lib/farm/useFarm";
import { useI18n } from "../../I18n";
import { ErrorBox, Loading } from "../../Status";
import { ConfirmDialog } from "../ConfirmDialog";
import { TextField } from "../fields";
import { useNames } from "./useNames";
import { useSavedDate } from "./useSavedDate";

type Props = {
  fieldId: number;
  config: FarmConfig;
  // Request that stores the current settings under a title; null while a saved run is open.
  makeBody: ((title: string) => unknown) | null;
  // False while the settings give no result, so an empty calculation cannot be stored.
  canSave: boolean;
  onOpen: (id: number) => void;
  onDeleted: (id: number) => void;
};

export function SavedRuns({ fieldId, config, makeBody, canSave, onOpen, onDeleted }: Props) {
  const { t } = useI18n();
  const { text } = useNames(config);
  const savedDate = useSavedDate();
  const list = useFarm(savedListSchema, `/fields/${fieldId}/analyses`);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [removing, setRemoving] = useState<SavedItem | null>(null);
  const nameOf = (x: SavedItem) => x.title || t("rotSavedUntitled");
  const priority = (id: string) => {
    const p = config.priorities.find((x) => x.id === id);
    return p ? text(p.name) : id;
  };

  const run = async (action: () => Promise<unknown>, done: string | null) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage(done === null ? null : { ok: true, text: done });
      list.reload();
      return true;
    } catch (e) {
      setMessage({ ok: false, text: t(errorKey(e)) });
      return false;
    } finally {
      setBusy(false);
    }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!makeBody) return;
    const body = makeBody(title);
    const ok = await run(() => farmRequest(savedSchema, `/fields/${fieldId}/analyses`, { method: "POST", body }), t("rotSaved"));
    if (ok) setTitle("");
  };
  const remove = async (item: SavedItem) => {
    const ok = await run(() => farmRequest(z.undefined(), `/analyses/${item.id}`, { method: "DELETE" }), null);
    setRemoving(null);
    if (ok) onDeleted(item.id);
  };

  return (
    <section className="sheet entry" aria-labelledby="rot-saved">
      <h3 id="rot-saved">{t("rotSaveTitle")}</h3>
      {makeBody && (
        <form className="rot-save" onSubmit={(e) => void save(e)}>
          <TextField
            id="rot-name"
            label={t("rotSaveName")}
            value={title}
            maxLength={120}
            placeholder={t("rotSavePlaceholder")}
            onChange={setTitle}
          />
          <button type="submit" className="primary" disabled={busy || !canSave}>
            <Save aria-hidden="true" />
            {t("rotSave")}
          </button>
        </form>
      )}
      {message && (
        <p className={message.ok ? "notice" : "notice alert"} role={message.ok ? "status" : "alert"}>
          {message.text}
        </p>
      )}
      {list.status === "loading" && <Loading />}
      {list.status === "error" && <ErrorBox onRetry={list.reload} message={t(errorKey(list.error))} />}
      {list.data && list.data.analyses.length === 0 && <p className="small">{t("rotSavedEmpty")}</p>}
      {list.data && list.data.analyses.length > 0 && (
        <ul className="rot-saved">
          {list.data.analyses.map((x) => (
            <li key={x.id} data-testid="saved-run">
              <div>
                <strong className="block">{nameOf(x)}</strong>
                <span className="small">
                  {t("rotSavedLine", {
                    date: savedDate(x.created_at),
                    priority: x.summary.weights_custom ? t("rotWeightsOwn") : priority(x.summary.priority),
                    years: x.summary.horizon_years,
                    best: x.summary.best_variant_name ? text(x.summary.best_variant_name) : t("rotOwnTitle"),
                  })}
                </span>
              </div>
              <div className="inline-actions">
                <button type="button" className="secondary" aria-label={t("rotOpenNamed", { name: nameOf(x) })} onClick={() => onOpen(x.id)}>
                  <FolderOpen aria-hidden="true" />
                  {t("rotOpen")}
                </button>
                <button
                  type="button"
                  className="secondary danger-outline"
                  aria-label={t("rotDeleteNamed", { name: nameOf(x) })}
                  onClick={() => setRemoving(x)}
                >
                  <Trash2 aria-hidden="true" />
                  {t("rotDelete")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {removing && (
        <ConfirmDialog
          title={t("rotDeleteTitle", { name: nameOf(removing) })}
          text={t("rotDeleteText")}
          confirmLabel={t("rotDelete")}
          danger
          busy={busy}
          onCancel={() => setRemoving(null)}
          onConfirm={() => void remove(removing)}
        />
      )}
    </section>
  );
}
