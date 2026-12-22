"use client";
import { Sprout } from "lucide-react";
import { useI18n } from "../I18n";
import { Header } from "../Header";
import { useTrust } from "../Providers";
import { AuthProvider } from "./AuthProvider";

// Frame of the "My fields" pages and the time machine: skip link, header with the session menu, content, footer.
export function Frame({ children }: { children: React.ReactNode }) {
  const { t, lang } = useI18n();
  const openTrust = useTrust();
  return (
    <>
      <a className="skip-link no-print" href="#main">
        {t("skipLink")}
      </a>
      <Header />
      <main id="main" className="wrap farm-main" data-lang={lang}>
        {children}
      </main>
      <footer className="wrap no-print">
        <span className="brand-line">
          <Sprout size={16} aria-hidden="true" /> {t("brand")} · {t("footerAuthors")}
        </span>
        <button type="button" className="footer-link" onClick={openTrust}>
          {t("footerSources")}
        </button>
      </footer>
    </>
  );
}

export function FarmShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Frame>{children}</Frame>
    </AuthProvider>
  );
}
