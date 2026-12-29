import { env } from "ziran/process/command";

export interface EncodingGroup {
  label: string;
  names: string[];
}

// The groups of Xfce Terminal's Set Encoding menu. VTE rejects the ISO-2022
// sets that Xfce also lists, because their escape sequences switch tables.
export const encodingGroups: EncodingGroup[] = [
  { label: "Unicode", names: ["UTF-8"] },
  { label: "Western European", names: ["ISO-8859-1", "ISO-8859-15", "WINDOWS-1252", "IBM850"] },
  { label: "Central European", names: ["ISO-8859-2", "ISO-8859-3", "WINDOWS-1250", "IBM852"] },
  { label: "South-Eastern European", names: ["ISO-8859-16"] },
  { label: "Baltic", names: ["ISO-8859-4", "ISO-8859-13", "WINDOWS-1257"] },
  { label: "Turkish", names: ["ISO-8859-9", "WINDOWS-1254", "IBM857"] },
  { label: "Cyrillic", names: ["KOI8-R", "KOI8-U", "ISO-8859-5", "WINDOWS-1251", "IBM855", "ISO-IR-111"] },
  { label: "Chinese Traditional", names: ["BIG5", "BIG5-HKSCS", "EUC-TW"] },
  { label: "Chinese Simplified", names: ["GB18030"] },
  { label: "Korean", names: ["EUC-KR"] },
  { label: "Japanese", names: ["SHIFT_JIS", "EUC-JP"] },
  { label: "Greek", names: ["ISO-8859-7", "WINDOWS-1253"] },
  { label: "Arabic", names: ["ISO-8859-6", "IBM864", "WINDOWS-1256"] },
  { label: "Hebrew", names: ["ISO-8859-8", "ISO-8859-8-I", "IBM862", "WINDOWS-1255"] },
  { label: "Thai", names: ["TIS-620", "ISO-8859-11", "IBM874"] },
  { label: "Vietnamese", names: ["TCVN", "WINDOWS-1258"] },
  { label: "Other", names: ["ISO-8859-10", "ISO-8859-14", "ARMSCII-8"] }
];

// Returns the listed spelling, or an empty string for an unsupported name.
export function knownEncoding(name: string): string {
  const wanted = name.toUpperCase();
  for (let group = 0; group < encodingGroups.length; group++) {
    if (encodingGroups[group].names.indexOf(wanted) >= 0) return wanted;
  }
  return "";
}

// Locales spell their codeset as UTF-8, utf8, ISO-8859-1 or iso88591.
export function localeEncoding(): string {
  const locale = env("LC_ALL") || env("LC_CTYPE") || env("LANG") || "";
  const dot = locale.indexOf(".");
  if (dot < 0) return "UTF-8";
  const codeset = locale.slice(dot + 1).split("@")[0].toUpperCase();
  const wanted = codeset.split("-").join("").split("_").join("");
  for (let group = 0; group < encodingGroups.length; group++) {
    const names = encodingGroups[group].names;
    for (let index = 0; index < names.length; index++) {
      if (names[index].split("-").join("").split("_").join("") === wanted) return names[index];
    }
  }
  return "UTF-8";
}
