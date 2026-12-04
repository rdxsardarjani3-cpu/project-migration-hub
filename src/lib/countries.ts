/** ISO 3166-1 country choices; no reader location is inferred or invented. */
const ISO_CODES = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW";
export const COUNTRY_CODES = ISO_CODES.split(" ");
const codeSet = new Set(COUNTRY_CODES);
export const isValidCountry = (value: string) => codeSet.has(value);
const names = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => names.of(code) ?? code;
export const countryFlag = (code: string) => isValidCountry(code)
  ? String.fromCodePoint(...Array.from(code, (letter) => 127397 + letter.charCodeAt(0)))
  : "";

export type CountryChoice = { code: string; name: string };

export const COUNTRIES: CountryChoice[] = COUNTRY_CODES.map((code) => ({ code, name: countryName(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

/** Shortcuts readers type instead of the official name. */
const ALIASES: Record<string, string[]> = {
  AE: ["uae", "dubai", "abu dhabi"],
  CD: ["dr congo", "congo kinshasa", "zaire"],
  CG: ["congo brazzaville", "republic of congo"],
  CI: ["ivory coast"],
  CZ: ["czech", "czechia"],
  DE: ["deutschland"],
  GB: ["uk", "united kingdom", "great britain", "britain", "england", "scotland", "wales", "london"],
  IN: ["bharat"],
  IR: ["persia"],
  JP: ["nippon"],
  LA: ["laos"],
  MK: ["macedonia"],
  MM: ["burma"],
  NL: ["holland"],
  PS: ["palestine"],
  SA: ["ksa"],
  SZ: ["swaziland"],
  TL: ["east timor"],
  TR: ["turkey"],
  US: ["usa", "america", "united states"],
  VA: ["vatican"],
  ZA: ["rsa"],
};

/** Lowercase, no accents, no punctuation — so "Côte d’Ivoire" matches "ivory coast". */
const normalize = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

const flat = (value: string) => normalize(value).replace(/ /g, "");

const HAYSTACKS = new Map<string, string>(
  COUNTRIES.map(({ code, name }) => {
    const terms = [name, code, ...(ALIASES[code] ?? [])];
    return [code, [...terms.map(normalize), ...terms.map(flat)].filter(Boolean).join(" ")];
  }),
);

/**
 * Countries matching what the reader typed: by official name, by two-letter code
 * (so "pk" finds Pakistan), or by a common shortcut (so "uk" finds the United Kingdom).
 * Punctuation is ignored, so "u.s.a" finds the United States too.
 * An empty search returns the whole list, in name order.
 */
export function searchCountries(query: string): CountryChoice[] {
  const needle = normalize(query);
  if (!needle) return COUNTRIES;
  const needleFlat = needle.replace(/ /g, "");
  const isShortCode = /^[a-z]{1,3}$/.test(needle);
  return COUNTRIES.filter(({ code, name }) => {
    const haystack = HAYSTACKS.get(code) ?? "";
    if (isShortCode) {
      return code.startsWith(needle.toUpperCase())
        || normalize(name).startsWith(needle)
        || haystack.includes(needle)
        || haystack.includes(needleFlat);
    }
    return haystack.includes(needle) || haystack.includes(needleFlat);
  });
}
