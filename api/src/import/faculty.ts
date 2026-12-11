// Faculty names: the code -> full name legend, and the optional official directory.
import { parseCsv } from "./csv";
import { facultyDirectoryRow } from "../contracts/faculty";

export interface LegendEntry { facultyCode: string; fullName: string | null; sourceFile: string | null }
export interface LegendParse { entries: LegendEntry[]; problems: string[] }

/** faculty_legend.csv: faculty_code, full_name, source_file. Codes are upper-cased; an empty name means "not found". */
export function parseFacultyLegend(text: string): LegendParse {
  const problems: string[] = [];
  const header = (text.split(/\r?\n/)[0] ?? "").split(",").map((h) => h.trim());
  if (!header.includes("faculty_code") || !header.includes("full_name")) {
    return { entries: [], problems: ["header must have faculty_code and full_name"] };
  }
  const seen = new Map<string, LegendEntry>();
  parseCsv(text).forEach((r, i) => {
    const code = (r.faculty_code ?? "").trim().toUpperCase();
    const name = (r.full_name ?? "").replace(/\s+/g, " ").trim();
    if (!code) { problems.push(`line ${i + 2}: empty faculty_code`); return; }
    const prev = seen.get(code);
    if (prev && prev.fullName && name && prev.fullName !== name) {
      problems.push(`line ${i + 2}: ${code} has two different names ("${prev.fullName}" and "${name}")`);
      return;
    }
    if (!prev || (!prev.fullName && name)) seen.set(code, { facultyCode: code, fullName: name || null, sourceFile: (r.source_file ?? "").trim() || null });
  });
  return { entries: [...seen.values()], problems };
}

export interface LegendCheck {
  withoutName: string[];       // in the timetable, no name in the legend
  notInTimetable: string[];    // in the legend, never teaches in the timetable (typo or old teacher)
}

export function checkLegend(legend: LegendEntry[], timetableCodes: string[]): LegendCheck {
  const named = new Set(legend.filter((l) => l.fullName).map((l) => l.facultyCode));
  const used = new Set(timetableCodes.map((c) => c.toUpperCase()));
  return {
    withoutName: [...used].filter((c) => !named.has(c)).sort(),
    notInTimetable: legend.map((l) => l.facultyCode).filter((c) => !used.has(c)).sort(),
  };
}

export interface DirectoryParse { rows: Array<{ facultyCode: string; fullName: string; email: string; department: string | null }>; problems: string[] }

/** Official directory (faculty_code, full_name, email, department): checked against the API contract, duplicates rejected. */
export function parseFacultyDirectory(text: string): DirectoryParse {
  const problems: string[] = [];
  const rows: DirectoryParse["rows"] = [];
  const codes = new Set<string>(); const emails = new Set<string>();
  parseCsv(text).forEach((r, i) => {
    const line = i + 2;
    const p = facultyDirectoryRow.safeParse({ faculty_code: (r.faculty_code ?? "").trim().toUpperCase(), full_name: (r.full_name ?? "").trim(),
      email: (r.email ?? "").trim().toLowerCase(), ...(r.department?.trim() ? { department: r.department.trim() } : {}) });
    if (!p.success) { problems.push(`line ${line}: ${p.error.issues.map((x) => `${x.path.join(".")} ${x.message}`).join("; ")}`); return; }
    if (codes.has(p.data.faculty_code)) { problems.push(`line ${line}: code ${p.data.faculty_code} appears twice`); return; }
    if (emails.has(p.data.email)) { problems.push(`line ${line}: email ${p.data.email} appears twice`); return; }
    codes.add(p.data.faculty_code); emails.add(p.data.email);
    rows.push({ facultyCode: p.data.faculty_code, fullName: p.data.full_name, email: p.data.email, department: p.data.department ?? null });
  });
  return { rows, problems };
}
