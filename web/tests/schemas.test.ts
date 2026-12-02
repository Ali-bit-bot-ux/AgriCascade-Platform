import { describe, expect, it } from "vitest";
import { adviceSchema, catalogSchema, signalSchema, validationSchema } from "@/lib/schemas";
import { catalog, makeAdvice, makeSignal, validation } from "./fixtures";

describe("contract schemas", () => {
  it("accept the contract-shaped mocks", () => {
    expect(catalogSchema.safeParse(catalog).success).toBe(true);
    for (const verdict of ["calm", "watch", "warning"] as const)
      expect(signalSchema.safeParse(makeSignal(verdict)).success).toBe(true);
    expect(validationSchema.safeParse(validation).success).toBe(true);
    for (const fit of ["optimal", "risk", "neutral"] as const)
      expect(adviceSchema.safeParse(makeAdvice(fit)).success).toBe(true);
  });
  it("keep null as null instead of turning it into 0", () => {
    const parsed = signalSchema.parse(makeSignal("warning"));
    expect(parsed.smai[2].median).toBeNull();
    expect(parsed.ndvi[2].median_z).toBeNull();
    expect(parsed.alarm.ndvi_date).toBe("2021-07-11");
  });
  it("reject an unknown verdict", () => {
    expect(signalSchema.safeParse({ ...makeSignal("calm"), verdict: "panic" }).success).toBe(false);
  });
  it("reject numbers sent as strings", () => {
    const bad = { ...validation, points: "160" };
    expect(validationSchema.safeParse(bad).success).toBe(false);
  });
  it("reject a response with a missing required block", () => {
    const { precip: _precip, ...rest } = makeSignal("calm");
    void _precip;
    expect(signalSchema.safeParse(rest).success).toBe(false);
  });
  it("reject an unknown soil_fit or match", () => {
    expect(adviceSchema.safeParse({ ...makeAdvice(), soil_fit: "great" }).success).toBe(false);
    expect(adviceSchema.safeParse({ ...makeAdvice(), match: "fuzzy" }).success).toBe(false);
  });
});