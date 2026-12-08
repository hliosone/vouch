import { describe, expect, it } from "vitest";
import { derivePredicates, isEuCountry, isOver18 } from "./predicates.js";

const at = (iso: string) => Date.parse(iso);
const NOW = at("2026-12-08T12:00:00Z");

describe("isOver18", () => {
  it("turns 18 on the birthday itself, not the day before (UTC)", () => {
    expect(isOver18("2008-11-21", at("2026-11-21T00:00:00Z"))).toBe(true);
    expect(isOver18("2008-11-21", at("2026-11-20T23:59:59Z"))).toBe(false);
    expect(isOver18("2008-11-22", at("2026-11-21T12:00:00Z"))).toBe(false);
  });
  it("a 29 February birthday counts from 1 March in a non-leap year", () => {
    expect(isOver18("2008-02-29", at("2026-02-28T12:00:00Z"))).toBe(false);
    expect(isOver18("2008-02-29", at("2026-03-01T00:00:00Z"))).toBe(true);
  });
  it("accepts a timestamp, refuses junk and impossible dates", () => {
    expect(isOver18("1990-01-01T00:00:00Z", NOW)).toBe(true);
    expect(isOver18("not a date", NOW)).toBe(false);
    expect(isOver18("1990-02-30", NOW)).toBe(false);
    expect(isOver18("", NOW)).toBe(false);
  });
});

describe("isEuCountry", () => {
  it("knows EU member states, case-insensitive", () => {
    expect(isEuCountry("FR")).toBe(true);
    expect(isEuCountry("de")).toBe(true);
    expect(isEuCountry("HR")).toBe(true);
  });
  it("refuses non-members and junk", () => {
    for (const c of ["CH", "GB", "NO", "US", "EU", "", "FRA"]) expect(isEuCountry(c)).toBe(false);
  });
});

describe("derivePredicates", () => {
  it("adult EU national", () => {
    expect(derivePredicates({ birthdate: "1994-03-12", countries: ["FR"] }, NOW)).toEqual([
      { key: "over18", value: "true" },
      { key: "region", value: "EU" },
    ]);
  });
  it("minor outside the EU", () => {
    expect(derivePredicates({ birthdate: "2010-01-01", countries: ["CH"] }, NOW)).toEqual([
      { key: "over18", value: "false" },
      { key: "region", value: "NON_EU" },
    ]);
  });
  it("EU when any nationality is EU", () => {
    expect(derivePredicates({ birthdate: "1990-01-01", countries: ["CH", "IT"] }, NOW)[1].value).toBe("EU");
  });
  it("missing claims fail closed", () => {
    expect(derivePredicates({ birthdate: null, countries: [] }, NOW)).toEqual([
      { key: "over18", value: "false" },
      { key: "region", value: "NON_EU" },
    ]);
  });
});
