"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { errorKey } from "@/lib/farm/errors";
import { safeNext } from "@/lib/farm/session";
import { useI18n } from "../I18n";
import { useAuth } from "./AuthProvider";
import { AuthCard } from "./AuthCard";
import { TextField } from "./fields";

export function LoginPage() {
  const { t } = useI18n();
  const { status, login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const expired = params.get("expired") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "authed") router.replace(next);
  }, [status, next, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      router.replace(next);
    } catch (err) {
      setError(t(errorKey(err)));
      setBusy(false);
    }
  };
  return (
    <AuthCard
      title={t("loginTitle")}
      intro={expired ? t("sessionExpired") : t("loginIntro")}
      next={next}
      error={error}
      footer={
        <>
          {t("noAccount")} <Link href="/register">{t("signup")}</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={(e) => void submit(e)}>
        <TextField id="email" type="email" label={t("email")} autoComplete="email" required value={email} onChange={setEmail} />
        <TextField
          id="password"
          type="password"
          label={t("password")}
          autoComplete="current-password"
          required
          value={password}
          onChange={setPassword}
        />
        <button type="submit" className="primary" disabled={busy}>
          {t("login")}
        </button>
      </form>
    </AuthCard>
  );
}
