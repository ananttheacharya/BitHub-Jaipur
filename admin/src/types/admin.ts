export type RoleName = "student" | "coordinator" | "faculty" | "organizer" | "admin";

export interface UserRole {
  id: number | string;
  role: RoleName;
  clubId?: number | null;
  clubSlug?: string | null;
  clubName?: string | null;
  facultyCode?: string | null;
  grantedBy?: number | string | null;
  grantedAt?: string | null;
  revokedAt?: string | null;
  reason?: string | null;
}

export interface MeResponse {
  id: number | string;
  publicId?: string;
  email: string;
  displayName?: string | null;
  rollNo?: string | null;
  status?: "active" | "suspended";
  mfaVerified?: boolean;
  mfaEnabled?: boolean;
  roles: UserRole[];
  pendingRoleRequests?: RoleRequest[];
}

export interface OverviewResponse {
  queues: {
    roleRequests: number;
    lfReports: number;
    pendingActions: number;
    unavailableVideos: number;
  };
  email: {
    queued: number;
    sending?: number;
    sent: number;
    failed: number;
    suppressed: number;
    outboxLagSec: number;
    clubEmailEnabled?: boolean;
  };
  lastImport: ImportBatch | null;
  counts: {
    users: number;
    clubs: number;
    events: number;
    lfItems: number;
    classrooms: number;
    faculty: number;
    timetableEntries?: number;
    unvalidatedSlots?: number;
  };
  backup?: {
    lastBackupAt?: string | null;
    lastRestoreDrillAt?: string | null;
  };
  errorRate?: {
    last24hErrors?: number;
    status?: string;
  };
}

export interface RoleRequest {
  id: number | string;
  userId: number | string;
  userEmail?: string;
  userName?: string | null;
  userRollNo?: string | null;
  role: "coordinator" | "faculty";
  clubId?: number | null;
  clubSlug?: string | null;
  clubName?: string | null;
  facultyCode?: string | null;
  details: {
    position?: string;
    rollNo?: string;
    roll_no?: string;
    evidence?: string;
    fullName?: string;
    full_name?: string;
    department?: string;
    facultyInCharge?: string;
    [key: string]: unknown;
  };
  status: "pending" | "approved" | "rejected" | "withdrawn";
  reviewedBy?: number | string | null;
  reviewedByEmail?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  createdAt: string;
}

export interface AdminUserSummary {
  id: number | string;
  publicId?: string;
  email: string;
  displayName: string | null;
  rollNo: string | null;
  programmeCode?: string | null;
  batchYear?: number | null;
  status: "active" | "suspended";
  lastSeenAt?: string | null;
  createdAt?: string | null;
  roles: UserRole[];
}

export interface AdminUserDetail extends AdminUserSummary {
  roleRequests: RoleRequest[];
  auditHistory: AuditLogEntry[];
}

export interface GrantRolePayload {
  role: RoleName;
  clubSlug?: string;
  clubId?: number;
  facultyCode?: string;
  reason: string;
}

export interface GrantRoleResponse {
  status?: "granted" | "pending_approval";
  pendingAction?: PendingAction;
  role?: UserRole;
  message?: string;
}

export interface AdminClubCoordinator {
  roleId: number | string;
  userId: number | string;
  email: string;
  displayName: string | null;
  grantedAt?: string | null;
}

export interface AdminClub {
  id: number;
  publicId?: string;
  slug: string;
  name: string;
  shortDesc: string | null;
  aboutMd?: string | null;
  category: "technical" | "cultural" | "sports" | "social" | "other";
  contactEmail?: string | null;
  instagram?: string | null;
  isActive: boolean;
  followerCount?: number;
  eventCount?: number;
  coordinators: AdminClubCoordinator[];
  createdAt?: string;
}

export interface CreateClubPayload {
  slug: string;
  name: string;
  shortDesc: string;
  aboutMd: string;
  category: "technical" | "cultural" | "sports" | "social" | "other";
  contactEmail?: string | null;
  instagram?: string | null;
}

export interface UpdateClubPayload {
  name?: string;
  shortDesc?: string;
  category?: "technical" | "cultural" | "sports" | "social" | "other";
  contactEmail?: string | null;
  instagram?: string | null;
  isActive?: boolean;
}

