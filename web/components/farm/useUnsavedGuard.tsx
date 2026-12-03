"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "../I18n";
import { ConfirmDialog } from "./ConfirmDialog";

// While `dirty` is true: the browser asks before reload or close, and a click on any
// in-site link opens our own question first. Returns the dialog to render.
export function useUnsavedGuard(dirty: boolean): { dialog: React.ReactNode; leave: (href: string) => void } {
  const router = useRouter();
  const { t } = useI18n();
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const link = (e.target as Element | null)?.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      setTarget(url.pathname + url.search);
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  const dialog = target ? (
    <ConfirmDialog
      title={t("unsavedTitle")}
      text={t("unsavedText")}
      confirmLabel={t("unsavedLeave")}
      danger
      onCancel={() => setTarget(null)}
      onConfirm={() => {
        const href = target;
        setTarget(null);
        router.push(href);
      }}
    />
  ) : null;
  return { dialog, leave: setTarget };
}
