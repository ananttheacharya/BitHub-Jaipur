import type {
  AdminClub,
  AdminEmailResponse,
  AdminFacultyMember,
  AdminUserDetail,
  AdminUserSummary,
  AuditLogEntry,
  CreateClubPayload,
  CreateRoomOverridePayload,
  GrantRolePayload,
  GrantRoleResponse,
  ImportBatch,
  ImportKind,
  LfReportItem,
  MeResponse,
  OverviewResponse,
  PendingAction,
  RoleRequest,
  RoomInventoryItem,
  RoomOverride,
  UnavailableVideo,
  UpdateClubPayload,
} from "./types/admin";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const API_BASE = (import.meta.env.VITE_V2_API_BASE_URL ?? "").replace(/\/+$/, "");

type TokenProvider = () => Promise<string | null>;

let tokenProvider: TokenProvider = async () => null;
let lastStepUpHeaderProvider: () => string | null = () => null;

export function configureApiAuth(
  getToken: TokenProvider,
  getStepUpAt?: () => string | null,
) {
  tokenProvider = getToken;
  if (getStepUpAt) {
    lastStepUpHeaderProvider = getStepUpAt;
  }
}

function buildUrl(path: string, query?: Record<string, string | undefined | null>): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const full = `${API_BASE}${normalizedPath}`;
  if (!query) return full;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") {
      params.set(k, v);
    }
  }
  const qs = params.toString();
  return qs ? `${full}?${qs}` : full;
}

async function apiRequest<T>(
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  path: string,
  options?: {
    query?: Record<string, string | undefined | null>;
    body?: unknown;
    stepUp?: boolean;
  },
): Promise<T> {
  const token = await tokenProvider();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (options?.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const stepUpAt = lastStepUpHeaderProvider();
  if (stepUpAt) {
    headers["X-Admin-Step-Up-At"] = stepUpAt;
  }

  const res = await fetch(buildUrl(path, options?.query), {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { message: text };
    }
  }

  if (!res.ok) {
    const errObj =
      parsed && typeof parsed === "object" && "error" in parsed
        ? (parsed as { error?: { code?: string; message?: string; details?: unknown } }).error
        : undefined;
    const code = errObj?.code ?? `HTTP_${res.status}`;
    const message =
      errObj?.message ??
      (parsed && typeof parsed === "object" && "message" in parsed
        ? String((parsed as { message: unknown }).message)
        : `Request failed with status ${res.status}`);
    throw new ApiError(res.status, code, message, errObj?.details);
  }

  return parsed as T;
}

/** Helper to unwrap either `{ items: T[] }` or a plain `T[]` response. */
function unwrapItems<T>(raw: unknown, key = "items"): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj[key])) return obj[key] as T[];
    for (const candidate of ["items", "data", "rows", "results"]) {
      if (Array.isArray(obj[candidate])) return obj[candidate] as T[];
    }
  }
  return [];
}

function normalizeRoleRequest(raw: Record<string, unknown>): RoleRequest {
  const details =
    (raw.details as Record<string, unknown>) ??
    (raw.detailsJson as Record<string, unknown>) ??
    (raw.details_json as Record<string, unknown>) ??
    {};
  return {
    id: (raw.id ?? "") as number | string,
    userId: (raw.userId ?? raw.user_id ?? "") as number | string,
    userEmail: (raw.userEmail ?? raw.user_email ?? raw.email) as string | undefined,
    userName: (raw.userDisplayName ?? raw.userName ?? raw.user_name ?? raw.displayName ?? null) as string | null,
    userRollNo: (raw.userRollNo ?? raw.user_roll_no ?? raw.rollNo ?? null) as string | null,
    role: (raw.role === "faculty" ? "faculty" : "coordinator") as "coordinator" | "faculty",
    clubId: (raw.clubId ?? raw.club_id ?? null) as number | null,
    clubSlug: (raw.clubSlug ?? raw.club_slug ?? null) as string | null,
    clubName: (raw.clubName ?? raw.club_name ?? null) as string | null,
    facultyCode: (raw.facultyCode ?? raw.faculty_code ?? null) as string | null,
    details,
    status: (raw.status ?? "pending") as RoleRequest["status"],
    reviewedBy: (raw.reviewedBy ?? raw.reviewed_by ?? null) as number | string | null,
    reviewedByEmail: (raw.reviewedByEmail ?? raw.reviewed_by_email ?? null) as string | null,
    reviewedAt: (raw.reviewedAt ?? raw.reviewed_at ?? null) as string | null,
    reviewNote: (raw.reviewNote ?? raw.review_note ?? null) as string | null,
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString()),
  };
}

