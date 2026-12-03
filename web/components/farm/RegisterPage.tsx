"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorKey } from "@/lib/farm/errors";
import { useI18n } from "../I18n";
import { useAuth } from "./AuthProvider";
import { AuthCard } from "./AuthCard";
import { TextField } from "./fields";

const MIN_PASSWORD = 8;

export function RegisterPage() {
  const { t, lang } = useI18n();
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "", again: "", name: "", farm: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));
  const short = form.password !== "" && form.password.length < MIN_PASSWORD;
  const mismatch = form.again !== "" && form.again !== form.password;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (short || mismatch) return;
    setBusy(true);
    setError(null);
    try {
      await register({
        email: form.email.trim(),
        password: form.password,
        name: form.name.trim(),
        farm_name: form.farm.trim(),
        lang,
      });
      router.replace("/fields");
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };
  return (
    <AuthCard
      title={t("registerTitle")}
      intro={t("registerIntro")}
      next={null}
      error={error}
      footer={
        <>
          {t("haveAccount")} <Link href="/login">{t("login")}</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={(e) => void submit(e)}>
        <TextField id="name" label={t("name")} autoComplete="name" maxLength={120} value={form.name} onChange={set("name")} />
        <TextField id="farm" label={t("farmName")} maxLength={160} value={form.farm} onChange={set("farm")} />
        <TextField id="email" type="email" label={t("email")} autoComplete="email" required value={form.email} onChange={set("email")} />
        <TextField
          id="password"
          type="password"
          label={t("password")}
          hint={t("passwordHint", { n: MIN_PASSWORD })}
          error={short ? t("errWeakPassword") : null}
          autoComplete="new-password"
          required
          value={form.password}
          onChange={set("password")}
        />
        <TextField
          id="password2"
          type="password"
          label={t("password2")}
          error={mismatch ? t("passwordMismatch") : null}
          autoComplete="new-password"
          required
          value={form.again}
          onChange={set("again")}
        />
        <button type="submit" className="primary" disabled={busy}>
          {t("createAccount")}
        </button>
      </form>
      <p className="small">{t("privacyNote")}</p>
    </AuthCard>
  );
}
