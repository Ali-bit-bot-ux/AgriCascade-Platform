"use client";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { validationSchema } from "@/lib/schemas";
import { serverLang, snapshotLang, subscribeLang, writeLang } from "@/lib/langStore";
import { useRemote } from "@/lib/useRemote";
import { I18nProvider } from "./I18n";
import { TrustDialog } from "./TrustDialog";

const TrustContext = createContext<() => void>(() => undefined);
// Opens the "can I trust this" dialog from anywhere.
export const useTrust = () => useContext(TrustContext);

function TrustHost({ open, onClose }: { open: boolean; onClose: () => void }) {
  const validation = useRemote(validationSchema, open ? "/api/validation" : null);
  return open ? <TrustDialog validation={validation} onClose={onClose} /> : null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribeLang, snapshotLang, serverLang);
  const [trust, setTrust] = useState(false);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const open = useCallback(() => setTrust(true), []);
  return (
    <I18nProvider lang={lang} setLang={writeLang}>
      <TrustContext.Provider value={open}>
        {children}
        <TrustHost open={trust} onClose={() => setTrust(false)} />
      </TrustContext.Provider>
    </I18nProvider>
  );
}
