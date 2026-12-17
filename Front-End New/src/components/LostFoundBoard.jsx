import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  fetchLfItems,
  fetchLfItemDetail,
  fetchLfLocations,
  createLfItem,
  patchLfItem,
  deleteLfItem,
  reportLfItem,
  uploadMedia,
} from '../services/prosperoApi';
import { useProsperoAuth } from '../services/authContext';
import { CAMPUS_LOCATIONS_SEED, LOST_FOUND_SEED } from '../data/clubsAndLfSeed';

const CATEGORIES = [
  { id: 'all', label: 'All Categories' },
  { id: 'id_card', label: 'ID Card' },
  { id: 'electronics', label: 'Electronics' },
  { id: 'keys', label: 'Keys' },
  { id: 'bottle', label: 'Bottle / Flask' },
  { id: 'books', label: 'Books / Notes' },
  { id: 'clothing', label: 'Clothing' },
  { id: 'wallet', label: 'Wallet' },
  { id: 'other', label: 'Other' },
];

const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));

// Soft PII detector per MODULES.md M2: flags 10-digit Indian phone numbers or 12-16 digit card/Aadhaar numbers
const PHONE_RE = /(?:\+91[\s-]?)?[6-9]\d{9}\b/;
const CARD_RE = /\b(?:\d[\s-]?){12,16}\b/;

function detectPiiWarning(text) {
  if (!text) return '';
  if (PHONE_RE.test(text)) {
    return 'Privacy tip: avoid posting phone numbers publicly. Signed-in students can already reach you via your @bitmesra.ac.in email.';
  }
  if (CARD_RE.test(text)) {
    return 'Privacy tip: avoid posting full card, Aadhaar, or bank numbers in the description.';
  }
  return '';
}