function normalizeImportBatch(raw: Record<string, unknown>): ImportBatch {
  return {
    id: (raw.id ?? "") as number | string,
    kind: (raw.kind ?? "timetable") as ImportKind,
    fileName: String(raw.fileName ?? raw.file_name ?? "upload.csv"),
    sha256: String(raw.sha256 ?? ""),
    rowsTotal: Number(raw.rowsTotal ?? raw.rows_total ?? 0),
    rowsOk: Number(raw.rowsOk ?? raw.rows_ok ?? 0),
    rowsErr: Number(raw.rowsErr ?? raw.rows_err ?? 0),
    diff: (raw.diff ?? raw.diffJson ?? raw.diff_json ?? null) as ImportBatch["diff"],
    status: (raw.status ?? "dry_run") as ImportBatch["status"],
    createdBy: (raw.createdBy ?? raw.created_by ?? null) as number | string | null,
    createdByEmail: (raw.createdByEmail ?? raw.created_by_email ?? null) as string | null,
    appliedBy: (raw.appliedBy ?? raw.applied_by ?? null) as number | string | null,
    appliedByEmail: (raw.appliedByEmail ?? raw.applied_by_email ?? null) as string | null,
    appliedAt: (raw.appliedAt ?? raw.applied_at ?? null) as string | null,
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString()),
  };
}

function normalizeAuditLog(raw: Record<string, unknown>): AuditLogEntry {
  return {
    id: (raw.id ?? "") as number | string,
    at: String(raw.at ?? raw.createdAt ?? raw.created_at ?? new Date().toISOString()),
    actorUserId: (raw.actorUserId ?? raw.actor_user_id ?? null) as number | string | null,
    actorEmail: (raw.actorEmail ?? raw.actor_email ?? null) as string | null,
    actorIp: (raw.actorIp ?? raw.actor_ip ?? null) as string | null,
    actorUa: (raw.actorUa ?? raw.actor_ua ?? null) as string | null,
    requestId: (raw.requestId ?? raw.request_id ?? null) as string | null,
    action: String(raw.action ?? ""),
    entityType: String(raw.entityType ?? raw.entity_type ?? ""),
    entityId: String(raw.entityId ?? raw.entity_id ?? ""),
    beforeJson: raw.beforeJson ?? raw.before_json ?? raw.before ?? null,
    afterJson: raw.afterJson ?? raw.after_json ?? raw.after ?? null,
    reason: (raw.reason ?? null) as string | null,
  };
}

function normalizePendingAction(raw: Record<string, unknown>): PendingAction {
  return {
    id: (raw.id ?? "") as number | string,
    kind: String(raw.kind ?? ""),
    payloadJson: ((raw.payloadJson ?? raw.payload_json ?? raw.payload ?? {}) as Record<
      string,
      unknown
    >),
    requestedBy: (raw.requestedBy ?? raw.requested_by ?? "") as number | string,
    requestedByEmail: (raw.requestedByEmail ?? raw.requested_by_email ?? null) as string | null,
    requestedAt: String(raw.requestedAt ?? raw.requested_at ?? raw.createdAt ?? new Date().toISOString()),
    approvedBy: (raw.approvedBy ?? raw.approved_by ?? null) as number | string | null,
    approvedByEmail: (raw.approvedByEmail ?? raw.approved_by_email ?? null) as string | null,
    approvedAt: (raw.approvedAt ?? raw.approved_at ?? null) as string | null,
    status: (raw.status ?? "pending") as PendingAction["status"],
    expiresAt: (raw.expiresAt ?? raw.expires_at ?? null) as string | null,
    reason: (raw.reason ?? null) as string | null,
  };
}

