// Where to go after login. Only a path on this site is accepted, so a crafted link
// cannot send the user to another address.
export function safeNext(value: string | null | undefined, fallback = "/fields"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  if (value === "/login" || value === "/register") return fallback;
  return value;
}

export function loginUrl(next: string, expired: boolean): string {
  const params = new URLSearchParams({ next: safeNext(next) });
  if (expired) params.set("expired", "1");
  return `/login?${params.toString()}`;
}
