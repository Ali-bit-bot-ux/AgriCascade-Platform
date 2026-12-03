"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import type { Lang } from "@/lib/schemas";
import { farmRequest, onUnauthorized } from "@/lib/farm/api";
import { userSchema, type User } from "@/lib/farm/schemas";

type Status = "loading" | "anon" | "authed";
type RegisterBody = { email: string; password: string; name: string; farm_name: string; lang: Lang };
type Auth = {
  status: Status;
  user: User | null;
  // True when the last sign-out was not chosen by the user: the session expired.
  expired: boolean;
  // True after the user chose to sign out, so the login page needs no way back.
  signedOut: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (body: RegisterBody) => Promise<void>;
  demo: (lang: Lang) => Promise<void>;
  logout: () => Promise<void>;
};
const Context = createContext<Auth | null>(null);
const okSchema = z.object({ status: z.string() });

// The session lives in an HttpOnly cookie that scripts cannot read. This provider only
// remembers who the server says is signed in; nothing is stored in the browser.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [expired, setExpired] = useState(false);
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    farmRequest(userSchema, "/auth/me", { signal: controller.signal, quiet401: true }).then(
      (u) => {
        setUser(u);
        setStatus("authed");
      },
      () => {
        if (!controller.signal.aborted) setStatus("anon");
      },
    );
    return () => controller.abort();
  }, []);

  useEffect(
    () =>
      onUnauthorized(() => {
        setUser(null);
        setStatus("anon");
        setExpired(true);
      }),
    [],
  );

  const accept = useCallback((u: User) => {
    setUser(u);
    setStatus("authed");
    setExpired(false);
    setSignedOut(false);
  }, []);

  const value = useMemo<Auth>(
    () => ({
      status,
      user,
      expired,
      signedOut,
      login: async (email, password) =>
        accept(await farmRequest(userSchema, "/auth/login", { method: "POST", body: { email, password }, quiet401: true })),
      register: async (body) =>
        accept(await farmRequest(userSchema, "/auth/register", { method: "POST", body, quiet401: true })),
      demo: async (lang) =>
        accept(await farmRequest(userSchema, `/auth/demo?lang=${lang}`, { method: "POST", quiet401: true })),
      logout: async () => {
        await farmRequest(okSchema, "/auth/logout", { method: "POST", quiet401: true }).catch(() => undefined);
        setUser(null);
        setStatus("anon");
        setExpired(false);
        setSignedOut(true);
      },
    }),
    [status, user, expired, signedOut, accept],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAuth(): Auth {
  const value = useContext(Context);
  if (!value) throw new Error("AuthProvider is missing");
  return value;
}

// The header lives outside the farm pages too; there it has no session to show.
export function useAuthOptional(): Auth | null {
  return useContext(Context);
}
