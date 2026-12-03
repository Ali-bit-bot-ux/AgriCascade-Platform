import { describe, expect, it } from "vitest";
import { loginUrl, safeNext } from "@/lib/farm/session";
import { errorCode } from "@/lib/farm/api";
import { errorKey } from "@/lib/farm/errors";
import { FarmError } from "@/lib/farm/api";
import { isSmap2025, warningKey, warningVars } from "@/lib/farm/warnings";

describe("safeNext", () => {
  it("keeps site paths and refuses everything else", () => {
    expect(safeNext("/fields/3?tab=climate")).toBe("/fields/3?tab=climate");
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil", "javascript:alert(1)", "", null, undefined, "/login", "/a\nb"])
      expect(safeNext(bad), String(bad)).toBe("/fields");
  });
  it("builds a login url that carries the way back and the expired mark", () => {
    expect(loginUrl("/fields/3", true)).toBe("/login?next=%2Ffields%2F3&expired=1");
    expect(loginUrl("//x", false)).toBe("/login?next=%2Ffields");
  });
});

describe("error codes", () => {
  it("reads farm, platform and validation shapes", () => {
    expect(errorCode({ detail: "invalid_credentials" })).toBe("invalid_credentials");
    expect(errorCode({ detail: { code: "not_found", message: "x" } })).toBe("not_found");
    expect(errorCode({ detail: [{ loc: ["body"], msg: "x" }] })).toBe("invalid_input");
    expect(errorCode({ detail: "Some long English sentence" })).toBe("request_failed");
    expect(errorCode(null)).toBe("request_failed");
  });
  it("maps codes and statuses to dictionary keys", () => {
    expect(errorKey(new FarmError(401, "invalid_credentials"))).toBe("errInvalidCredentials");
    expect(errorKey(new FarmError(0, "network"))).toBe("errNetwork");
    expect(errorKey(new FarmError(404, "whatever"))).toBe("errFieldNotFound");
    expect(errorKey(new FarmError(503, "x"))).toBe("errSourceUnavailable");
    expect(errorKey(new Error("x"))).toBe("errGeneric");
  });
});

describe("warnings", () => {
  it("recognises the SMAP 2025 disagreement under several codes", () => {
    expect(isSmap2025("smap_2025_divergence")).toBe(true);
    expect(isSmap2025("smap_disagrees_with_era5")).toBe(true);
    expect(isSmap2025("smap_not_configured")).toBe(false);
    expect(warningKey({ code: "smap_2025_divergence", source: "smap", params: {} })).toBe("warnSmap2025");
  });
  it("falls back to a visible generic warning for unknown codes", () => {
    expect(warningKey({ code: "brand_new", source: "x", params: {} })).toBe("warnUnknown");
    expect(warningVars({ code: "brand_new", source: "x", params: { years: [2016, 2017], n: 3, skip: { a: 1 } } })).toMatchObject({
      source: "X",
      code: "brand_new",
      years: "2016, 2017",
      n: 3,
    });
  });
});
