"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { loginUrl } from "@/lib/farm/session";
import { Loading } from "../Status";
import { useAuth } from "./AuthProvider";

// Protected pages show nothing until the server confirms the session. A missing or
// ended session sends the user to the login page and back to this page afterwards.
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status, expired, signedOut } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (status !== "anon") return;
    router.replace(signedOut ? "/login" : loginUrl(window.location.pathname + window.location.search, expired));
  }, [status, expired, signedOut, router]);
  if (status !== "authed") return <Loading />;
  return <>{children}</>;
}
