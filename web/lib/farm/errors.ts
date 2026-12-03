import type { DictKey } from "@/lib/i18n";
import { FarmError } from "./api";

const known: Record<string, DictKey> = {
  network: "errNetwork",
  upstream_unavailable: "errNetwork",
  contract: "errContract",
  invalid_credentials: "errInvalidCredentials",
  email_taken: "errEmailTaken",
  invalid_email: "errInvalidEmail",
  weak_password: "errWeakPassword",
  too_many_attempts: "errTooMany",
  registration_disabled: "errRegistrationDisabled",
  not_authenticated: "errNotAuthenticated",
  csrf_header_missing: "errCsrf",
  field_not_found: "errFieldNotFound",
  not_found: "errFieldNotFound",
  invalid_input: "errInvalidInput",
};

// One short, translated message per error code. Server text never reaches the screen.
export function errorKey(error: unknown): DictKey {
  if (error instanceof FarmError) {
    if (known[error.code]) return known[error.code] as DictKey;
    if (error.status === 404) return "errFieldNotFound";
    if (error.status === 503) return "errSourceUnavailable";
    if (error.status === 422) return "errInvalidInput";
  }
  return "errGeneric";
}