function formatRelativeTime(iso) {
  if (!iso) return '';
  const ms = Date.now() - Date.parse(iso);
  if (Number.isNaN(ms) || ms < 0) return 'just now';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function LostFoundBoard({ onBack, onNotify, headerSlot }) {
  const { isSignedIn, openAuthModal } = useProsperoAuth();

  const [kindFilter, setKindFilter] = useState('lost'); // 'lost' | 'found' | 'all'
  const [statusFilter, setStatusFilter] = useState('open');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState(CAMPUS_LOCATIONS_SEED);
  const [loading, setLoading] = useState(true);
  const [isOfflinePreview, setIsOfflinePreview] = useState(false);

  // Item Detail Modal
  const [selectedItem, setSelectedItem] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('spam');
  const [reportNote, setReportNote] = useState('');

  // 3-Step Post Sheet
  const [postOpen, setPostOpen] = useState(false);
  const [postStep, setPostStep] = useState(1); // 1 | 2 | 3
  const [postKind, setPostKind] = useState('lost');
  const [postTitle, setPostTitle] = useState('');
  const [postCategory, setPostCategory] = useState('electronics');
  const [postLocationId, setPostLocationId] = useState('');
  const [postLocationText, setPostLocationText] = useState('');
  const [postOccurredDate, setPostOccurredDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [postOccurredTime, setPostOccurredTime] = useState('12:00');
  const [postDesc, setPostDesc] = useState('');
  const [postContactPref, setPostContactPref] = useState('email');
  const [postPhotoMediaId, setPostPhotoMediaId] = useState(null);
  const [postPhotoUrl, setPostPhotoUrl] = useState(null);
  const [postUploading, setPostUploading] = useState(false);
  const [postSubmitting, setPostSubmitting] = useState(false);
  const [postError, setPostError] = useState('');

  const piiWarning = useMemo(() => detectPiiWarning(postDesc), [postDesc]);

  const loadBoard = useCallback(async () => {
    setLoading(true);
    try {
      const [itemsRes, locRes] = await Promise.all([
        fetchLfItems({
          kind: kindFilter === 'all' ? undefined : kindFilter,
          category: categoryFilter === 'all' ? undefined : categoryFilter,
          location: locationFilter === 'all' ? undefined : locationFilter,
          q: searchQuery.trim() || undefined,
          status: statusFilter,
        }),
        fetchLfLocations(),
      ]);
      setItems(itemsRes?.items || []);
      if (locRes?.items?.length) setLocations(locRes.items);
      setIsOfflinePreview(false);
    } catch {
      const q = searchQuery.trim().toLowerCase();
      setItems(
        LOST_FOUND_SEED.filter((i) => {
          if (kindFilter !== 'all' && i.kind !== kindFilter) return false;
          if (categoryFilter !== 'all' && i.category !== categoryFilter) return false;
          if (locationFilter !== 'all' && String(i.locationId) !== String(locationFilter)) return false;
          if (q && !`${i.title} ${i.description} ${i.locationText}`.toLowerCase().includes(q)) return false;
          return true;
        })
      );
      setIsOfflinePreview(true);
    } finally {
      setLoading(false);
    }
  }, [kindFilter, categoryFilter, locationFilter, searchQuery, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadBoard, 120);
    return () => clearTimeout(timer);
  }, [loadBoard]);

  const openItemDetail = async (item) => {
    setSelectedItem({ ...item, contact: null, isOwner: false });
    setReportOpen(false);
    setDetailLoading(true);
    try {
      const res = await fetchLfItemDetail(item.publicId);
      if (res?.item) setSelectedItem(res.item);
    } catch {
      // Keep summary card when offline
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenPost = () => {
    if (!isSignedIn) {
      openAuthModal({ tab: 'signin' });
      onNotify?.('Sign in with your @bitmesra.ac.in account to post a Lost & Found item.');
      return;
    }
    setPostStep(1);
    setPostKind(kindFilter === 'found' ? 'found' : 'lost');
    setPostTitle('');
    setPostCategory('electronics');
    setPostLocationId('');
    setPostLocationText('');
    setPostDesc('');
    setPostPhotoMediaId(null);
    setPostPhotoUrl(null);
    setPostError('');
    setPostOpen(true);
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPostError('');
    setPostUploading(true);
    try {
      const res = await uploadMedia(file, 'lf_item');
      setPostPhotoMediaId(res.media.publicId);
      setPostPhotoUrl(res.media.url);
      onNotify?.('Photo uploaded — EXIF & GPS metadata stripped automatically.');
    } catch (err) {
      setPostError(err.message || 'Image upload failed (max 5 MB JPG/PNG/WebP).');
    } finally {
      setPostUploading(false);
    }
  };

  const handleSubmitPost = async (e) => {
    e.preventDefault();
    setPostError('');
    const locObj = locations.find((l) => String(l.id) === String(postLocationId));
    const locationText = postLocationText.trim() || locObj?.name || '';
    if (!postTitle.trim() || !locationText || !postDesc.trim()) {
      setPostError('Please complete title, location, and description.');
      return;
    }
    setPostSubmitting(true);
    try {
      await createLfItem({
        kind: postKind,
        title: postTitle.trim(),
        description: postDesc.trim(),
        category: postCategory,
        locationId: postLocationId ? Number(postLocationId) : null,
        locationText,
        occurredAt: `${postOccurredDate}T${postOccurredTime || '12:00'}:00+05:30`,
        photoMediaId: postPhotoMediaId,
        photoUrl: postPhotoUrl,
        contactPref: postContactPref,
      });
      setPostOpen(false);
      setKindFilter(postKind);
      onNotify?.(`Posted ${postKind} item! Expires automatically in 30 days.`);
      await loadBoard();
    } catch (err) {
      setPostError(err.message || 'Could not post item.');
    } finally {
      setPostSubmitting(false);
    }
  };

  const handleResolve = async (item) => {
    try {
      const res = await patchLfItem(item.publicId, { status: 'resolved' });
      setSelectedItem(res.item);
      onNotify?.('Marked as resolved / claimed!');
      await loadBoard();
    } catch (err) {
      onNotify?.(err.message || 'Could not update item.');
    }
  };

  const handleRenew = async (item) => {
    try {
      const res = await patchLfItem(item.publicId, { renew: true });
      setSelectedItem(res.item);
      onNotify?.('Renewed for another 30 days.');
      await loadBoard();
    } catch (err) {
      onNotify?.(err.message || 'Could not renew item.');
    }
  };

  const handleDelete = async (item) => {
    try {
      await deleteLfItem(item.publicId);
      setSelectedItem(null);
      onNotify?.('Listing deleted.');
      await loadBoard();
    } catch (err) {
      onNotify?.(err.message || 'Could not delete item.');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!selectedItem) return;
    try {
      const res = await reportLfItem(selectedItem.publicId, {
        reason: reportReason,
        note: reportNote.trim() || undefined,
      });
      setReportOpen(false);
      setReportNote('');
      onNotify?.(
        res.autoHidden
          ? 'Report recorded. This item has been hidden pending organizer review.'
          : 'Report submitted to campus organizers.'
      );
      if (res.autoHidden) {
        setSelectedItem(null);
        await loadBoard();
      }
    } catch (err) {
      onNotify?.(err.message || 'Could not submit report.');
    }
  };

  return (
    <div className="ph-page" id="lost-found-page">
      {headerSlot}

      <main className="ph-wrap">
        <div className="clubs-header-row">
          <div>
            <button type="button" className="ph-back-link" onClick={onBack}>
              &larr; Back to Home
            </button>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
              <span className="ph-pill">Campus Lost &amp; Found Desk</span>
              {isOfflinePreview && <span className="ph-pill plain">Offline Preview</span>}
            </div>
            <h1 className="ph-title" style={{ marginTop: '8px' }}>Lost &amp; Found</h1>
            <p className="ph-sub">
              Reunite lost items across BIT Jaipur. Contact emails are visible only to signed-in @bitmesra.ac.in users.
            </p>
          </div>

          <button type="button" className="ph-btn-primary" id="btn-post-lf" onClick={handleOpenPost}>
            + Post Item
          </button>
        </div>

        {/* System 1: Big Lost / Found Toggle + Search + Filter Pill */}
        <section className="lf-toolbar-card prospero-card">
          <div className="lf-toolbar-top">
            <div className="prospero-segmented lf-big-toggle" role="tablist" aria-label="Lost or Found toggle">
              <button
                type="button"
                role="tab"
                aria-selected={kindFilter === 'lost'}
                className={`prospero-seg-btn ${kindFilter === 'lost' ? 'active' : ''}`}
                onClick={() => setKindFilter('lost')}
              >
                Lost Items
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kindFilter === 'found'}
                className={`prospero-seg-btn ${kindFilter === 'found' ? 'active' : ''}`}
                onClick={() => setKindFilter('found')}
              >
                Found Items
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={kindFilter === 'all'}
                className={`prospero-seg-btn ${kindFilter === 'all' ? 'active' : ''}`}
                onClick={() => setKindFilter('all')}
              >
                All
              </button>
            </div>

            <div className="lf-search-row">
              <input
                type="search"
                className="prospero-input"
                placeholder="Search calculator, ID card, bottle, CR-04..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search lost and found items"
              />
              <button
                type="button"
                className={`ph-filter-pill ${showFilters || categoryFilter !== 'all' || locationFilter !== 'all' ? 'active' : ''}`}
                onClick={() => setShowFilters((s) => !s)}
              >
                Filter {(categoryFilter !== 'all' ? 1 : 0) + (locationFilter !== 'all' ? 1 : 0) > 0 ? '●' : ''}
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="lf-filters-drawer">
              <label className="prospero-field">
                <span>Category</span>
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="prospero-field">
                <span>Campus Location</span>
                <select value={locationFilter} onChange={(e) => setLocationFilter(e.target.value)}>
                  <option value="all">All Locations</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="prospero-field">
                <span>Status</span>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="open">Open only</option>
                  <option value="resolved">Resolved</option>
                  <option value="all">All</option>
                </select>
              </label>
            </div>
          )}
        </section>

        {/* Newest-first Item Grid */}
        {loading ? (
          <div className="prospero-skeleton-grid" style={{ marginTop: '18px' }}>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="prospero-skeleton-card" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="prospero-card prospero-empty" style={{ marginTop: '18px' }}>
            <strong>No matching {kindFilter === 'all' ? '' : kindFilter} items right now</strong>
            <p className="ph-muted">Try adjusting your filters, or post an item to notify students across campus.</p>
          </div>
        ) : (
          <section className="lf-items-grid" aria-label="Lost and found listings">
            {items.map((item) => (
              <article
                key={item.publicId}
                className="prospero-card lf-item-card"
                onClick={() => openItemDetail(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openItemDetail(item);
                  }
                }}
              >
                {item.photoUrl && (
                  <img src={item.photoUrl} alt={item.title} className="lf-card-thumb" loading="lazy" />
                )}
                <div className="lf-card-body">
                  <div className="lf-card-meta">
                    <span className={`ph-pill ${item.kind === 'found' ? 'is-good' : ''}`}>
                      {item.kind === 'found' ? 'Found' : 'Lost'}
                    </span>
                    <span className="ph-pill plain">{CATEGORY_LABELS[item.category] || item.category}</span>
                    <span className="mono ph-muted" style={{ fontSize: '0.75rem', marginLeft: 'auto' }}>
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <h3>{item.title}</h3>
                  <p className="lf-card-loc">{item.locationText}</p>
                  <p className="ph-muted lf-card-desc">{item.description}</p>
                  {item.status === 'resolved' && <span className="status-tag status-approved">Claimed / Resolved</span>}
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      {/* ================= ITEM DETAIL MODAL ================= */}
      {selectedItem && (
        <div
          className="prospero-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selectedItem.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedItem(null);
          }}
        >
          <div className="prospero-modal-card">
            <div className="prospero-modal-head">
              <div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <span className={`ph-pill ${selectedItem.kind === 'found' ? 'is-good' : ''}`}>
                    {selectedItem.kind === 'found' ? 'Item Found' : 'Item Lost'}
                  </span>
                  <span className="ph-pill plain">{CATEGORY_LABELS[selectedItem.category] || selectedItem.category}</span>
                  <span className={`status-tag status-${selectedItem.status === 'resolved' ? 'approved' : 'pending'}`}>
                    {selectedItem.status}
                  </span>
                </div>
                <h2 className="prospero-modal-title">{selectedItem.title}</h2>
              </div>
              <button type="button" className="prospero-modal-close" onClick={() => setSelectedItem(null)} aria-label="Close">
                &times;
              </button>
            </div>

            {selectedItem.photoUrl && (
              <img src={selectedItem.photoUrl} alt={selectedItem.title} className="event-detail-poster" />
            )}

            <div className="event-detail-meta">
              <div>
                <span className="ph-muted">Location</span>
                <strong>{selectedItem.locationText}</strong>
              </div>
              <div>
                <span className="ph-muted">Reported</span>
                <strong>{formatRelativeTime(selectedItem.createdAt)}</strong>
              </div>
            </div>

            <p style={{ margin: '12px 0', lineHeight: 1.55 }}>{selectedItem.description}</p>

            {/* Privacy-Gated Contact Panel */}
            <div className="lf-contact-box">
              {detailLoading ? (
                <span className="ph-muted">Loading contact details...</span>
              ) : isSignedIn && selectedItem.contact ? (
                <>
                  <span className="ph-muted" style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase' }}>
                    Verified Student Contact
                  </span>
                  <strong>{selectedItem.contact.displayName}</strong>
                  <a href={`mailto:${selectedItem.contact.email}?subject=${encodeURIComponent(`BitHub Lost & Found: ${selectedItem.title}`)}`} className="mono">
                    {selectedItem.contact.email}
                  </a>
                </>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <strong>Contact details hidden</strong>
                    <p className="ph-muted" style={{ fontSize: '0.84rem' }}>
                      Sign in with your @bitmesra.ac.in account to view the poster&apos;s institute email.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="ph-btn-primary"
                    onClick={() => openAuthModal({ tab: 'signin' })}
                  >
                    Sign In to Contact
                  </button>
                </div>
              )}
            </div>

            <div className="event-detail-actions" style={{ marginTop: '16px' }}>
              {selectedItem.isOwner && selectedItem.status === 'open' && (
                <>
                  <button type="button" className="ph-btn-primary" onClick={() => handleResolve(selectedItem)}>
                    Mark Claimed / Resolved
                  </button>
                  <button type="button" className="ph-btn-secondary" onClick={() => handleRenew(selectedItem)}>
                    Renew +30d ({2 - (selectedItem.renewCount || 0)} left)
                  </button>
                </>
              )}
              {selectedItem.isOwner && (
                <button type="button" className="ph-btn-quiet danger" onClick={() => handleDelete(selectedItem)}>
                  Delete Post
                </button>
              )}
              {isSignedIn && !selectedItem.isOwner && (
                <button type="button" className="ph-btn-quiet danger" onClick={() => setReportOpen((o) => !o)}>
                  Flag / Report Item
                </button>
              )}
            </div>

            {reportOpen && (
              <form onSubmit={handleReportSubmit} className="prospero-form" style={{ marginTop: '14px', paddingTop: '14px', borderTop: '1px solid var(--dash-panel-border)' }}>
                <label className="prospero-field">
                  <span>Reason for reporting</span>
                  <select value={reportReason} onChange={(e) => setReportReason(e.target.value)}>
                    <option value="spam">Spam</option>
                    <option value="inappropriate">Inappropriate content</option>
                    <option value="scam">Suspicious / Scam</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="prospero-field">
                  <span>Optional note for organizers</span>
                  <input type="text" value={reportNote} onChange={(e) => setReportNote(e.target.value)} maxLength={300} />
                </label>
                <button type="submit" className="ph-btn-secondary">Submit Report</button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ================= 3-STEP POST SHEET ================= */}
      {postOpen && (
        <div
          className="prospero-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Post Lost or Found item"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPostOpen(false);
          }}
        >
          <div className="prospero-modal-card">
            <div className="prospero-modal-head">
              <div>
                <span className="ph-pill mono">Step {postStep} of 3</span>
                <h2 className="prospero-modal-title">
                  {postStep === 1 ? 'What was lost or found?' : postStep === 2 ? 'Where & when?' : 'Add a photo (optional)'}
                </h2>
              </div>
              <button type="button" className="prospero-modal-close" onClick={() => setPostOpen(false)} aria-label="Close">
                &times;
              </button>
            </div>

            {postError && <div className="prospero-alert error">{postError}</div>}

            <form onSubmit={handleSubmitPost} className="prospero-form">
              {postStep === 1 && (
                <>
                  <div className="prospero-segmented">
                    <button
                      type="button"
                      className={`prospero-seg-btn ${postKind === 'lost' ? 'active' : ''}`}
                      onClick={() => setPostKind('lost')}
                    >
                      I Lost Something
                    </button>
                    <button
                      type="button"
                      className={`prospero-seg-btn ${postKind === 'found' ? 'active' : ''}`}
                      onClick={() => setPostKind('found')}
                    >
                      I Found Something
                    </button>
                  </div>

                  <label className="prospero-field">
                    <span>Item Name</span>
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="e.g. Casio fx-991EX Calculator, Blue Wallet, ID Card"
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      required
                    />
                  </label>

                  <label className="prospero-field">
                    <span>Category</span>
                    <select value={postCategory} onChange={(e) => setPostCategory(e.target.value)}>
                      {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    className="ph-btn-primary"
                    onClick={() => {
                      if (postTitle.trim().length < 3) {
                        setPostError('Enter a short item name (at least 3 characters).');
                        return;
                      }
                      setPostError('');
                      setPostStep(2);
                    }}
                  >
                    Next: Where &amp; When &rarr;
                  </button>
                </>
              )}

              {postStep === 2 && (
                <>
                  <label className="prospero-field">
                    <span>Campus Area</span>
                    <select
                      value={postLocationId}
                      onChange={(e) => {
                        setPostLocationId(e.target.value);
                        const match = locations.find((l) => String(l.id) === e.target.value);
                        if (match && !postLocationText) setPostLocationText(match.name);
                      }}
                    >
                      <option value="">Choose a preset campus location</option>
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="prospero-field">
                    <span>Exact Spot / Room</span>
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="e.g. CR-04 third row, Library reading desk"
                      value={postLocationText}
                      onChange={(e) => setPostLocationText(e.target.value)}
                      required
                    />
                  </label>

                  <div className="prospero-form-row">
                    <label className="prospero-field">
                      <span>Date</span>
                      <input type="date" value={postOccurredDate} onChange={(e) => setPostOccurredDate(e.target.value)} required />
                    </label>
                    <label className="prospero-field">
                      <span>Approx. Time (IST)</span>
                      <input type="time" value={postOccurredTime} onChange={(e) => setPostOccurredTime(e.target.value)} />
                    </label>
                  </div>

                  <label className="prospero-field">
                    <span>Description (distinguishing color, brand, marks)</span>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      placeholder="Do NOT include phone numbers, card numbers, or Aadhaar/roll numbers."
                      value={postDesc}
                      onChange={(e) => setPostDesc(e.target.value)}
                      required
                    />
                  </label>

                  {piiWarning && <div className="prospero-alert warn">{piiWarning}</div>}

                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                    <button type="button" className="ph-btn-secondary" onClick={() => setPostStep(1)}>
                      &larr; Back
                    </button>
                    <button
                      type="button"
                      className="ph-btn-primary"
                      onClick={() => {
                        if (!postLocationText.trim() || postDesc.trim().length < 5) {
                          setPostError('Enter the location and a brief description.');
                          return;
                        }
                        setPostError('');
                        setPostStep(3);
                      }}
                    >
                      Next: Photo &amp; Submit &rarr;
                    </button>
                  </div>
                </>
              )}

              {postStep === 3 && (
                <>
                  <label className="prospero-field">
                    <span>Upload Photo (Optional · JPG/PNG/WebP up to 5 MB)</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoUpload} disabled={postUploading} />
                    <small className="ph-muted">EXIF and GPS location data are automatically stripped before saving.</small>
                    {postUploading && <small className="ph-muted">Processing image...</small>}
                    {postPhotoUrl && <img src={postPhotoUrl} alt="Preview" className="upload-mini-preview" />}
                  </label>

                  <label className="prospero-field">
                    <span>Contact Preference</span>
                    <select value={postContactPref} onChange={(e) => setPostContactPref(e.target.value)}>
                      <option value="email">Institute Email (@bitmesra.ac.in)</option>
                      <option value="phone_on_request">Email first, share phone on request</option>
                    </select>
                  </label>

                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                    <button type="button" className="ph-btn-secondary" onClick={() => setPostStep(2)}>
                      &larr; Back
                    </button>
                    <button type="submit" className="ph-btn-primary" disabled={postSubmitting || postUploading}>
                      {postSubmitting ? 'Posting...' : 'Publish Listing →'}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default LostFoundBoard;