export interface LfReportItem {
  id: number | string;
  itemId: number | string;
  itemPublicId: string;
  itemTitle: string;
  itemKind?: "lost" | "found";
  itemStatus?: "open" | "resolved" | "expired" | "removed";
  itemLocation?: string | null;
  itemPosterEmail?: string | null;
  openReportCount?: number;
  autoHidden?: boolean;
  reporterId?: number | string;
  reporterEmail?: string | null;
  reason: "spam" | "inappropriate" | "scam" | "other" | string;
  note: string | null;
  status: "open" | "actioned" | "dismissed";
  handledBy?: number | string | null;
  handledByEmail?: string | null;
  createdAt: string;
}

export interface AdminFacultyMember {
  facultyCode: string;
  fullName: string | null;
  email: string | null;
  department: string | null;
  isVerified: boolean;
  userId: number | string | null;
  consentStatus: "none" | "granted" | "revoked";
  visibility: "status_only" | "status_and_room" | "full_timetable" | null;
  consentGrantedAt?: string | null;
  notes?: string | null;
}

export type ImportKind =
  | "rooms"
  | "timetable"
  | "calendar"
  | "faculty"
  | "programmes"
  | "clubs"
  | "videos"
  | "content";

export interface ImportDiffSummary {
  added?: number | unknown[];
  updated?: number | unknown[];
  removed?: number | unknown[];
  unchanged?: number;
  warnings?: string[];
  errors?: Array<{ row?: number; message: string } | string>;
  sampleAdded?: unknown[];
  sampleUpdated?: unknown[];
  sampleRemoved?: unknown[];
  before?: unknown;
  after?: unknown;
  [key: string]: unknown;
}

export interface ImportBatch {
  id: number | string;
  kind: ImportKind;
  fileName: string;
  sha256: string;
  rowsTotal: number;
  rowsOk: number;
  rowsErr: number;
  diff: ImportDiffSummary | null;
  status: "dry_run" | "applied" | "rolled_back";
  createdBy?: number | string | null;
  createdByEmail?: string | null;
  appliedBy?: number | string | null;
  appliedByEmail?: string | null;
  appliedAt?: string | null;
  createdAt: string;
}

export interface RoomInventoryItem {
  classroomId: string;
  displayName: string;
  building: string | null;
  floor: string | null;
  capacity: number | null;
  venueType: string;
  isSchedulableClassroom?: boolean;
  isVerifiedInventory?: boolean;
  aliases?: string[];
}

export interface RoomOverride {
  id: number | string;
  classroomId: string;
  date: string;
  startTime: string;
  endTime: string;
  kind: "blocked" | "freed";
  reason: string;
  createdBy?: number | string | null;
  createdByEmail?: string | null;
  createdAt?: string;
}

export interface CreateRoomOverridePayload {
  classroomId: string;
  date: string;
  start: string;
  end: string;
  kind: "blocked" | "freed";
  reason: string;
}

export interface UnavailableVideo {
  id: number | string;
  youtubeId: string;
  title?: string | null;
  subjectCode?: string | null;
  subjectName?: string | null;
  moduleNumber?: number | null;
  topicTitle?: string | null;
  channel?: string | null;
  optionNumber?: number | null;
  lastCheckedAt?: string | null;
  httpStatus?: number | null;
  errorReason?: string | null;
}

export interface EmailOutboxItem {
  id: number | string;
  toEmail: string;
  template: string;
  category: "otp" | "club_digest" | "club_instant" | "system" | string;
  status: "queued" | "sending" | "sent" | "failed" | "suppressed";
  attempts: number;
  nextAttemptAt?: string | null;
  lastError?: string | null;
  providerMessageId?: string | null;
  createdAt: string;
}

export interface EmailSuppression {
  email: string;
  reason: "bounce" | "complaint" | "unsubscribe_all" | string;
  at: string;
}

export interface AdminEmailResponse {
  featureClubEmail: boolean;
  outboxLagSec?: number;
  outbox: EmailOutboxItem[];
  suppressions: EmailSuppression[];
  pendingToggleAction?: PendingAction | null;
}

export interface AuditLogEntry {
  id: number | string;
  at: string;
  actorUserId: number | string | null;
  actorEmail?: string | null;
  actorIp?: string | null;
  actorUa?: string | null;
  requestId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson: unknown;
  afterJson: unknown;
  reason: string | null;
}

export interface PendingAction {
  id: number | string;
  kind: "grant_admin" | "bulk_delete" | "export" | "toggle_email_flag" | string;
  payloadJson: Record<string, unknown>;
  requestedBy: number | string;
  requestedByEmail?: string | null;
  requestedAt: string;
  approvedBy?: number | string | null;
  approvedByEmail?: string | null;
  approvedAt?: string | null;
  status: "pending" | "approved" | "rejected" | "expired";
  expiresAt?: string | null;
  reason?: string | null;
}
