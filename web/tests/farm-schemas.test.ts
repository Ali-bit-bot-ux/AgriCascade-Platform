import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adviceSchema } from "@/lib/schemas";
import {
  bareSoilSchema,
  farmConfigSchema,
  fieldSchema,
  fieldsSchema,
  monitoringSchema,
  overviewSchema,
  riskSchema,
  seasonsSchema,
  userSchema,
} from "@/lib/farm/schemas";

// Real backend responses from backend/examples/farm.
const load = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`../../backend/examples/farm/${name}.json`, import.meta.url), "utf8"));

describe("farm schemas accept the real backend examples", () => {
  it.each([
    ["me", userSchema],
    ["field", fieldSchema],
    ["fields", fieldsSchema],
    ["config", farmConfigSchema],
    ["overview", overviewSchema],
    ["monitoring", monitoringSchema],
    ["seasons", seasonsSchema],
    ["risk", riskSchema],
    ["bare-soil", bareSoilSchema],
    ["advice", adviceSchema],
  ] as const)("%s", (name, schema) => {
    const result = schema.safeParse(load(name));
    expect(result.success, result.success ? "" : JSON.stringify(result.error.issues.slice(0, 5))).toBe(true);
  });

  it("rejects a response that breaks the contract", () => {
    expect(fieldSchema.safeParse({ ...(load("field") as object), geometry: { type: "Point" } }).success).toBe(false);
    expect(riskSchema.safeParse({ overall: "panic", latest_season: 2024, warnings: [] }).success).toBe(false);
  });
});
