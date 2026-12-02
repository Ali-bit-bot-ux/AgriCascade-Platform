"use client";
import { useEffect, useRef, useState } from "react";
import { MapPin, PanelTop, Sprout } from "lucide-react";
import { adviceSchema, catalogSchema, signalSchema, validationSchema } from "@/lib/schemas";
import type { Lang } from "@/lib/schemas";
import { emptySelection, resolveField, type Selection } from "@/lib/field";
import { signalUrl } from "@/lib/api";
import { useRemote } from "@/lib/useRemote";
import { I18nProvider, useI18n } from "./I18n";
import { Header } from "./Header";
import { StepsNav, type Step } from "./StepsNav";
import { ErrorBox, Loading } from "./Status";
import { FieldStep } from "./FieldStep";
import { Passport } from "./Passport";
import { SignalStep } from "./SignalStep";
import { AdviceStep } from "./AdviceStep";
import { TrustDialog } from "./TrustDialog";

function Workspace({ onLang }: { onLang: (lang: Lang) => void }) {
  const { t, lang, contentLang } = useI18n();
  const [step, setStep] = useState<Step>(1);
  const [selection, setSelection] = useState<Selection>(emptySelection);
  const [trust, setTrust] = useState(false);
  const catalog = useRemote(catalogSchema, "/api/catalog");
  const validation = useRemote(validationSchema, "/api/validation");
  const field = catalog.data ? resolveField(catalog.data, selection) : null;
  const signal = useRemote(
    signalSchema,
    field && step >= 2 ? signalUrl(field.region, field.year) : null,
  );
  const advice = useRemote(
    adviceSchema,
    field && step === 3 ? "/api/advice" : null,
    field
      ? JSON.stringify({
          crop_id: field.crop,
          soil_id: field.soil,
          ...(field.stage === null ? {} : { stage_index: field.stage }),
          lang: contentLang,
        })
      : undefined,
  );
  const previous = useRef(step);
  useEffect(() => {
    if (previous.current !== step)
      document.querySelector<HTMLElement>("[data-step-heading]")?.focus({ preventScroll: true });
    previous.current = step;
  }, [step, catalog.data]);

  const go = (next: Step) => {
    setStep(next);
    window.scrollTo({ top: 0 });
  };
  let main: React.ReactNode;
  if (catalog.status === "loading") main = <Loading />;
  else if (catalog.status === "error") main = <ErrorBox onRetry={catalog.retry} />;
  else if (catalog.data && field) {
    const cat = catalog.data;
    const side = <Passport catalog={cat} field={field} />;
    main =
      step === 1 ? (
        <div className="workspace-grid">
          <FieldStep
            catalog={cat}
            field={field}
            onChange={(patch) => setSelection({ ...field, ...patch })}
            onNext={() => go(2)}
          />
          {side}
        </div>
      ) : (
        <div className="workspace-grid">
          {step === 2 ? (
            <SignalStep
              catalog={cat}
              field={field}
              signal={signal}
              validation={validation}
              onBack={() => go(1)}
              onNext={() => go(3)}
              onTrust={() => setTrust(true)}
            />
          ) : (
            <AdviceStep catalog={cat} field={field} advice={advice} onBack={() => go(2)} />
          )}
          {side}
        </div>
      );
  }
  return (
    <>
      <a className="skip-link no-print" href="#main">
        {t("skipLink")}
      </a>
      <Header onLang={onLang} onTrust={() => setTrust(true)} />
      <main id="main" className="wrap" data-lang={lang}>
        {step === 1 && (
          <section className="hero no-print">
            <div className="hero-place">
              <MapPin size={15} aria-hidden="true" />
              {t("heroPlace")}
            </div>
            <h1>{t("heroTitle")}</h1>
            <p>{t("heroText")}</p>
          </section>
        )}
        <p className="notice past-note no-print" data-testid="past-note">
          {t("pastNote")}
        </p>
        <div className="steps-row">
          <StepsNav step={step} onStep={go} />
        </div>
        {main}
      </main>
      <footer className="wrap no-print">
        <span className="brand-line">
          <Sprout size={16} aria-hidden="true" /> {t("brand")} · {t("footerAuthors")}
        </span>
        <button type="button" className="footer-link" onClick={() => setTrust(true)}>
          <PanelTop size={15} aria-hidden="true" />
          {t("footerSources")}
        </button>
      </footer>
      {trust && <TrustDialog validation={validation} onClose={() => setTrust(false)} />}
    </>
  );
}

export function App() {
  const [lang, setLang] = useState<Lang>("ru");
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (
    <I18nProvider lang={lang}>
      <Workspace onLang={setLang} />
    </I18nProvider>
  );
}