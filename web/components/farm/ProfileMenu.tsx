"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogIn, LogOut, UserRound } from "lucide-react";
import { useI18n } from "../I18n";
import { useAuthOptional } from "./AuthProvider";

export function ProfileMenu() {
  const auth = useAuthOptional();
  const { t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        box.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!auth || auth.status === "loading") return null;
  if (auth.status === "anon" || !auth.user) {
    return (
      <Link href="/login" className="link profile-login">
        <LogIn aria-hidden="true" />
        {t("login")}
      </Link>
    );
  }
  const { user } = auth;
  const label = user.is_demo ? t("demoUser") : user.name.trim() || user.email;
  return (
    <div className="profile" ref={box}>
      <button
        type="button"
        className="profile-btn"
        aria-label={label}
        aria-expanded={open}
        aria-controls="profile-menu"
        onClick={() => setOpen((v) => !v)}
      >
        <UserRound size={18} aria-hidden="true" />
        <span className="profile-name">{label}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div id="profile-menu" className="profile-pop">
          <p className="small">{user.is_demo ? t("demoUserHint") : user.email}</p>
          {user.farm_name && !user.is_demo && <p className="small">{user.farm_name}</p>}
          <button
            type="button"
            className="link"
            onClick={() => {
              setOpen(false);
              void auth.logout().then(() => router.push("/login"));
            }}
          >
            <LogOut aria-hidden="true" />
            {t("logout")}
          </button>
        </div>
      )}
    </div>
  );
}
