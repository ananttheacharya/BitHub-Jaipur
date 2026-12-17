import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ulid } from "ulid";
import { prepareTimetableImport, type ImportRaw } from "../import/timetable";
import { parseFacultyLegend } from "../import/faculty";
import { parseCsv } from "../import/csv";
import { buildAliasIndex, type AliasRow } from "../logic/aliases";
import { memoryFacultyRepo, memoryRoomsRepo } from "../handlers/memory";
import type { FacultyRecord, FacultyRepo, RoomsRepo } from "../handlers/repo";
import type { RoomWithType } from "../handlers/types";
import type { CalendarRow } from "../logic/calendar";
import type { Entry, RoomOverride } from "../logic/types";
import type { SavedMedia } from "./media";

export type RoleName = "student" | "coordinator" | "faculty" | "organizer" | "admin";
export type NotificationPref = "off" | "digest_daily" | "digest_weekly" | "instant";

export interface UserRoleRow {
  id: number;
  userId: number;
  role: RoleName;
  clubId: number | null;
  clubSlug: string | null;
  facultyCode: string | null;
  grantedBy: number | null;
  grantedAt: string;
  revokedBy: number | null;
  revokedAt: string | null;
  reason: string | null;
}

export interface UserRow {
  id: number;
  publicId: string;
  authProviderId: string;
  email: string;
  emailVerifiedAt: string | null;
  displayName: string;
  rollNo: string | null;
  programmeCode: string | null;
  batchYear: number | null;
  status: "active" | "suspended";
  lastSeenAt: string;
  createdAt: string;
}

