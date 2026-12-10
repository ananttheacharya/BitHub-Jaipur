// Room name matching. The same classroom is written many ways in the timetable
// (C3, C 3, CR3, CR 03, CR-03 are one room). The map lives in tools/timetable/data/venue_aliases.csv.

export interface AliasRow {
  alias_name: string;
  canonical_classroom_id: string;
}

export interface AliasIndex {
  exact: Map<string, string>;
  loose: Map<string, string>;
}

export interface ResolvedVenue {
  rooms: string[];       // canonical classroom ids found, e.g. ["CR-04"]
  composite: boolean;    // the venue listed several places ("OD/CR 04")
}

/** Upper case, trimmed, single spaces. */
export function normalizeVenue(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toUpperCase();
}

/** Upper case with everything except letters and digits removed: "CR-03" and "CR 03" both become "CR03". */
function looseKey(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function buildAliasIndex(rows: AliasRow[]): AliasIndex {
  const exact = new Map<string, string>();
  const loose = new Map<string, string>();
  for (const r of rows) {
    const id = r.canonical_classroom_id.trim();
    const e = normalizeVenue(r.alias_name);
    const l = looseKey(r.alias_name);
    if (!e || !id) continue;
    const prevE = exact.get(e);
    if (prevE && prevE !== id) throw new Error(`alias "${r.alias_name}" points to both ${prevE} and ${id}`);
    const prevL = loose.get(l);
    if (prevL && prevL !== id) throw new Error(`alias "${r.alias_name}" clashes: ${l} is both ${prevL} and ${id}`);
    exact.set(e, id);
    loose.set(l, id);
  }
  return { exact, loose };
}

/** Parse the CSV text of venue_aliases.csv (two columns, header row, no quotes). */
export function parseAliasCsv(text: string): AliasRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  return lines.slice(1).map((l) => {
    const i = l.lastIndexOf(",");
    return { alias_name: l.slice(0, i), canonical_classroom_id: l.slice(i + 1) };
  });
}

function lookup(part: string, index: AliasIndex): string | null {
  return index.exact.get(normalizeVenue(part)) ?? index.loose.get(looseKey(part)) ?? null;
}

/**
 * Venue text -> the classrooms it names.
 * "C3" -> ["CR-03"]. "OD/CR 04" -> ["CR-04"] (composite). "Chem Lab" -> [] (not a classroom).
 */
export function resolveVenue(raw: string, index: AliasIndex): ResolvedVenue {
  const whole = lookup(raw, index);
  if (whole) return { rooms: [whole], composite: false };
  if (!raw.includes("/")) return { rooms: [], composite: false };
  const found: string[] = [];
  for (const part of raw.split("/")) {
    const id = lookup(part, index);
    if (id && !found.includes(id)) found.push(id);
  }
  return { rooms: found, composite: found.length > 0 };
}
