import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, UserMinus, Users } from "lucide-react";
import { adminApi, ApiError } from "../api";
import type { AdminClub, AdminClubCoordinator, CreateClubPayload } from "../types/admin";
import { useAdminAuth } from "../auth/AuthContext";
import { useToast } from "../components/Toast";
import { StatusBadge } from "../components/StatusBadge";
import { TypedConfirmDialog } from "../components/TypedConfirmDialog";

const CATEGORIES: AdminClub["category"][] = ["technical", "cultural", "sports", "social", "other"];

export function ClubsPage() {
  const queryClient = useQueryClient();
  const { isAdmin, requireStepUp } = useAdminAuth();
  const { pushToast } = useToast();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editClub, setEditClub] = useState<AdminClub | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<{
    club: AdminClub;
    coordinator: AdminClubCoordinator;
  } | null>(null);

  // Create form state
  const [newClub, setNewClub] = useState<CreateClubPayload>({
    slug: "",
    name: "",
    shortDesc: "",
    aboutMd: "",
    category: "technical",
    contactEmail: "",
    instagram: "",
  });

  // Edit form state
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editCategory, setEditCategory] = useState<AdminClub["category"]>("technical");
  const [editEmail, setEditEmail] = useState("");
  const [editInstagram, setEditInstagram] = useState("");
  const [editActive, setEditActive] = useState(true);

  const clubsQuery = useQuery({
    queryKey: ["admin", "clubs"],
    queryFn: () => adminApi.getClubs(),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateClubPayload) => adminApi.createClub(payload),
    onSuccess: (created) => {
      setShowCreate(false);
      setNewClub({
        slug: "",
        name: "",
        shortDesc: "",
        aboutMd: "",
        category: "technical",
        contactEmail: "",
        instagram: "",
      });
      void queryClient.invalidateQueries({ queryKey: ["admin", "clubs"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
      pushToast({
        tone: "success",
        title: "Club created",
        message: `${created.name} (${created.slug}) added.`,
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Create club failed",
        message: err instanceof ApiError ? err.message : "Could not create club.",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ slug }: { slug: string }) =>
      adminApi.updateClub(slug, {
        name: editName.trim(),
        shortDesc: editDesc.trim() || undefined,
        category: editCategory,
        contactEmail: editEmail.trim() || null,
        instagram: editInstagram.trim() || null,
        isActive: editActive,
      }),
    onSuccess: () => {
      setEditClub(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "clubs"] });
      pushToast({
        tone: "success",
        title: "Club updated",
        message: "Changes saved and audited.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Update failed",
        message: err instanceof ApiError ? err.message : "Could not update club.",
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: ({
      userId,
      roleId,
      reason,
    }: {
      userId: number | string;
      roleId: number | string;
      reason: string;
    }) => adminApi.revokeUserRole(userId, roleId, { reason }),
    onSuccess: () => {
      setRevokeTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "clubs"] });
      pushToast({
        tone: "warning",
        title: "Coordinator revoked",
        message: "Role revoked without deleting past club events.",
      });
    },
    onError: (err) => {
      pushToast({
        tone: "danger",
        title: "Revoke failed",
        message: err instanceof ApiError ? err.message : "Could not revoke coordinator.",
      });
    },
  });

  const openEdit = (club: AdminClub) => {
    setEditClub(club);
    setEditName(club.name);
    setEditDesc(club.shortDesc ?? "");
    setEditCategory(club.category);
    setEditEmail(club.contactEmail ?? "");
    setEditInstagram(club.instagram ?? "");
    setEditActive(club.isActive);
  };

  const clubs = useMemo(() => {
    const all = clubsQuery.data ?? [];
    if (!search.trim()) return all;
    const q = search.toLowerCase();
    return all.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.coordinators.some((co) => co.email.toLowerCase().includes(q)),
    );
  }, [clubsQuery.data, search]);

  return (
    <div className="stack-md">
      <div className="page-header">
        <div>
          <h1 className="page-title">Clubs</h1>
          <p className="page-subtitle">
            BIT Jaipur clubs directory, verified coordinators, and club lifecycle controls.
          </p>
        </div>
        <div className="page-actions">
          <input
            type="search"
            className="input"
            style={{ width: 240 }}
            placeholder="Filter clubs or coordinators..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {isAdmin && (
            <button type="button" className="btn btn-primary" onClick={() => setShowCreate(true)}>
              <Plus size={15} /> Create Club
            </button>
          )}
        </div>
      </div>

      {clubsQuery.isLoading ? (
        <div className="field-hint">Loading clubs…</div>
      ) : clubs.length === 0 ? (
        <div className="card empty-state">
          <Users size={26} style={{ color: "var(--accent)" }} />
          <div className="empty-state-title">No clubs found</div>
          <div>Create a club or clear your search filter.</div>
        </div>
      ) : (
        <div className="grid-2">
          {clubs.map((club) => (
            <div key={club.slug} className="card stack-sm">
              <div className="row-gap" style={{ justifyContent: "space-between" }}>
                <div>
                  <div className="row-gap">
                    <h2 className="card-title">{club.name}</h2>
                    <StatusBadge tone="neutral">{club.category}</StatusBadge>
                    {!club.isActive && <StatusBadge tone="danger">Inactive</StatusBadge>}
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    /{club.slug}
                  </div>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => openEdit(club)}
                  >
                    <Edit3 size={13} /> Edit
                  </button>
                )}
              </div>

              {club.shortDesc && (
                <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                  {club.shortDesc}
                </p>
              )}

              <div className="row-gap" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                <span>Followers: {club.followerCount ?? 0}</span>
                <span>•</span>
                <span>Events: {club.eventCount ?? 0}</span>
                {club.contactEmail && (
                  <>
                    <span>•</span>
                    <span className="mono">{club.contactEmail}</span>
                  </>
                )}
              </div>

              <div className="stack-sm" style={{ marginTop: 6 }}>
                <div className="field-label">
                  Coordinators ({club.coordinators.length})
                </div>
                {club.coordinators.length === 0 ? (
                  <div className="field-hint">No verified coordinators assigned yet.</div>
                ) : (
                  <div className="stack-sm" style={{ gap: 6 }}>
                    {club.coordinators.map((co) => (
                      <div
                        key={String(co.roleId)}
                        className="row-gap"
                        style={{
                          justifyContent: "space-between",
                          padding: "6px 10px",
                          background: "var(--bg-subtle)",
                          borderRadius: "var(--radius-sm)",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 500, fontSize: 13 }}>
                            {co.displayName || co.email}
                          </div>
                          <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                            {co.email}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => setRevokeTarget({ club, coordinator: co })}
                        >
                          <UserMinus size={13} /> Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Club Modal */}
      {showCreate && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card stack-sm">
            <h3 className="modal-title">Create New Club</h3>
            <label className="field">
              <span className="field-label">Club Name *</span>
              <input
                className="input"
                value={newClub.name}
                onChange={(e) => setNewClub((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Robotics & AI Society"
              />
            </label>
            <label className="field">
              <span className="field-label">Slug (lowercase, URL-safe) *</span>
              <input
                className="input mono"
                value={newClub.slug}
                onChange={(e) =>
                  setNewClub((p) => ({
                    ...p,
                    slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                  }))
                }
                placeholder="robotics-club"
              />
            </label>
            <label className="field">
              <span className="field-label">Category</span>
              <select
                className="select"
                value={newClub.category}
                onChange={(e) =>
                  setNewClub((p) => ({
                    ...p,
                    category: e.target.value as AdminClub["category"],
                  }))
                }
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Short Description (5–160 chars) *</span>
              <textarea
                className="textarea"
                rows={2}
                maxLength={160}
                value={newClub.shortDesc}
                onChange={(e) => setNewClub((p) => ({ ...p, shortDesc: e.target.value }))}
                placeholder="One-line summary shown on the clubs grid..."
              />
            </label>
            <label className="field">
              <span className="field-label">About (Markdown, ≥5 chars) *</span>
              <textarea
                className="textarea"
                rows={3}
                maxLength={4000}
                value={newClub.aboutMd}
                onChange={(e) => setNewClub((p) => ({ ...p, aboutMd: e.target.value }))}
                placeholder="Club mission, flagship events, and how students can join..."
              />
            </label>
            <div className="grid-2">
              <label className="field">
                <span className="field-label">Contact Email</span>
                <input
                  className="input"
                  value={newClub.contactEmail ?? ""}
                  onChange={(e) => setNewClub((p) => ({ ...p, contactEmail: e.target.value }))}
                  placeholder="club@bitmesra.ac.in"
                />
              </label>
              <label className="field">
                <span className="field-label">Instagram</span>
                <input
                  className="input"
                  value={newClub.instagram ?? ""}
                  onChange={(e) => setNewClub((p) => ({ ...p, instagram: e.target.value }))}
                  placeholder="@bitjaipur_club"
                />
              </label>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  newClub.name.trim().length < 2 ||
                  newClub.slug.trim().length < 2 ||
                  newClub.shortDesc.trim().length < 5 ||
                  newClub.aboutMd.trim().length < 5 ||
                  createMutation.isPending
                }
                onClick={() =>
                  requireStepUp(`Create club "${newClub.name.trim()}"`, () => {
                    const payload: CreateClubPayload = {
                      name: newClub.name.trim(),
                      slug: newClub.slug.trim(),
                      shortDesc: newClub.shortDesc.trim(),
                      aboutMd: newClub.aboutMd.trim(),
                      category: newClub.category,
                    };
                    if (newClub.contactEmail?.trim()) {
                      payload.contactEmail = newClub.contactEmail.trim();
                    }
                    if (newClub.instagram?.trim()) {
                      payload.instagram = newClub.instagram.trim();
                    }
                    createMutation.mutate(payload);
                  })
                }
              >
                {createMutation.isPending ? "Creating..." : "Create Club"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Club Modal */}
      {editClub && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card stack-sm">
            <h3 className="modal-title">Edit / Rename Club ({editClub.slug})</h3>
            <label className="field">
              <span className="field-label">Club Name *</span>
              <input
                className="input"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Category</span>
              <select
                className="select"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value as AdminClub["category"])}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Short Description</span>
              <textarea
                className="textarea"
                rows={2}
                maxLength={160}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
              />
            </label>
            <div className="grid-2">
              <label className="field">
                <span className="field-label">Contact Email</span>
                <input
                  className="input"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
              </label>
              <label className="field">
                <span className="field-label">Instagram</span>
                <input
                  className="input"
                  value={editInstagram}
                  onChange={(e) => setEditInstagram(e.target.value)}
                />
              </label>
            </div>
            <label className="checklist-item">
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
              />
              <span>Club is active and visible to students</span>
            </label>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setEditClub(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!editName.trim() || updateMutation.isPending}
                onClick={() => {
                  const slug = editClub.slug;
                  requireStepUp(`Edit club "${editClub.name}"`, () => {
                    updateMutation.mutate({ slug });
                  });
                }}
              >
                {updateMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Coordinator Typed Confirm */}
      <TypedConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke Club Coordinator"
        description={`Revoking ${revokeTarget?.coordinator.email} from ${revokeTarget?.club.name} removes their posting access immediately. Their past published events remain intact.`}
        targetName={revokeTarget?.coordinator.email ?? ""}
        confirmLabel="Revoke Coordinator"
        requireReason
        reasonPlaceholder="e.g., Term ended / graduated / replaced by new coordinator"
        busy={revokeMutation.isPending}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={(reason) => {
          if (!revokeTarget) return;
          const { coordinator, club } = revokeTarget;
          requireStepUp(`Revoke coordinator ${coordinator.email} from ${club.slug}`, () => {
            revokeMutation.mutate({
              userId: coordinator.userId,
              roleId: coordinator.roleId,
              reason,
            });
          });
        }}
      />
    </div>
  );
}