export const adminApi = {
  // ── Identity ──
  async getMe(): Promise<MeResponse> {
    const raw = await apiRequest<Record<string, unknown>>("GET", "/v2/me");
    const userObj = (raw.user && typeof raw.user === "object"
      ? (raw.user as Record<string, unknown>)
      : raw) as Record<string, unknown>;
    const roles = (Array.isArray(raw.roles)
      ? raw.roles
      : Array.isArray(userObj.roles)
        ? userObj.roles
        : []) as MeResponse["roles"];
    return {
      id: (userObj.id ?? raw.id ?? "") as number | string,
      publicId: (userObj.publicId ?? userObj.public_id ?? raw.publicId) as string | undefined,
      email: String(userObj.email ?? raw.email ?? ""),
      displayName: (userObj.displayName ?? userObj.display_name ?? raw.displayName ?? null) as
        | string
        | null,
      rollNo: (userObj.rollNo ?? userObj.roll_no ?? null) as string | null,
      status: (userObj.status ?? "active") as "active" | "suspended",
      mfaVerified: Boolean(
        raw.mfaVerified ?? raw.mfa_verified ?? userObj.mfaVerified ?? raw.mfa ?? true,
      ),
      mfaEnabled: Boolean(
        raw.mfaEnabled ?? raw.mfa_enabled ?? userObj.mfaEnabled ?? raw.mfaVerified ?? true,
      ),
      roles,
    };
  },

  // ── Overview ──
  async getOverview(): Promise<OverviewResponse> {
    const raw = await apiRequest<Record<string, unknown>>("GET", "/v2/admin/overview");
    const queues = (raw.queues ?? {}) as Record<string, unknown>;
    const email = (raw.email ?? raw.outbox ?? {}) as Record<string, unknown>;
    const counts = (raw.counts ?? raw.entities ?? {}) as Record<string, unknown>;
    const lastImportRaw = (raw.lastImport ?? raw.last_import ?? null) as Record<
      string,
      unknown
    > | null;
    return {
      queues: {
        roleRequests: Number(queues.roleRequests ?? queues.role_requests ?? raw.pendingRoleRequests ?? 0),
        lfReports: Number(queues.lfReports ?? queues.lf_reports ?? raw.openLfReports ?? 0),
        pendingActions: Number(queues.pendingActions ?? queues.pending_actions ?? raw.pendingActions ?? 0),
        unavailableVideos: Number(
          queues.unavailableVideos ?? queues.unavailable_videos ?? raw.unavailableVideos ?? 0,
        ),
      },
      email: {
        queued: Number(email.queued ?? 0),
        sending: Number(email.sending ?? 0),
        sent: Number(email.sent ?? email.sentLast24h ?? 0),
        failed: Number(email.failed ?? 0),
        suppressed: Number(email.suppressed ?? 0),
        outboxLagSec: Number(email.outboxLagSec ?? email.lagSec ?? email.outbox_lag_sec ?? 0),
        clubEmailEnabled: Boolean(
          raw.emailFlag ??
            email.clubEmailEnabled ??
            email.featureClubEmail ??
            raw.featureClubEmail ??
            false,
        ),
      },
      lastImport: lastImportRaw ? normalizeImportBatch(lastImportRaw) : null,
      counts: {
        users: Number(counts.users ?? 0),
        clubs: Number(counts.clubs ?? 0),
        events: Number(counts.events ?? 0),
        lfItems: Number(counts.lfItems ?? counts.lf_items ?? 0),
        classrooms: Number(counts.classrooms ?? counts.rooms ?? 0),
        faculty: Number(counts.faculty ?? counts.facultyConsented ?? 0),
        timetableEntries: Number(counts.timetableEntries ?? counts.timetable_entries ?? 0),
        unvalidatedSlots: Number(counts.unvalidatedSlots ?? counts.unvalidated_slots ?? 0),
      },
      backup: (raw.backup as OverviewResponse["backup"]) ?? undefined,
      errorRate: (raw.errorRate as OverviewResponse["errorRate"]) ?? undefined,
    };
  },

  // ── Verification Queue (Role Requests) ──
  async getRoleRequests(filters?: { role?: string; status?: string }): Promise<RoleRequest[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/role-requests", {
      query: {
        role: filters?.role && filters.role !== "all" ? filters.role : undefined,
        status: filters?.status && filters.status !== "all" ? filters.status : undefined,
      },
    });
    return unwrapItems<Record<string, unknown>>(raw).map(normalizeRoleRequest);
  },

  approveRoleRequest(id: number | string, payload: { note?: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/role-requests/${id}/approve`, {
      body: payload,
      stepUp: true,
    });
  },

  rejectRoleRequest(id: number | string, payload: { note: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/role-requests/${id}/reject`, {
      body: payload,
      stepUp: true,
    });
  },

  // ── Users & Roles ──
  async searchUsers(q?: string): Promise<AdminUserSummary[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/users", {
      query: { q: q?.trim() || undefined },
    });
    return unwrapItems<Record<string, unknown>>(raw, "users").map((u) => ({
      id: (u.id ?? "") as number | string,
      publicId: (u.publicId ?? u.public_id) as string | undefined,
      email: String(u.email ?? ""),
      displayName: (u.displayName ?? u.display_name ?? null) as string | null,
      rollNo: (u.rollNo ?? u.roll_no ?? null) as string | null,
      programmeCode: (u.programmeCode ?? u.programme_code ?? null) as string | null,
      batchYear: (u.batchYear ?? u.batch_year ?? null) as number | null,
      status: (u.status === "suspended" ? "suspended" : "active") as "active" | "suspended",
      lastSeenAt: (u.lastSeenAt ?? u.last_seen_at ?? null) as string | null,
      createdAt: (u.createdAt ?? u.created_at ?? null) as string | null,
      roles: Array.isArray(u.roles) ? (u.roles as AdminUserSummary["roles"]) : [],
    }));
  },

  async getUserDetail(id: number | string): Promise<AdminUserDetail> {
    const raw = await apiRequest<Record<string, unknown>>("GET", `/v2/admin/users/${id}`);
    const u = (raw.user && typeof raw.user === "object"
      ? (raw.user as Record<string, unknown>)
      : raw) as Record<string, unknown>;
    const roleRequestsRaw = (raw.roleRequests ?? raw.role_requests ?? u.roleRequests ?? []) as Record<
      string,
      unknown
    >[];
    const auditRaw = (raw.auditHistory ?? raw.audit ?? raw.auditLog ?? raw.audit_log ?? []) as Record<
      string,
      unknown
    >[];
    return {
      id: (u.id ?? id) as number | string,
      publicId: (u.publicId ?? u.public_id) as string | undefined,
      email: String(u.email ?? ""),
      displayName: (u.displayName ?? u.display_name ?? null) as string | null,
      rollNo: (u.rollNo ?? u.roll_no ?? null) as string | null,
      programmeCode: (u.programmeCode ?? u.programme_code ?? null) as string | null,
      batchYear: (u.batchYear ?? u.batch_year ?? null) as number | null,
      status: (u.status === "suspended" ? "suspended" : "active") as "active" | "suspended",
      lastSeenAt: (u.lastSeenAt ?? u.last_seen_at ?? null) as string | null,
      createdAt: (u.createdAt ?? u.created_at ?? null) as string | null,
      roles: (Array.isArray(raw.roles)
        ? raw.roles
        : Array.isArray(u.roles)
          ? u.roles
          : []) as AdminUserDetail["roles"],
      roleRequests: roleRequestsRaw.map(normalizeRoleRequest),
      auditHistory: auditRaw.map(normalizeAuditLog),
    };
  },

  grantUserRole(userId: number | string, payload: GrantRolePayload) {
    const body: Record<string, unknown> = {
      role: payload.role,
      reason: payload.reason,
    };
    if (payload.clubSlug) body.clubSlug = payload.clubSlug;
    if (payload.facultyCode) body.facultyCode = payload.facultyCode;
    return apiRequest<GrantRoleResponse>("POST", `/v2/admin/users/${userId}/roles`, {
      body,
      stepUp: true,
    });
  },

  revokeUserRole(userId: number | string, roleId: number | string, payload?: { reason?: string }) {
    return apiRequest<unknown>("DELETE", `/v2/admin/users/${userId}/roles/${roleId}`, {
      body: payload ?? {},
      stepUp: true,
    });
  },

  suspendUser(userId: number | string, payload: { reason: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/users/${userId}/suspend`, {
      body: payload,
      stepUp: true,
    });
  },

  unsuspendUser(userId: number | string) {
    return apiRequest<unknown>("POST", `/v2/admin/users/${userId}/unsuspend`, {
      stepUp: true,
    });
  },

  // ── Clubs ──
  async getClubs(): Promise<AdminClub[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/clubs");
    return unwrapItems<Record<string, unknown>>(raw, "clubs").map((c) => ({
      id: Number(c.id ?? 0),
      publicId: (c.publicId ?? c.public_id) as string | undefined,
      slug: String(c.slug ?? ""),
      name: String(c.name ?? ""),
      shortDesc: (c.shortDesc ?? c.short_desc ?? null) as string | null,
      aboutMd: (c.aboutMd ?? c.about_md ?? null) as string | null,
      category: (c.category ?? "other") as AdminClub["category"],
      contactEmail: (c.contactEmail ?? c.contact_email ?? null) as string | null,
      instagram: (c.instagram ?? null) as string | null,
      isActive: c.isActive !== undefined ? Boolean(c.isActive) : c.is_active !== undefined ? Boolean(c.is_active) : true,
      followerCount: Number(c.followerCount ?? c.follower_count ?? 0),
      eventCount: Number(c.eventsCount ?? c.eventCount ?? c.event_count ?? 0),
      coordinators: Array.isArray(c.coordinators)
        ? (c.coordinators as Record<string, unknown>[]).map((co) => ({
            roleId: (co.roleId ?? co.role_id ?? co.id ?? "") as number | string,
            userId: (co.userId ?? co.user_id ?? "") as number | string,
            email: String(co.email ?? ""),
            displayName: (co.displayName ?? co.display_name ?? null) as string | null,
            grantedAt: (co.grantedAt ?? co.granted_at ?? null) as string | null,
          }))
        : [],
      createdAt: (c.createdAt ?? c.created_at) as string | undefined,
    }));
  },

  async createClub(payload: CreateClubPayload): Promise<AdminClub> {
    const res = await apiRequest<{ club?: AdminClub } & Partial<AdminClub>>(
      "POST",
      "/v2/admin/clubs",
      { body: payload, stepUp: true },
    );
    return (res.club ?? res) as AdminClub;
  },

  async updateClub(slug: string, payload: UpdateClubPayload): Promise<AdminClub> {
    const res = await apiRequest<{ club?: AdminClub } & Partial<AdminClub>>(
      "PATCH",
      `/v2/admin/clubs/${encodeURIComponent(slug)}`,
      {
        body: payload,
        stepUp: true,
      },
    );
    return (res.club ?? res) as AdminClub;
  },

  // ── Moderation (Events + Lost & Found) ──
  takedownEvent(publicId: string, payload: { reason: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/events/${encodeURIComponent(publicId)}/takedown`, {
      body: payload,
      stepUp: true,
    });
  },

  async getLfReports(status?: string): Promise<LfReportItem[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/lf/reports", {
      query: { status: status && status !== "all" ? status : undefined },
    });
    return unwrapItems<Record<string, unknown>>(raw, "reports").map((r) => {
      const nestedItem =
        r.item && typeof r.item === "object" ? (r.item as Record<string, unknown>) : null;
      return {
        id: (r.id ?? "") as number | string,
        itemId: (r.itemId ?? r.item_id ?? "") as number | string,
        itemPublicId: String(
          nestedItem?.publicId ?? r.itemPublicId ?? r.item_public_id ?? "",
        ),
        itemTitle: String(
          nestedItem?.title ?? r.itemTitle ?? r.item_title ?? "Untitled item",
        ),
        itemKind: (nestedItem?.kind ?? r.itemKind ?? r.item_kind) as "lost" | "found" | undefined,
        itemStatus: (nestedItem?.status ?? r.itemStatus ?? r.item_status) as LfReportItem["itemStatus"],
        itemLocation: (r.itemLocation ?? r.item_location ?? null) as string | null,
        itemPosterEmail: (r.itemPosterEmail ?? r.item_poster_email ?? null) as string | null,
        openReportCount: Number(r.openReportCount ?? r.open_report_count ?? 1),
        autoHidden: Boolean(
          nestedItem?.autoHidden ??
            r.autoHidden ??
            r.auto_hidden ??
            Number(r.openReportCount ?? 0) >= 3,
        ),
        reporterId: (r.reporterId ?? r.reporter_id) as number | string | undefined,
        reporterEmail: (r.reporterEmail ?? r.reporter_email ?? null) as string | null,
        reason: String(r.reason ?? "other"),
        note: (r.note ?? null) as string | null,
        status: (r.status ?? "open") as LfReportItem["status"],
        handledBy: (r.handledBy ?? r.handled_by ?? null) as number | string | null,
        handledByEmail: (r.handledByEmail ?? r.handled_by_email ?? null) as string | null,
        createdAt: String(r.createdAt ?? r.created_at ?? new Date().toISOString()),
      };
    });
  },

  removeLfItem(publicId: string, payload: { reason: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/lf/items/${encodeURIComponent(publicId)}/remove`, {
      body: payload,
      stepUp: true,
    });
  },

  actionLfReport(id: number | string, payload?: { note?: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/lf/reports/${id}/action`, {
      body: payload ?? {},
      stepUp: true,
    });
  },

  dismissLfReport(id: number | string, payload?: { note?: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/lf/reports/${id}/dismiss`, {
      body: payload ?? {},
    });
  },

  // ── Faculty ──
  async getFaculty(): Promise<AdminFacultyMember[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/faculty");
    return unwrapItems<Record<string, unknown>>(raw, "faculty").map((f) => ({
      facultyCode: String(f.facultyCode ?? f.faculty_code ?? ""),
      fullName: (f.fullName ?? f.full_name ?? null) as string | null,
      email: (f.email ?? null) as string | null,
      department: (f.department ?? null) as string | null,
      isVerified: Boolean(f.isVerified ?? f.is_verified ?? false),
      userId: (f.userId ?? f.user_id ?? null) as number | string | null,
      consentStatus: (f.consentStatus ?? f.consent_status ?? "none") as AdminFacultyMember["consentStatus"],
      visibility: (f.visibility ?? null) as AdminFacultyMember["visibility"],
      consentGrantedAt: (f.consentGrantedAt ?? f.consent_granted_at ?? null) as string | null,
      notes: (f.notes ?? null) as string | null,
    }));
  },

  // ── Rooms & Imports & Overrides ──
  async getRoomsInventory(): Promise<RoomInventoryItem[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/rooms");
    return unwrapItems<Record<string, unknown>>(raw, "rooms").map((r) => ({
      classroomId: String(r.classroomId ?? r.classroom_id ?? ""),
      displayName: String(r.displayName ?? r.display_name ?? ""),
      building: (r.building ?? null) as string | null,
      floor: (r.floor ?? null) as string | null,
      capacity: r.capacity != null ? Number(r.capacity) : null,
      venueType: String(r.venueType ?? r.venue_type ?? "CLASSROOM"),
      isSchedulableClassroom:
        r.isSchedulableClassroom !== undefined ? Boolean(r.isSchedulableClassroom) : true,
      isVerifiedInventory: Boolean(r.isVerifiedInventory ?? r.is_verified_inventory ?? true),
      aliases: Array.isArray(r.aliases) ? (r.aliases as string[]) : undefined,
    }));
  },

  async getImports(): Promise<ImportBatch[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/imports");
    return unwrapItems<Record<string, unknown>>(raw, "batches").map(normalizeImportBatch);
  },

  async dryRunImport(kind: ImportKind, payload: { fileName: string; csvText: string }): Promise<ImportBatch> {
    const raw = await apiRequest<Record<string, unknown>>("POST", `/v2/admin/import/${kind}`, {
      body: payload,
      stepUp: true,
    });
    const batchObj =
      raw.batch && typeof raw.batch === "object"
        ? (raw.batch as Record<string, unknown>)
        : raw;
    return normalizeImportBatch(batchObj);
  },

  async applyImport(batchId: number | string): Promise<ImportBatch> {
    const raw = await apiRequest<Record<string, unknown>>(
      "POST",
      `/v2/admin/import/${batchId}/apply`,
      { stepUp: true },
    );
    const batchObj =
      raw.batch && typeof raw.batch === "object"
        ? (raw.batch as Record<string, unknown>)
        : raw;
    return normalizeImportBatch(batchObj);
  },

  async rollbackImport(batchId: number | string): Promise<ImportBatch> {
    const raw = await apiRequest<Record<string, unknown>>(
      "POST",
      `/v2/admin/import/${batchId}/rollback`,
      { stepUp: true },
    );
    const batchObj =
      raw.batch && typeof raw.batch === "object"
        ? (raw.batch as Record<string, unknown>)
        : raw;
    return normalizeImportBatch(batchObj);
  },

  async getRoomOverrides(): Promise<RoomOverride[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/room-overrides");
    return unwrapItems<Record<string, unknown>>(raw, "overrides").map((o) => ({
      id: (o.id ?? "") as number | string,
      classroomId: String(o.classroomId ?? o.classroom_id ?? ""),
      date: String(o.date ?? ""),
      startTime: String(o.start ?? o.startTime ?? o.start_time ?? ""),
      endTime: String(o.end ?? o.endTime ?? o.end_time ?? ""),
      kind: (o.kind === "freed" ? "freed" : "blocked") as "blocked" | "freed",
      reason: String(o.reason ?? ""),
      createdBy: (o.createdBy ?? o.created_by ?? null) as number | string | null,
      createdByEmail: (o.createdByEmail ?? o.created_by_email ?? null) as string | null,
      createdAt: (o.createdAt ?? o.created_at) as string | undefined,
    }));
  },

  createRoomOverride(payload: CreateRoomOverridePayload) {
    return apiRequest<RoomOverride>("POST", "/v2/admin/room-overrides", {
      body: payload,
      stepUp: true,
    });
  },

  deleteRoomOverride(id: number | string) {
    return apiRequest<unknown>("DELETE", `/v2/admin/room-overrides/${id}`, {
      stepUp: true,
    });
  },

  // ── Content & Unavailable Videos ──
  async getUnavailableVideos(): Promise<UnavailableVideo[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/videos/unavailable");
    return unwrapItems<Record<string, unknown>>(raw, "videos").map((v) => ({
      id: (v.id ?? "") as number | string,
      youtubeId: String(v.youtubeId ?? v.youtube_id ?? ""),
      title: (v.title ?? null) as string | null,
      subjectCode: (v.subjectCode ?? v.subject_code ?? null) as string | null,
      subjectName: (v.subjectName ?? v.subject_name ?? null) as string | null,
      moduleNumber: v.moduleNumber != null ? Number(v.moduleNumber) : null,
      topicTitle: (v.topicTitle ?? v.topic_title ?? null) as string | null,
      channel: (v.channel ?? null) as string | null,
      optionNumber:
        v.option != null
          ? Number(v.option)
          : v.optionNumber != null
            ? Number(v.optionNumber)
            : null,
      lastCheckedAt: (v.lastCheckedAt ?? v.last_checked_at ?? null) as string | null,
      httpStatus: v.httpStatus != null ? Number(v.httpStatus) : null,
      errorReason: (v.errorReason ?? v.error_reason ?? "oEmbed 404 / unavailable") as string | null,
    }));
  },

  // ── Email ──
  async getEmailStatus(): Promise<AdminEmailResponse> {
    const raw = await apiRequest<Record<string, unknown>>("GET", "/v2/admin/email");
    const outboxRaw = (raw.outbox ?? raw.items ?? []) as Record<string, unknown>[];
    const suppressionsRaw = (raw.suppressions ?? []) as Record<string, unknown>[];
    const pendingToggleRaw = (raw.pendingToggleAction ?? raw.pending_toggle_action ?? null) as Record<
      string,
      unknown
    > | null;
    return {
      featureClubEmail: Boolean(
        raw.featureClubEmail ?? raw.FEATURE_CLUB_EMAIL ?? raw.clubEmailEnabled ?? false,
      ),
      outboxLagSec: Number(raw.outboxLagSec ?? raw.outbox_lag_sec ?? 0),
      outbox: outboxRaw.map((o) => ({
        id: (o.id ?? "") as number | string,
        toEmail: String(o.toEmail ?? o.to_email ?? ""),
        template: String(o.template ?? ""),
        category: String(o.category ?? "system"),
        status: (o.status ?? "queued") as AdminEmailResponse["outbox"][number]["status"],
        attempts: Number(o.attempts ?? 0),
        nextAttemptAt: (o.nextAttemptAt ?? o.next_attempt_at ?? null) as string | null,
        lastError: (o.lastError ?? o.last_error ?? null) as string | null,
        providerMessageId: (o.providerMessageId ?? o.provider_message_id ?? null) as string | null,
        createdAt: String(o.createdAt ?? o.created_at ?? new Date().toISOString()),
      })),
      suppressions: suppressionsRaw.map((s) => ({
        email: String(s.email ?? ""),
        reason: String(s.reason ?? "bounce"),
        at: String(s.at ?? s.createdAt ?? new Date().toISOString()),
      })),
      pendingToggleAction: pendingToggleRaw ? normalizePendingAction(pendingToggleRaw) : null,
    };
  },

  requestToggleEmailFlag(payload: { enabled: boolean; reason: string }) {
    return apiRequest<{ pendingAction?: PendingAction; message?: string }>(
      "POST",
      "/v2/admin/email/toggle-flag",
      {
        body: payload,
        stepUp: true,
      },
    );
  },

  // ── Audit Log ──
  async getAuditLog(filters?: {
    actor?: string;
    entity?: string;
    action?: string;
  }): Promise<AuditLogEntry[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/audit", {
      query: {
        actor: filters?.actor?.trim() || undefined,
        entity: filters?.entity?.trim() || undefined,
        action: filters?.action?.trim() || undefined,
      },
    });
    return unwrapItems<Record<string, unknown>>(raw).map(normalizeAuditLog);
  },

  // ── Pending Actions (Four-Eyes) ──
  async getPendingActions(status?: string): Promise<PendingAction[]> {
    const raw = await apiRequest<unknown>("GET", "/v2/admin/pending-actions", {
      query: { status: status && status !== "all" ? status : undefined },
    });
    return unwrapItems<Record<string, unknown>>(raw).map(normalizePendingAction);
  },

  approvePendingAction(id: number | string, payload?: { note?: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/pending-actions/${id}/approve`, {
      body: payload ?? {},
      stepUp: true,
    });
  },

  rejectPendingAction(id: number | string, payload?: { note?: string }) {
    return apiRequest<unknown>("POST", `/v2/admin/pending-actions/${id}/reject`, {
      body: payload ?? {},
      stepUp: true,
    });
  },
};

export function exportRowsToCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>()),
  );
  const escapeCell = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    const str = typeof value === "object" ? JSON.stringify(value) : String(value);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(",")),
  ];
  const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
