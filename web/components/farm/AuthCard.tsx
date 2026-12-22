"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye } from "lucide-react";
import { errorKey } from "@/lib/farm/errors";
import { safeNext } from "@/lib/farm/session";
import { useI18n } from "../I18n";
import { useAuth } from "./AuthProvider";

// Cards of the sign-in and sign-up pages share this frame and the demo entry.
export function AuthCard({
  title,
  intro,
  next,
  error,
  children,
  footer,
}: {
  title: string;
  intro: string;
  next: string | null;
  error: string | null;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const { t, lang } = useI18n();
  const { demo } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const startDemo = async () => {
    setBusy(true);
    setDemoError(null);
    try {
      await demo(lang);
      router.replace(safeNext(next));
    } catch (e) {
      setDemoError(t(errorKey(e)));
      setBusy(false);
    }
  };
  return (
    <div className="auth-wrap">
      <section className="sheet entry auth-card">
        <h2 data-step-heading tabIndex={-1}>
          {title}
        </h2>
        <p className="intro">{intro}</p>
        {error && (
          <p className="notice alert" role="alert">
            {error}
          </p>
        )}
        {children}
        <p className="auth-footer">{footer}</p>
      </section>
      <section className="sheet entry auth-card demo-card">
        <h3>{t("demoTitle")}</h3>
        <p className="small">{t("demoText")}</p>
        {demoError && (
          <p className="notice alert" role="alert">
            {demoError}
          </p>
        )}
        <button type="button" className="secondary" disabled={busy} onClick={() => void startDemo()}>
          <Eye aria-hidden="true" />
          {t(busy ? "demoPreparing" : "demoStart")}
        </button>
      </section>
    </div>
  );
}
