import { describe, expect, it } from "vitest";
import { COUNTRIES, isValidCountry, searchCountries } from "@/lib/countries";

const codes = (query: string) => searchCountries(query).map((country) => country.code);

describe("country search on the sign-up page", () => {
  it("finds a country from a few letters of its name", () => {
    expect(codes("paki")).toContain("PK");
    expect(codes("united arab")).toContain("AE");
  });
  it("finds a country from its two-letter code", () => {
    expect(codes("pk")).toContain("PK");
    expect(codes("in")).toContain("IN");
  });
  it("finds a country from a shortcut readers actually type", () => {
    expect(codes("usa")).toContain("US");
    expect(codes("uk")).toContain("GB");
    expect(codes("uae")).toContain("AE");
    expect(codes("turkey")).toContain("TR");
    expect(codes("holland")).toContain("NL");
  });
  it("ignores accents and punctuation", () => {
    expect(codes("turkiye")).toContain("TR");
    expect(codes("ivory coast")).toContain("CI");
    expect(codes("u.s.a")).toContain("US");
  });
  it("keeps every result a real country code", () => {
    for (const query of ["paki", "pk", "korea", "congo", ""]) {
      for (const { code } of searchCountries(query)) {
        expect(isValidCountry(code)).toBe(true);
      }
    }
  });
  it("shows nothing when no country matches, and everything when nothing is typed", () => {
    expect(searchCountries("zzzzqq")).toEqual([]);
    expect(searchCountries("")).toHaveLength(COUNTRIES.length);
  });
});