export interface RoleRequestRow {
  id: number;
  publicId: string;
  userId: number;
  userEmail: string;
  userDisplayName: string;
  role: "coordinator" | "faculty";
  clubId: number | null;
  clubSlug: string | null;
  clubName: string | null;
  facultyCode: string | null;
  details: Record<string, unknown>;
  status: "pending" | "approved" | "rejected" | "withdrawn";
  reviewedBy: number | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

export interface AuditRow {
  id: number;
  at: string;
  actorUserId: number | null;
  actorEmail: string | null;
  actorIp: string | null;
  actorUa: string | null;
  requestId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  before: unknown;
  after: unknown;
  reason: string | null;
}

export interface PendingActionRow {
  id: number;
  publicId: string;
  kind: "grant_admin" | "bulk_delete" | "export" | "toggle_email_flag";
  payload: Record<string, unknown>;
  requestedBy: number;
  requestedByEmail: string;
  requestedAt: string;
  expiresAt: string;
  approvedBy: number | null;
  approvedAt: string | null;
  status: "pending" | "approved" | "rejected" | "expired";
  note: string | null;
}

export interface EmailOutboxRow {
  id: number;
  toEmail: string;
  template: string;
  vars: Record<string, unknown>;
  category: "otp" | "club_digest" | "club_instant" | "system";
  dedupeKey: string | null;
  status: "queued" | "sending" | "sent" | "failed" | "suppressed";
  attempts: number;
  nextAttemptAt: string;
  providerMessageId: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface EmailSuppressionRow {
  email: string;
  reason: "bounce" | "complaint" | "unsubscribe_all";
  at: string;
}

export interface ImportBatchRow {
  id: number;
  publicId: string;
  kind: "rooms" | "timetable" | "calendar" | "faculty" | "programmes" | "clubs" | "videos" | "content";
  fileName: string;
  sha256: string;
  rowsTotal: number;
  rowsOk: number;
  rowsErr: number;
  diff: Record<string, unknown>;
  status: "dry_run" | "applied" | "rolled_back";
  createdBy: number;
  appliedBy: number | null;
  appliedAt: string | null;
  createdAt: string;
}

export interface ClubRow {
  id: number;
  publicId: string;
  slug: string;
  name: string;
  tagline: string;
  shortDesc: string;
  aboutMd: string;
  category: "technical" | "cultural" | "sports" | "social" | "other";
  contactEmail: string | null;
  instagram: string | null;
  logoUrl: string | null;
  highlights: string[];
  themeVariant: string;
  isActive: boolean;
  deletedAt: string | null;
  createdAt: string;
}

export interface ClubEventRow {
  id: number;
  publicId: string;
  clubId: number;
  title: string;
  bodyMd: string;
  startsAt: string;
  endsAt: string | null;
  venue: string;
  classroomId: string | null;
  posterMediaId: string | null;
  posterUrl: string | null;
  registrationUrl: string | null;
  audience: "all" | "first_year" | "second_year";
  status: "published" | "cancelled" | "taken_down";
  takedownReason: string | null;
  createdBy: number;
  deletedAt: string | null;
  createdAt: string;
}

export interface CampusLocationRow {
  id: number;
  name: string;
  kind: "academic" | "hostel" | "food" | "sports" | "transport" | "other";
  sort: number;
}

export interface LfItemRow {
  id: number;
  publicId: string;
  kind: "lost" | "found";
  title: string;
  description: string;
  category: "id_card" | "electronics" | "keys" | "bottle" | "books" | "clothing" | "wallet" | "other";
  locationId: number | null;
  locationText: string;
  occurredAt: string;
  photoMediaId: string | null;
  photoUrl: string | null;
  contactPref: "email" | "phone_on_request";
  status: "open" | "resolved" | "expired" | "removed";
  autoHidden: boolean;
  removeReason: string | null;
  renewCount: number;
  resolvedAt: string | null;
  expiresAt: string;
  createdBy: number;
  deletedAt: string | null;
  createdAt: string;
}

export interface LfReportRow {
  id: number;
  itemId: number;
  reporterId: number;
  reason: "spam" | "inappropriate" | "scam" | "other";
  note: string | null;
  status: "open" | "actioned" | "dismissed";
  handledBy: number | null;
  createdAt: string;
}

export interface CuratedVideo {
  id: number;
  topicKey: string; // e.g. "MA24101:1:0"
  subjectCode: string;
  moduleNumber: number;
  topicTitle: string;
  option: 1 | 2;
  title: string;
  channel: string;
  durationSec: number;
  youtubeId: string;
  lang: "en" | "hi" | "mixed";
  isAvailable: boolean;
  lastCheckedAt: string;
}

export const INSTITUTE_EMAIL_RE = /^[^@\s]+@bitmesra\.ac\.in$/i;

export function isInstituteEmail(email: string): boolean {
  return INSTITUTE_EMAIL_RE.test(email.trim());
}

function isoOffsetDays(days: number, hourIst = 17, minuteIst = 0): string {
  const d = new Date(Date.now() + days * 86_400_000);
  const ist = new Date(d.getTime() + 330 * 60_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${ist.getUTCFullYear()}-${p(ist.getUTCMonth() + 1)}-${p(ist.getUTCDate())}T${p(hourIst)}:${p(minuteIst)}:00+05:30`;
}

function repoRoot(): string {
  // Works whether cwd is repo root or api/
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, "tools/timetable"))) return cwd;
  if (fs.existsSync(path.join(cwd, "../tools/timetable"))) return path.resolve(cwd, "..");
  return cwd;
}

export interface ProsperoStore {
  now: () => Date;
  featureClubEmail: boolean;
  users: UserRow[];
  userRoles: UserRoleRow[];
  roleRequests: RoleRequestRow[];
  auditLog: AuditRow[];
  pendingActions: PendingActionRow[];
  emailOutbox: EmailOutboxRow[];
  emailSuppressions: Map<string, EmailSuppressionRow>;
  media: Map<string, SavedMedia>;
  importBatches: ImportBatchRow[];
  clubs: ClubRow[];
  clubEvents: ClubEventRow[];
  clubFollows: Set<string>; // `${userId}:${clubId}`
  notificationPrefs: Map<number, { clubEmail: NotificationPref; unsubscribeToken: string }>;
  campusLocations: CampusLocationRow[];
  lfItems: LfItemRow[];
  lfReports: LfReportRow[];
  subjectsSnapshot: Record<string, Record<string, unknown>>;
  videos: CuratedVideo[];
  lecProgress: Map<number, Set<string>>; // userId -> Set<topicKey>
  rooms: RoomsRepo;
  faculty: FacultyRepo;
  facultyRecords: FacultyRecord[];
  roomOverrides: RoomOverride[];
  calendarRows: CalendarRow[];

  nextId: (seq: string) => number;
  getUserById: (id: number) => UserRow | undefined;
  getUserByEmail: (email: string) => UserRow | undefined;
  getUserByAuthId: (authId: string) => UserRow | undefined;
  getActiveRoles: (userId: number) => UserRoleRow[];
  upsertUserFromAuth: (input: { authProviderId: string; email: string; displayName: string }) => UserRow;
  getOrCreateNotifPrefs: (userId: number) => { clubEmail: NotificationPref; unsubscribeToken: string };
  audit: (entry: {
    actorUserId: number | null;
    actorIp?: string | null;
    actorUa?: string | null;
    requestId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    before?: unknown;
    after?: unknown;
    reason?: string | null;
  }) => AuditRow;
  queueEmail: (entry: {
    toEmail: string;
    template: string;
    vars: Record<string, unknown>;
    category: "otp" | "club_digest" | "club_instant" | "system";
    dedupeKey?: string | null;
  }) => EmailOutboxRow;
}

export function createSeededStore(opts?: { now?: () => Date }): ProsperoStore {
  const now = opts?.now ?? (() => new Date());
  const seqs = new Map<string, number>();
  const nextId = (name: string) => {
    const n = (seqs.get(name) ?? 0) + 1;
    seqs.set(name, n);
    return n;
  };

  const root = repoRoot();

  // ---- Load Real Timetable & Faculty Data (M3 / M4) ----
  let roomsList: RoomWithType[] = Array.from({ length: 14 }, (_, i) => {
    const num = String(i + 1).padStart(2, "0");
    return {
      classroomId: `CR-${num}`,
      displayName: `Classroom ${num}`,
      building: "Academic Block",
      floor: i < 7 ? "Ground Floor" : "First Floor",
      capacity: 60,
      venueType: "CLASSROOM",
    };
  });
  let entries: Entry[] = [];
  const calendarRows: CalendarRow[] = [
    { date: "2026-12-25", kind: "holiday", label: "Christmas", followsDay: null },
    { date: "2026-12-19", kind: "teaching", label: "Saturday follows Wednesday", followsDay: "Wednesday" },
  ];
  const roomOverrides: RoomOverride[] = [];
  const facultyRecords: FacultyRecord[] = [];

  try {
    const masterCsvPath = path.join(root, "tools/timetable/data/processed/master_timetable.csv");
    const aliasesCsvPath = path.join(root, "tools/timetable/data/venue_aliases.csv");
    if (fs.existsSync(masterCsvPath) && fs.existsSync(aliasesCsvPath)) {
      const masterRows = parseCsv(fs.readFileSync(masterCsvPath, "utf8")) as unknown as ImportRaw[];
      const aliasRows = parseCsv(fs.readFileSync(aliasesCsvPath, "utf8")) as unknown as AliasRow[];
      const aliasIndex = buildAliasIndex(aliasRows);
      const prepared = prepareTimetableImport(masterRows, aliasIndex, "1");
      entries = prepared.rows;
    }
  } catch {
    // Keep default 14 rooms if CSV not accessible
  }

  // ---- Seed Users & Roles (M0) ----
  const createdNow = now().toISOString();
  const users: UserRow[] = [
    {
      id: nextId("users"),
      publicId: ulid(),
      authProviderId: "dev_admin_1",
      email: "anant.admin@bitmesra.ac.in",
      emailVerifiedAt: createdNow,
      displayName: "Anant Acharya",
      rollNo: "BTECH/15001/24",
      programmeCode: "BTECH-CSE",
      batchYear: 2024,
      status: "active",
      lastSeenAt: createdNow,
      createdAt: createdNow,
    },
    {
      id: nextId("users"),
      publicId: ulid(),
      authProviderId: "dev_admin_2",
      email: "krishna.admin@bitmesra.ac.in",
      emailVerifiedAt: createdNow,
      displayName: "Krishna Maheshwari",
      rollNo: "BTECH/15002/24",
      programmeCode: "BTECH-CSE",
      batchYear: 2024,
      status: "active",
      lastSeenAt: createdNow,
      createdAt: createdNow,
    },
    {
      id: nextId("users"),
      publicId: ulid(),
      authProviderId: "dev_organizer_1",
      email: "organizer@bitmesra.ac.in",
      emailVerifiedAt: createdNow,
      displayName: "Campus Organizer",
      rollNo: "BTECH/15003/23",
      programmeCode: "BTECH-CSE",
      batchYear: 2023,
      status: "active",
      lastSeenAt: createdNow,
      createdAt: createdNow,
    },
    {
      id: nextId("users"),
      publicId: ulid(),
      authProviderId: "dev_coord_1",
      email: "coordinator@bitmesra.ac.in",
      emailVerifiedAt: createdNow,
      displayName: "Aarav Sharma",
      rollNo: "BTECH/15042/24",
      programmeCode: "BTECH-AI",
      batchYear: 2024,
      status: "active",
      lastSeenAt: createdNow,
      createdAt: createdNow,
    },
    {
      id: nextId("users"),
      publicId: ulid(),
      authProviderId: "dev_faculty_1",
      email: "jkc.faculty@bitmesra.ac.in",
      emailVerifiedAt: createdNow,
      displayName: "Dr. J. K. Choudhary",
      rollNo: null,
      programmeCode: null,
      batchYear: null,
      status: "active",
      lastSeenAt: createdNow,
      createdAt: createdNow,
    },
    {
      id: nextId("users"),
      publicId: ulid(),
      authProviderId: "dev_student_1",
      email: "student@bitmesra.ac.in",
      emailVerifiedAt: createdNow,
      displayName: "Riya Verma",
      rollNo: "BTECH/15110/24",
      programmeCode: "BTECH-CSE",
      batchYear: 2024,
      status: "active",
      lastSeenAt: createdNow,
      createdAt: createdNow,
    },
  ];

  // ---- Seed 10 Official BIT Jaipur Clubs (M1) ----
  const clubsSeed: Array<Omit<ClubRow, "id" | "publicId" | "isActive" | "deletedAt" | "createdAt">> = [
    {
      slug: "izar",
      name: "IZAR",
      tagline: "Observe. Explore. Wonder.",
      shortDesc: "BIT Jaipur's official Astronomy & Space Science society — rooftop stargazing, astrophotography, and rocketry talks.",
      aboutMd: "IZAR brings together stargazers, physics enthusiasts, and astrophotographers at BIT Jaipur.\n\n- Monthly telescope observation nights at the campus rooftop\n- Deep-sky astrophotography & image stacking workshops\n- Space science colloquiums & ISRO mission watch parties",
      category: "technical",
      contactEmail: "izar@bitmesra.ac.in",
      instagram: "@izar_bitjaipur",
      logoUrl: null,
      highlights: ["Rooftop Stargazing Nights", "Astrophotography Lab", "Space Talks"],
      themeVariant: "cosmic-plum",
    },
    {
      slug: "tedx",
      name: "TEDx BIT Jaipur",
      tagline: "Ideas Worth Spreading.",
      shortDesc: "Independently organised TEDx conference bringing inspiring speakers, storytellers, and thinkers to Jaipur.",
      aboutMd: "TEDx BIT Jaipur curates high-impact live talks, salons, and interactive idea forums.\n\n- Annual flagship TEDx conference\n- Speaker curation, editorial & production crews\n- Student-led TEDx Salon evenings",
      category: "social",
      contactEmail: "tedx@bitmesra.ac.in",
      instagram: "@tedxbitjaipur",
      logoUrl: null,
      highlights: ["Annual Flagship Event", "TEDx Salons", "Speaker Curation"],
      themeVariant: "dark-indigo",
    },
    {
      slug: "msa",
      name: "MSA",
      tagline: "Learn. Build. Empower.",
      shortDesc: "Microsoft Student Ambassadors community hosting Azure cloud labs, AI copilots, and full-stack developer sprints.",
      aboutMd: "The Microsoft Student Ambassadors (MSA) chapter at BIT Jaipur helps students build real-world cloud and AI skills.\n\n- Hands-on Azure & GitHub Copilot bootcamps\n- Open-source contribution sprints\n- Peer-mentored project showcases",
      category: "technical",
      contactEmail: "msa@bitmesra.ac.in",
      instagram: "@msa_bitjaipur",
      logoUrl: null,
      highlights: ["Azure Cloud Labs", "AI & Copilot Sprints", "GitHub Workshops"],
      themeVariant: "dark-indigo",
    },
    {
      slug: "lensoc",
      name: "Lensoc",
      tagline: "Frame Every Story.",
      shortDesc: "The Photography, Cinematography & Visual Media society documenting campus life, fests, and photo walks.",
      aboutMd: "Lensoc captures the heartbeat of BIT Jaipur through stills, short films, and visual storytelling.\n\n- Jaipur heritage photo walks\n- Lightroom, color grading & cinematography workshops\n- Official coverage of every campus fest & event",
      category: "cultural",
      contactEmail: "lensoc@bitmesra.ac.in",
      instagram: "@lensoc_bitjaipur",
      logoUrl: null,
      highlights: ["Jaipur Photo Walks", "Short Film Sprints", "Fest Aftermovies"],
      themeVariant: "warm-amber",
    },
    {
      slug: "music-club",
      name: "Music Club",
      tagline: "Feel the Vibe.",
      shortDesc: "Acoustic evenings, band jams, vocal ensembles, and live stage sets across indie, classical, and rock.",
      aboutMd: "BIT Jaipur's Music Club unites vocalists, instrumentalists, and producers.\n\n- Unplugged acoustic evenings on the central lawn\n- Band rehearsals & Battle of Bands prep\n- Beatmaking & audio production sessions",
      category: "cultural",
      contactEmail: "music@bitmesra.ac.in",
      instagram: "@musicclub_bitjaipur",
      logoUrl: null,
      highlights: ["Unplugged Acoustic Evenings", "Band Jam Sessions", "Fest Headliners"],
      themeVariant: "warm-amber",
    },
    {
      slug: "cultural-committee",
      name: "Cultural Committee",
      tagline: "Celebrate. Perform. Unite.",
      shortDesc: "The flagship student body orchestrating cultural fests, dance & drama showcases, and campus celebrations.",
      aboutMd: "The Cultural Committee leads campus-wide festivals, fresher welcomes, and inter-college cultural competitions.\n\n- Annual cultural fest production & stage management\n- Dance, theatre, and fashion showcases\n- Festive evenings & open-air concerts",
      category: "cultural",
      contactEmail: "cultural@bitmesra.ac.in",
      instagram: "@cultural_bitjaipur",
      logoUrl: null,
      highlights: ["Annual Cultural Fest", "Stage & Drama Nights", "Inter-College Showcases"],
      themeVariant: "rose-petal",
    },
    {
      slug: "technical-committee",
      name: "Technical Committee",
      tagline: "Engineer What's Next.",
      shortDesc: "Campus technical council running hackathons, robotics challenges, coding contests, and the annual tech fest.",
      aboutMd: "The Technical Committee drives engineering culture at BIT Jaipur across software, hardware, and robotics.\n\n- 24-hour Campus Hackathons & Hardware Builds\n- Competitive Programming & DSA Clinics\n- Annual Tech Fest flagship competitions",
      category: "technical",
      contactEmail: "techcomm@bitmesra.ac.in",
      instagram: "@techcomm_bitjaipur",
      logoUrl: null,
      highlights: ["24h Campus Hackathon", "Robotics Arena", "Tech Fest Flagship"],
      themeVariant: "dark-indigo",
    },
    {
      slug: "iic",
      name: "Institution's Innovation Council",
      tagline: "Ideate. Prototype. Launch.",
      shortDesc: "MoE-backed innovation & entrepreneurship cell supporting student startups, design thinking, and patent clinics.",
      aboutMd: "Institution's Innovation Council (IIC) BIT Jaipur nurtures student founders and problem solvers from idea to prototype.\n\n- Smart India Hackathon (SIH) internal rounds & mentoring\n- Startup pitch days & founder fireside chats\n- IPR, prototyping, and design-thinking labs",
      category: "technical",
      contactEmail: "iic@bitmesra.ac.in",
      instagram: "@iic_bitjaipur",
      logoUrl: null,
      highlights: ["SIH Mentoring", "Startup Pitch Days", "IPR & Prototype Grants"],
      themeVariant: "sage-cream",
    },
    {
      slug: "gdg",
      name: "Google Developer Groups",
      tagline: "Build Together on Campus.",
      shortDesc: "GDG on Campus BIT Jaipur — Web, Android, Flutter, Firebase, and GenAI Study Jams with hands-on demos.",
      aboutMd: "Google Developer Groups (GDG) on Campus BIT Jaipur connects student developers with Google technologies and peer builders.\n\n- GenAI & Gemini API Study Jams\n- Full-Stack Web, Android & Flutter workshops\n- Solution Challenge team formation & code reviews",
      category: "technical",
      contactEmail: "gdg@bitmesra.ac.in",
      instagram: "@gdg_bitjaipur",
      logoUrl: null,
      highlights: ["GenAI Study Jams", "Web & Flutter Sprints", "Solution Challenge"],
      themeVariant: "cosmic-plum",
    },
    {
      slug: "language-club",
      name: "Language Club",
      tagline: "Read. Debate. Express.",
      shortDesc: "Literary, debating, poetry open-mics, creative writing, MUN prep, and multilingual cultural circles.",
      aboutMd: "The Language Club is BIT Jaipur's home for eloquence, literature, and critical dialogue.\n\n- Parliamentary Debates & Model UN training\n- Spoken word, Hindi/English poetry open mics\n- Campus literary magazine & book swap circles",
      category: "social",
      contactEmail: "language@bitmesra.ac.in",
      instagram: "@languageclub_bitjaipur",
      logoUrl: null,
      highlights: ["Parliamentary Debates", "Poetry Open Mic", "Campus Literary Zine"],
      themeVariant: "sage-cream",
    },
  ];

  const clubs: ClubRow[] = clubsSeed.map((c) => ({
    ...c,
    id: nextId("clubs"),
    publicId: ulid(),
    isActive: true,
    deletedAt: null,
    createdAt: createdNow,
  }));

  const clubBySlug = (slug: string) => clubs.find((c) => c.slug === slug)!;

  // ---- Seed Roles for QA Users ----
  const userRoles: UserRoleRow[] = [
    // Every user gets student role
    ...users.map((u) => ({
      id: nextId("userRoles"),
      userId: u.id,
      role: "student" as RoleName,
      clubId: null,
      clubSlug: null,
      facultyCode: null,
      grantedBy: null,
      grantedAt: createdNow,
      revokedBy: null,
      revokedAt: null,
      reason: "Auto-granted for verified @bitmesra.ac.in account",
    })),
    {
      id: nextId("userRoles"),
      userId: users[0].id,
      role: "admin",
      clubId: null,
      clubSlug: null,
      facultyCode: null,
      grantedBy: null,
      grantedAt: createdNow,
      revokedBy: null,
      revokedAt: null,
      reason: "Bootstrap lead admin",
    },
    {
      id: nextId("userRoles"),
      userId: users[1].id,
      role: "admin",
      clubId: null,
      clubSlug: null,
      facultyCode: null,
      grantedBy: users[0].id,
      grantedAt: createdNow,
      revokedBy: null,
      revokedAt: null,
      reason: "Bootstrap co-admin",
    },
    {
      id: nextId("userRoles"),
      userId: users[2].id,
      role: "organizer",
      clubId: null,
      clubSlug: null,
      facultyCode: null,
      grantedBy: users[0].id,
      grantedAt: createdNow,
      revokedBy: null,
      revokedAt: null,
      reason: "Campus organizer",
    },
    {
      id: nextId("userRoles"),
      userId: users[3].id,
      role: "coordinator",
      clubId: clubBySlug("gdg").id,
      clubSlug: "gdg",
      facultyCode: null,
      grantedBy: users[2].id,
      grantedAt: createdNow,
      revokedBy: null,
      revokedAt: null,
      reason: "Verified GDG lead",
    },
    {
      id: nextId("userRoles"),
      userId: users[3].id,
      role: "coordinator",
      clubId: clubBySlug("izar").id,
      clubSlug: "izar",
      facultyCode: null,
      grantedBy: users[2].id,
      grantedAt: createdNow,
      revokedBy: null,
      revokedAt: null,
      reason: "Verified IZAR coordinator",
    },
    {
      id: nextId("userRoles"),
      userId: users[4].id,
      role: "faculty",
      clubId: null,
      clubSlug: null,
      facultyCode: "JKC",
      grantedBy: users[0].id,
      grantedAt: createdNow,
      revokedBy: null,
      revokedAt: null,
      reason: "Verified faculty initials JKC",
    },
  ];

  // ---- Seed Faculty Records from real legend CSV ----
  try {
    const legendPath = path.join(root, "tools/timetable/data/faculty_legend.csv");
    if (fs.existsSync(legendPath)) {
      const parsed = parseFacultyLegend(fs.readFileSync(legendPath, "utf8"));
      const consentedCodes = new Set(["JKC", "ABT", "NIS", "RJA", "GMS", "GSM", "SKA", "SEG"]);
      parsed.entries.forEach((row) => {
        const code = row.facultyCode.toUpperCase();
        const isSeededConsented = consentedCodes.has(code);
        facultyRecords.push({
          person: {
            facultyCode: code,
            name: row.fullName || code,
            department: "BIT Jaipur",
            verified: isSeededConsented,
          },
          email: code === "JKC" ? users[4].email : `${code.toLowerCase()}@bitmesra.ac.in`,
          userId: code === "JKC" ? String(users[4].id) : isSeededConsented ? `fac_${code}` : null,
          consent: isSeededConsented
            ? {
                status: "granted",
                visibility: code === "JKC" || code === "ABT" ? "full_timetable" : "status_and_room",
                grantedAt: createdNow,
                revokedAt: null,
                consentTextVersion: "v1",
              }
            : null,
          away: [],
        });
      });
    }
  } catch {
    // fallback single faculty record
  }
  if (!facultyRecords.some((r) => r.person.facultyCode === "JKC")) {
    facultyRecords.push({
      person: { facultyCode: "JKC", name: "Dr. J. K. Choudhary", department: "Computer Science", verified: true },
      email: users[4].email,
      userId: String(users[4].id),
      consent: { status: "granted", visibility: "full_timetable", grantedAt: createdNow, revokedAt: null, consentTextVersion: "v1" },
      away: [],
    });
  }

  // ---- Seed Club Events across the 10 BIT Jaipur Clubs ----
  const clubEvents: ClubEventRow[] = [
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("gdg").id,
      title: "Build with AI — Gemini API & Web Sprint",
      bodyMd: "Hands-on evening session building a full-stack AI app with Gemini APIs and React.\n\n- Bring your laptop with Node 22 installed\n- Open to all branches & semesters\n- Swag & certificates for shipped demos",
      startsAt: isoOffsetDays(1, 16, 30),
      endsAt: isoOffsetDays(1, 18, 30),
      venue: "CR-04 · Academic Block",
      classroomId: "CR-04",
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: "https://gdg.community.dev/bit-jaipur",
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[3].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("izar").id,
      title: "Winter Sky Watch: Jupiter & Orion Nebula",
      bodyMd: "Rooftop telescope observation led by IZAR coordinators.\n\n- 8-inch Dobsonian & refractor setup\n- Smartphone astrophotography tips\n- Warm jackets recommended!",
      startsAt: isoOffsetDays(3, 19, 0),
      endsAt: isoOffsetDays(3, 21, 30),
      venue: "Academic Block Rooftop",
      classroomId: null,
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: null,
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[3].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("music-club").id,
      title: "Unplugged Acoustic Evening",
      bodyMd: "Live student acoustic performances, indie covers, and open-jam finale under the fairy lights.",
      startsAt: isoOffsetDays(5, 17, 30),
      endsAt: isoOffsetDays(5, 19, 30),
      venue: "Central Lawn Amphitheatre",
      classroomId: null,
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: null,
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("tedx").id,
      title: "TEDx BIT Jaipur Salon: Designing Meaningful Tech",
      bodyMd: "Interactive screening + live student panel exploring human-centered design, climate tech, and indie creative work.",
      startsAt: isoOffsetDays(7, 16, 0),
      endsAt: isoOffsetDays(7, 18, 0),
      venue: "RIC Auditorium",
      classroomId: null,
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: "https://tedxbitjaipur.example.com/salon",
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("msa").id,
      title: "Azure Cloud & GitHub Actions Workshop",
      bodyMd: "Deploy your first containerized backend with CI/CD pipelines and claim free student Azure credits.",
      startsAt: isoOffsetDays(9, 15, 30),
      endsAt: isoOffsetDays(9, 17, 30),
      venue: "CR-08 · Academic Block",
      classroomId: "CR-08",
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: "https://mvp.microsoft.com/studentambassadors",
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("lensoc").id,
      title: "Golden Hour Campus Photo Walk",
      bodyMd: "Bring any camera or smartphone! Learn framing, leading lines, and golden-hour portraiture around BIT Jaipur.",
      startsAt: isoOffsetDays(11, 16, 45),
      endsAt: isoOffsetDays(11, 18, 15),
      venue: "Main Lawn Fountain",
      classroomId: null,
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: null,
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("technical-committee").id,
      title: "BitSprint 24h Winter Hackathon Kickoff",
      bodyMd: "Problem statement reveal, team formation mixer, and mentor office hours for BitSprint.",
      startsAt: isoOffsetDays(13, 14, 0),
      endsAt: isoOffsetDays(13, 17, 0),
      venue: "CR-01 · Academic Block",
      classroomId: "CR-01",
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: "https://devfolio.co/bitsprint-jaipur",
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("iic").id,
      title: "Idea to Prototype: SIH Pitch Clinic",
      bodyMd: "Get direct feedback on your problem statements, pitch deck structure, and prototype feasibility from IIC mentors.",
      startsAt: isoOffsetDays(15, 15, 0),
      endsAt: isoOffsetDays(15, 17, 0),
      venue: "CR-06 · Seminar Room",
      classroomId: "CR-06",
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: null,
      audience: "first_year",
      status: "published",
      takedownReason: null,
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("language-club").id,
      title: "3v3 Parliamentary Debate & Poetry Open Mic",
      bodyMd: "Sharp arguments followed by an evening of Hindi & English spoken word poetry. First-year debaters especially welcome!",
      startsAt: isoOffsetDays(17, 16, 30),
      endsAt: isoOffsetDays(17, 18, 30),
      venue: "Library Seminar Room",
      classroomId: null,
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: null,
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: createdNow,
    },
    {
      id: nextId("clubEvents"),
      publicId: ulid(),
      clubId: clubBySlug("cultural-committee").id,
      title: "Cultural Showcase & Fest Auditions",
      bodyMd: "Open auditions for solo dance, group choreography, theatre skits, and emceeing for the upcoming campus fest.",
      startsAt: isoOffsetDays(19, 15, 0),
      endsAt: isoOffsetDays(19, 18, 0),
      venue: "Student Activity Center",
      classroomId: null,
      posterMediaId: null,
      posterUrl: null,
      registrationUrl: null,
      audience: "all",
      status: "published",
      takedownReason: null,
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: createdNow,
    },
  ];

  // Seed some follows so follower counts look authentic
  const clubFollows = new Set<string>([
    `${users[5].id}:${clubBySlug("gdg").id}`,
    `${users[5].id}:${clubBySlug("izar").id}`,
    `${users[3].id}:${clubBySlug("gdg").id}`,
    `${users[3].id}:${clubBySlug("izar").id}`,
    `${users[3].id}:${clubBySlug("technical-committee").id}`,
    `${users[0].id}:${clubBySlug("tedx").id}`,
    `${users[0].id}:${clubBySlug("lensoc").id}`,
    `${users[1].id}:${clubBySlug("msa").id}`,
    `${users[2].id}:${clubBySlug("cultural-committee").id}`,
    `${users[2].id}:${clubBySlug("music-club").id}`,
  ]);

  // ---- Seed Campus Locations & Lost & Found (M2) ----
  const campusLocations: CampusLocationRow[] = [
    { id: nextId("locations"), name: "Academic Block — Classrooms (CR-01 to CR-14)", kind: "academic", sort: 1 },
    { id: nextId("locations"), name: "Central Library & Reading Hall", kind: "academic", sort: 2 },
    { id: nextId("locations"), name: "CSE Computer Labs", kind: "academic", sort: 3 },
    { id: nextId("locations"), name: "Electronics & DSD Lab", kind: "academic", sort: 4 },
    { id: nextId("locations"), name: "Physics / Chemistry / Electrical Labs", kind: "academic", sort: 5 },
    { id: nextId("locations"), name: "Campus Canteen & Central Lawn", kind: "food", sort: 6 },
    { id: nextId("locations"), name: "RIC Auditorium & Seminar Hall", kind: "academic", sort: 7 },
    { id: nextId("locations"), name: "Student Activity Center", kind: "sports", sort: 8 },
    { id: nextId("locations"), name: "Sports Ground & Basketball Court", kind: "sports", sort: 9 },
    { id: nextId("locations"), name: "Main Gate & Parking Area", kind: "transport", sort: 10 },
    { id: nextId("locations"), name: "Hostel Common Area", kind: "hostel", sort: 11 },
  ];

  const lfItems: LfItemRow[] = [
    {
      id: nextId("lfItems"),
      publicId: ulid(),
      kind: "lost",
      title: "Casio fx-991EX Scientific Calculator",
      description: "Black & white ClassWiz calculator left on the third bench right after the Mathematics I tutorial.",
      category: "electronics",
      locationId: campusLocations[0].id,
      locationText: "CR-04 · Academic Block",
      occurredAt: isoOffsetDays(-1, 11, 30),
      photoMediaId: null,
      photoUrl: null,
      contactPref: "email",
      status: "open",
      autoHidden: false,
      removeReason: null,
      renewCount: 0,
      resolvedAt: null,
      expiresAt: new Date(Date.now() + 29 * 86_400_000).toISOString(),
      createdBy: users[5].id,
      deletedAt: null,
      createdAt: new Date(Date.now() - 4 * 3_600_000).toISOString(),
    },
    {
      id: nextId("lfItems"),
      publicId: ulid(),
      kind: "found",
      title: "BIT Jaipur Student ID Card (Blue Lanyard)",
      description: "Found near the quiet reading tables on the left side of the library. Currently kept safely with the library desk.",
      category: "id_card",
      locationId: campusLocations[1].id,
      locationText: "Central Library & Reading Hall",
      occurredAt: isoOffsetDays(0, 10, 15),
      photoMediaId: null,
      photoUrl: null,
      contactPref: "email",
      status: "open",
      autoHidden: false,
      removeReason: null,
      renewCount: 0,
      resolvedAt: null,
      expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      createdBy: users[3].id,
      deletedAt: null,
      createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    },
    {
      id: nextId("lfItems"),
      publicId: ulid(),
      kind: "lost",
      title: "65W Lenovo USB-C Laptop Charger",
      description: "Black Type-C adapter with a small white cable tie near workstation #14 after afternoon C lab.",
      category: "electronics",
      locationId: campusLocations[2].id,
      locationText: "CSE Computer Lab 1",
      occurredAt: isoOffsetDays(-2, 16, 0),
      photoMediaId: null,
      photoUrl: null,
      contactPref: "email",
      status: "open",
      autoHidden: false,
      removeReason: null,
      renewCount: 0,
      resolvedAt: null,
      expiresAt: new Date(Date.now() + 28 * 86_400_000).toISOString(),
      createdBy: users[5].id,
      deletedAt: null,
      createdAt: new Date(Date.now() - 26 * 3_600_000).toISOString(),
    },
    {
      id: nextId("lfItems"),
      publicId: ulid(),
      kind: "found",
      title: "Matte Olive Insulated Water Bottle",
      description: "1L Milton thermos bottle found on the benches near the campus canteen.",
      category: "bottle",
      locationId: campusLocations[5].id,
      locationText: "Campus Canteen & Central Lawn",
      occurredAt: isoOffsetDays(-1, 13, 20),
      photoMediaId: null,
      photoUrl: null,
      contactPref: "email",
      status: "open",
      autoHidden: false,
      removeReason: null,
      renewCount: 0,
      resolvedAt: null,
      expiresAt: new Date(Date.now() + 29 * 86_400_000).toISOString(),
      createdBy: users[2].id,
      deletedAt: null,
      createdAt: new Date(Date.now() - 18 * 3_600_000).toISOString(),
    },
  ];

  // ---- Seed Pending Role Requests for QA Admin Queue ----
  const roleRequests: RoleRequestRow[] = [
    {
      id: nextId("roleRequests"),
      publicId: ulid(),
      userId: users[5].id,
      userEmail: users[5].email,
      userDisplayName: users[5].displayName,
      role: "coordinator",
      clubId: clubBySlug("lensoc").id,
      clubSlug: "lensoc",
      clubName: "Lensoc",
      facultyCode: null,
      details: {
        position: "Photography Lead",
        rollNo: "BTECH/15110/24",
        evidence: "Listed on Lensoc 2026 core team roster submitted to Student Welfare office.",
      },
      status: "pending",
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      createdAt: new Date(Date.now() - 3 * 3_600_000).toISOString(),
    },
  ];

  // ---- Load Verified Subjects Snapshot (M7) & Curated Topic Videos (M8) ----
  let subjectsSnapshot: Record<string, Record<string, unknown>> = {};
  try {
    const snapPath = path.join(root, "Front-End New/src/data/subjectsSnapshot.json");
    if (fs.existsSync(snapPath)) {
      const parsed = JSON.parse(fs.readFileSync(snapPath, "utf8"));
      subjectsSnapshot = parsed.subjects || {};
    }
  } catch {
    subjectsSnapshot = {};
  }

  const videos: CuratedVideo[] = [
    {
      id: nextId("videos"), topicKey: "MA24101:1:0", subjectCode: "MA24101", moduleNumber: 1,
      topicTitle: "Sequences & Infinite Series Convergence", option: 1,
      title: "Infinite Series, Ratio & Root Convergence Tests", channel: "Dr. Gajendra Purohit",
      durationSec: 1260, youtubeId: "L4M6b-J3K8Y", lang: "hi", isAvailable: true, lastCheckedAt: createdNow,
    },
    {
      id: nextId("videos"), topicKey: "MA24101:1:0", subjectCode: "MA24101", moduleNumber: 1,
      topicTitle: "Sequences & Infinite Series Convergence", option: 2,
      title: "Convergence Tests for Series — Full Intuition", channel: "Professor Leonard",
      durationSec: 1580, youtubeId: "B8G8fK2wX9E", lang: "en", isAvailable: true, lastCheckedAt: createdNow,
    },
    {
      id: nextId("videos"), topicKey: "MA24101:2:0", subjectCode: "MA24101", moduleNumber: 2,
      topicTitle: "Matrices, Rank & Eigenvalues", option: 1,
      title: "Eigenvalues & Eigenvectors — Geometric Intuition", channel: "3Blue1Brown",
      durationSec: 1035, youtubeId: "PFDu9oVAE-g", lang: "en", isAvailable: true, lastCheckedAt: createdNow,
    },
    {
      id: nextId("videos"), topicKey: "CS24101:1:0", subjectCode: "CS24101", moduleNumber: 1,
      topicTitle: "C Fundamentals, Flowcharts & Loops", option: 1,
      title: "C Programming Basics, Memory & Control Flow", channel: "Neso Academy",
      durationSec: 1410, youtubeId: "rLf3jnHxSmU", lang: "en", isAvailable: true, lastCheckedAt: createdNow,
    },
    {
      id: nextId("videos"), topicKey: "CS24201:1:0", subjectCode: "CS24201", moduleNumber: 1,
      topicTitle: "Asymptotic Analysis & Arrays", option: 1,
      title: "Time & Space Complexity — Big-O Made Simple", channel: "Abdul Bari",
      durationSec: 1320, youtubeId: "0IAPZzGSbME", lang: "en", isAvailable: true, lastCheckedAt: createdNow,
    },
    {
      id: nextId("videos"), topicKey: "CS24201:2:0", subjectCode: "CS24201", moduleNumber: 2,
      topicTitle: "Stacks, Queues & Linked Lists", option: 1,
      title: "Infix to Postfix & Stack Applications", channel: "Jenny's Lectures",
      durationSec: 1180, youtubeId: "vq-nUF0G4fI", lang: "mixed", isAvailable: true, lastCheckedAt: createdNow,
    },
    {
      id: nextId("videos"), topicKey: "EC24203:1:0", subjectCode: "EC24203", moduleNumber: 1,
      topicTitle: "Boolean Algebra & K-Map Simplification", option: 1,
      title: "Karnaugh Maps (K-Map) 3 & 4 Variable Minimization", channel: "Neso Academy",
      durationSec: 1140, youtubeId: "FPrcIQTjTr0", lang: "en", isAvailable: true, lastCheckedAt: createdNow,
    },
    {
      id: nextId("videos"), topicKey: "AI24201:1:0", subjectCode: "AI24201", moduleNumber: 1,
      topicTitle: "Informed & Uninformed Search (A*, BFS, DFS)", option: 1,
      title: "A* Search Algorithm & Admissible Heuristics", channel: "Gate Smashers",
      durationSec: 1090, youtubeId: "tvAh0JZF2YE", lang: "hi", isAvailable: true, lastCheckedAt: createdNow,
    },
  ];

  const auditLog: AuditRow[] = [];
  const pendingActions: PendingActionRow[] = [];
  const emailOutbox: EmailOutboxRow[] = [];
  const emailSuppressions = new Map<string, EmailSuppressionRow>();
  const media = new Map<string, SavedMedia>();
  const importBatches: ImportBatchRow[] = [];
  const notificationPrefs = new Map<number, { clubEmail: NotificationPref; unsubscribeToken: string }>();
  const lfReports: LfReportRow[] = [];
  const lecProgress = new Map<number, Set<string>>();

  const rooms = memoryRoomsRepo({
    term: { id: "1", name: "Odd semester 2026", updatedAt: createdNow },
    rooms: roomsList,
    entries,
    calendar: calendarRows,
    overrides: roomOverrides,
  });
  const faculty = memoryFacultyRepo(facultyRecords);

  const store: ProsperoStore = {
    now,
    featureClubEmail: process.env.FEATURE_CLUB_EMAIL === "on",
    users,
    userRoles,
    roleRequests,
    auditLog,
    pendingActions,
    emailOutbox,
    emailSuppressions,
    media,
    importBatches,
    clubs,
    clubEvents,
    clubFollows,
    notificationPrefs,
    campusLocations,
    lfItems,
    lfReports,
    subjectsSnapshot,
    videos,
    lecProgress,
    rooms,
    faculty,
    facultyRecords,
    roomOverrides,
    calendarRows,
    nextId,
    getUserById: (id) => users.find((u) => u.id === id),
    getUserByEmail: (email) => users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()),
    getUserByAuthId: (authId) => users.find((u) => u.authProviderId === authId),
    getActiveRoles: (userId) => userRoles.filter((r) => r.userId === userId && r.revokedAt === null),
    upsertUserFromAuth({ authProviderId, email, displayName }) {
      const normalized = email.trim().toLowerCase();
      let user = users.find((u) => u.authProviderId === authProviderId || u.email.toLowerCase() === normalized);
      const ts = now().toISOString();
      if (!user) {
        user = {
          id: nextId("users"),
          publicId: ulid(),
          authProviderId,
          email: normalized,
          emailVerifiedAt: ts,
          displayName: displayName || normalized.split("@")[0],
          rollNo: null,
          programmeCode: null,
          batchYear: null,
          status: "active",
          lastSeenAt: ts,
          createdAt: ts,
        };
        users.push(user);
        userRoles.push({
          id: nextId("userRoles"),
          userId: user.id,
          role: "student",
          clubId: null,
          clubSlug: null,
          facultyCode: null,
          grantedBy: null,
          grantedAt: ts,
          revokedBy: null,
          revokedAt: null,
          reason: "Auto-granted on first verified sign-in",
        });
      } else {
        user.lastSeenAt = ts;
        if (!user.authProviderId) user.authProviderId = authProviderId;
      }
      return user;
    },
    getOrCreateNotifPrefs(userId) {
      let prefs = notificationPrefs.get(userId);
      if (!prefs) {
        prefs = {
          clubEmail: "digest_weekly",
          unsubscribeToken: crypto.randomBytes(16).toString("hex"),
        };
        notificationPrefs.set(userId, prefs);
      }
      return prefs;
    },
    audit(entry) {
      const actor = entry.actorUserId ? users.find((u) => u.id === entry.actorUserId) : null;
      const row: AuditRow = {
        id: nextId("auditLog"),
        at: now().toISOString(),
        actorUserId: entry.actorUserId,
        actorEmail: actor?.email ?? null,
        actorIp: entry.actorIp ?? null,
        actorUa: entry.actorUa ?? null,
        requestId: entry.requestId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        before: entry.before ?? null,
        after: entry.after ?? null,
        reason: entry.reason ?? null,
      };
      auditLog.unshift(row);
      return row;
    },
    queueEmail(entry) {
      const lower = entry.toEmail.trim().toLowerCase();
      if (entry.dedupeKey) {
        const existing = emailOutbox.find((e) => e.dedupeKey === entry.dedupeKey);
        if (existing) return existing;
      }
      const suppressed = emailSuppressions.has(lower);
      const row: EmailOutboxRow = {
        id: nextId("emailOutbox"),
        toEmail: lower,
        template: entry.template,
        vars: entry.vars,
        category: entry.category,
        dedupeKey: entry.dedupeKey ?? null,
        status: suppressed ? "suppressed" : "queued",
        attempts: 0,
        nextAttemptAt: now().toISOString(),
        providerMessageId: null,
        lastError: suppressed ? "Address in email_suppressions" : null,
        createdAt: now().toISOString(),
      };
      emailOutbox.unshift(row);
      return row;
    },
  };

  return store;
}
