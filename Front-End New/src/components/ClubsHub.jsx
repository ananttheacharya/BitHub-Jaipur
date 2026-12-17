import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  fetchClubs,
  fetchClubDetail,
  fetchEvents,
  fetchRooms,
  followClub,
  unfollowClub,
  createClubEvent,
  patchClubEvent,
  uploadMedia,
} from '../services/prosperoApi';
import { useProsperoAuth } from '../services/authContext';
import { BIT_JAIPUR_CLUBS_SEED, BIT_JAIPUR_EVENTS_SEED } from '../data/clubsAndLfSeed';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All Clubs' },
  { id: 'technical', label: 'Technical' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'social', label: 'Social & Literary' },
];

const BENTO_SPANS = [
  'bento-hero-wide',
  'bento-tall-accent',
  'bento-standard-soft',
  'bento-wide-bottom',
  'bento-compact-feature',
  'bento-compact-feature',
  'bento-wide-bottom',
  'bento-standard-soft',
  'bento-tall-accent',
  'bento-wide-bottom',
];

function formatEventDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

function formatDateYmdIst(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const ist = new Date(d.getTime() + 330 * 60_000);
  const p = (n) => String(n).padStart(2, '0');
  return `${ist.getUTCFullYear()}-${p(ist.getUTCMonth() + 1)}-${p(ist.getUTCDate())}`;
}

function formatTimeHmIst(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const ist = new Date(d.getTime() + 330 * 60_000);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(ist.getUTCHours())}:${p(ist.getUTCMinutes())}`;
}

/** Client-side .ics generator (no external library needed) */
function downloadEventIcs(ev) {
  const toIcsUtc = (iso) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  };
  const dtStart = toIcsUtc(ev.startsAt);
  const dtEnd = ev.endsAt
    ? toIcsUtc(ev.endsAt)
    : toIcsUtc(new Date(Date.parse(ev.startsAt) + 2 * 3_600_000).toISOString());
  const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BitHub Jaipur//Clubs & Events//EN',
    'BEGIN:VEVENT',
    `UID:${ev.publicId}@bithub.co.in`,
    `DTSTAMP:${toIcsUtc(new Date().toISOString())}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${esc(`${ev.title} (${ev.clubName})`)}`,
    `LOCATION:${esc(ev.venue)}`,
    `DESCRIPTION:${esc(ev.bodyMd)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(ev.title || 'bithub-event').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/** Safe Markdown subset renderer — strictly no raw HTML */
function SafeMarkdown({ text }) {
  const lines = String(text || '').split(/\r?\n/);
  return (
    <div className="safe-md">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} style={{ height: '6px' }} />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="safe-md-bullet">
              <span aria-hidden="true">&bull;</span>
              <span>{trimmed.slice(2)}</span>
            </div>
          );
        }
        return <p key={i}>{trimmed}</p>;
      })}
    </div>
  );
}

function ClubArtwork({ slug }) {
  switch (slug) {
    case 'izar':
      return (
        <svg className="bento-art" viewBox="0 0 150 120" fill="none" aria-hidden="true">
          <circle cx="96" cy="40" r="18" fill="#fbbf24" opacity="0.9" />
          <circle cx="42" cy="30" r="3" fill="#ffffff" />
          <circle cx="64" cy="84" r="2.5" fill="#ffffff" />
          <circle cx="122" cy="76" r="2" fill="#fbcfe8" />
          <path d="M24 92l44-28 24 14" stroke="#fe69b2" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'gdg':
    case 'msa':
    case 'technical-committee':
      return (
        <svg className="bento-art" viewBox="0 0 180 130" fill="none" aria-hidden="true">
          <rect x="20" y="16" width="140" height="86" rx="12" fill="rgba(15,23,42,0.75)" stroke="#60a5fa" strokeWidth="2.2" />
          <text x="90" y="67" textAnchor="middle" fill="#93c5fd" fontFamily="monospace" fontSize="26" fontWeight="bold">&lt;/&gt;</text>
          <path d="M12 104h156c3 0 6 3 6 6v4H6v-4c0-3 3-6 6-6z" fill="#475569" />
        </svg>
      );
    case 'music-club':
      return (
        <svg className="bento-art" viewBox="0 0 150 120" fill="none" aria-hidden="true">
          <rect x="22" y="16" width="106" height="88" rx="14" fill="rgba(74,14,14,0.85)" />
          <path d="M68 80V38l34-8v42" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="58" cy="82" r="10" fill="#fbbf24" />
          <circle cx="92" cy="74" r="10" fill="#fbbf24" />
        </svg>
      );
    case 'lensoc':
      return (
        <svg className="bento-art" viewBox="0 0 150 120" fill="none" aria-hidden="true">
          <rect x="22" y="28" width="106" height="70" rx="14" fill="rgba(198,85,117,0.16)" stroke="currentColor" strokeWidth="2.5" />
          <circle cx="75" cy="63" r="20" stroke="currentColor" strokeWidth="2.8" />
          <circle cx="75" cy="63" r="8" fill="#c65575" />
          <rect x="52" y="18" width="24" height="10" rx="4" fill="currentColor" opacity="0.5" />
        </svg>
      );
    case 'tedx':
      return (
        <svg className="bento-art" viewBox="0 0 150 120" fill="none" aria-hidden="true">
          <circle cx="75" cy="60" r="38" fill="rgba(239,68,68,0.18)" stroke="#ef4444" strokeWidth="2.5" />
          <text x="75" y="68" textAnchor="middle" fill="#fca5a5" fontFamily="sans-serif" fontSize="22" fontWeight="900">TEDx</text>
        </svg>
      );
    default:
      return (
        <svg className="bento-art" viewBox="0 0 150 120" fill="none" aria-hidden="true">
          <circle cx="75" cy="60" r="38" fill="rgba(198,85,117,0.14)" stroke="var(--accent, #c65575)" strokeWidth="2.5" />
          <path d="M56 76l15-26 14 14 11-20" stroke="var(--accent, #c65575)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="96" cy="44" r="5" fill="var(--accent, #c65575)" />
        </svg>
      );
  }
}

function ClubsHub({
  initialClubSlug = null,
  initialEventId = null,
  onSelectClubSlug,
  onSelectEventId,
  onBack,
  onNotify,
  headerSlot,
}) {
  const { isSignedIn, canCoordinateClub, openAuthModal, refreshMe } = useProsperoAuth();

  const [viewMode, setViewMode] = useState('clubs'); // 'clubs' | 'calendar'
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [clubs, setClubs] = useState([]);
  const [events, setEvents] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOfflinePreview, setIsOfflinePreview] = useState(false);

  const [localClubSlug, setLocalClubSlug] = useState(null);
  const activeClubSlug = initialClubSlug || localClubSlug;
  const setActiveClubSlug = setLocalClubSlug;
  const [clubDetail, setClubDetail] = useState(null);
  const [clubLoading, setClubLoading] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [dismissedInitialEvent, setDismissedInitialEvent] = useState(false);
  const [nowTimestamp] = useState(() => Date.now());
  const activeEvent =
    selectedEvent ||
    (!dismissedInitialEvent && initialEventId
      ? events.find((e) => e.publicId === initialEventId) || null
      : null);
  const setActiveEvent = (ev) => {
    setSelectedEvent(ev);
    if (!ev) setDismissedInitialEvent(true);
  };

  // Calendar state
  const nowDate = useMemo(() => new Date(), []);
  const [calYear, setCalYear] = useState(nowDate.getFullYear());
  const [calMonth, setCalMonth] = useState(nowDate.getMonth());
  const [calClubFilter, setCalClubFilter] = useState('all');
  const [selectedDateStr, setSelectedDateStr] = useState(() => formatDateYmdIst(new Date().toISOString()));

  // Coordinator New / Edit Event sheet state
  const [eventSheetOpen, setEventSheetOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evStartTime, setEvStartTime] = useState('17:00');
  const [evEndTime, setEvEndTime] = useState('18:30');
  const [evClassroomId, setEvClassroomId] = useState('');
  const [evVenueText, setEvVenueText] = useState('');
  const [evAudience, setEvAudience] = useState('all');
  const [evRegUrl, setEvRegUrl] = useState('');
  const [evBodyMd, setEvBodyMd] = useState('');
  const [evPosterMediaId, setEvPosterMediaId] = useState(null);
  const [evPosterUrl, setEvPosterUrl] = useState(null);
  const [evUploading, setEvUploading] = useState(false);
  const [evSubmitting, setEvSubmitting] = useState(false);
  const [evError, setEvError] = useState('');

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const [clubsRes, eventsRes] = await Promise.all([
        fetchClubs(),
        fetchEvents({ limit: 50 }),
      ]);
      setClubs(clubsRes?.items || []);
      setEvents(eventsRes?.items || []);
      setIsOfflinePreview(false);
    } catch {
      setClubs(BIT_JAIPUR_CLUBS_SEED);
      setEvents(BIT_JAIPUR_EVENTS_SEED);
      setIsOfflinePreview(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadDirectory();
    });
    fetchRooms()
      .then((res) => {
        if (!cancelled) setClassrooms(res?.rooms || []);
      })
      .catch(() => {
        if (!cancelled) {
          setClassrooms(
            Array.from({ length: 14 }, (_, i) => ({
              classroomId: `CR-${String(i + 1).padStart(2, '0')}`,
              displayName: `Classroom ${String(i + 1).padStart(2, '0')}`,
            }))
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loadDirectory, isSignedIn]);

  // Load individual club detail when selected
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.resolve();
      if (cancelled) return;
      if (!activeClubSlug) {
        setClubDetail(null);
        return;
      }
      setClubLoading(true);
      try {
        const data = await fetchClubDetail(activeClubSlug);
        if (!cancelled) setClubDetail(data);
      } catch {
        if (cancelled) return;
        const seedClub =
          clubs.find((c) => c.slug === activeClubSlug) ||
          BIT_JAIPUR_CLUBS_SEED.find((c) => c.slug === activeClubSlug);
        if (seedClub) {
          const clubEvs = events.filter((e) => e.clubSlug === seedClub.slug);
          setClubDetail({
            club: seedClub,
            upcoming: clubEvs,
            past: [],
            canCoordinate: canCoordinateClub(seedClub.slug),
          });
        }
      } finally {
        if (!cancelled) setClubLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeClubSlug, clubs, events, canCoordinateClub, isSignedIn]);

  const selectClub = (slug) => {
    setActiveClubSlug(slug);
    onSelectClubSlug?.(slug);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openEventModal = (ev) => {
    setActiveEvent(ev);
    onSelectEventId?.(ev?.publicId || null);
  };

  const handleToggleFollow = async (club) => {
    if (!isSignedIn) {
      openAuthModal({ tab: 'signin' });
      onNotify?.('Sign in with your @bitmesra.ac.in email to follow clubs.');
      return;
    }
    const nextFollow = !club.isFollowing;
    // Optimistic update
    setClubs((prev) =>
      prev.map((c) =>
        c.slug === club.slug
          ? { ...c, isFollowing: nextFollow, followerCount: Math.max(0, (c.followerCount || 0) + (nextFollow ? 1 : -1)) }
          : c
      )
    );
    if (clubDetail?.club?.slug === club.slug) {
      setClubDetail((prev) =>
        prev
          ? {
              ...prev,
              club: {
                ...prev.club,
                isFollowing: nextFollow,
                followerCount: Math.max(0, (prev.club.followerCount || 0) + (nextFollow ? 1 : -1)),
              },
            }
          : prev
      );
    }

    try {
      if (nextFollow) {
        await followClub(club.slug);
        onNotify?.(`Following ${club.name}`);
      } else {
        await unfollowClub(club.slug);
        onNotify?.(`Unfollowed ${club.name}`);
      }
      refreshMe?.();
    } catch {
      onNotify?.(nextFollow ? `Following ${club.name} (preview)` : `Unfollowed ${club.name} (preview)`);
    }
  };

  const openNewEventSheet = (editEv = null) => {
    setEvError('');
    setEditingEvent(editEv);
    if (editEv) {
      setEvTitle(editEv.title || '');
      setEvDate(formatDateYmdIst(editEv.startsAt));
      setEvStartTime(formatTimeHmIst(editEv.startsAt) || '17:00');
      setEvEndTime(formatTimeHmIst(editEv.endsAt) || '');
      setEvClassroomId(editEv.classroomId || '');
      setEvVenueText(editEv.venue || '');
      setEvAudience(editEv.audience || 'all');
      setEvRegUrl(editEv.registrationUrl || '');
      setEvBodyMd(editEv.bodyMd || '');
      setEvPosterMediaId(null);
      setEvPosterUrl(editEv.posterUrl || null);
    } else {
      const tomorrow = new Date(Date.now() + 86_400_000);
      setEvTitle('');
      setEvDate(formatDateYmdIst(tomorrow.toISOString()));
      setEvStartTime('17:00');
      setEvEndTime('18:30');
      setEvClassroomId('');
      setEvVenueText('');
      setEvAudience('all');
      setEvRegUrl('');
      setEvBodyMd('');
      setEvPosterMediaId(null);
      setEvPosterUrl(null);
    }
    setEventSheetOpen(true);
  };

  const handlePosterUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEvError('');
    setEvUploading(true);
    try {
      const res = await uploadMedia(file, 'event_poster');
      setEvPosterMediaId(res.media.publicId);
      setEvPosterUrl(res.media.url);
      onNotify?.('Poster uploaded (EXIF stripped, WebP optimized)');
    } catch (err) {
      setEvError(err.message || 'Poster upload failed (max 5 MB JPG/PNG/WebP).');
    } finally {
      setEvUploading(false);
    }
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    setEvError('');
    const venueFinal = evVenueText.trim() || (evClassroomId ? `${evClassroomId} · Academic Block` : '');
    if (!evTitle.trim() || !evDate || !evStartTime || !venueFinal || !evBodyMd.trim()) {
      setEvError('Please fill in title, date, start time, venue, and description.');
      return;
    }
    const startsAt = `${evDate}T${evStartTime}:00+05:30`;
    const endsAt = evEndTime ? `${evDate}T${evEndTime}:00+05:30` : null;
    const payload = {
      title: evTitle.trim(),
      bodyMd: evBodyMd.trim(),
      startsAt,
      endsAt,
      venue: venueFinal,
      classroomId: evClassroomId || null,
      posterMediaId: evPosterMediaId || null,
      posterUrl: evPosterUrl || null,
      registrationUrl: evRegUrl.trim() || null,
      audience: evAudience,
    };

    setEvSubmitting(true);
    try {
      if (editingEvent) {
        await patchClubEvent(editingEvent.publicId, payload);
        onNotify?.('Event updated');
      } else {
        const targetSlug = activeClubSlug;
        await createClubEvent(targetSlug, payload);
        onNotify?.('Event published');
      }
      setEventSheetOpen(false);
      setActiveEvent(null);
      await loadDirectory();
      if (activeClubSlug) {
        const fresh = await fetchClubDetail(activeClubSlug);
        setClubDetail(fresh);
      }
    } catch (err) {
      setEvError(err.message || 'Could not save event.');
    } finally {
      setEvSubmitting(false);
    }
  };

  const handleCancelEvent = async (ev) => {
    try {
      await patchClubEvent(ev.publicId, { status: 'cancelled' });
      onNotify?.('Event marked as cancelled.');
      setActiveEvent(null);
      await loadDirectory();
      if (activeClubSlug) {
        const fresh = await fetchClubDetail(activeClubSlug);
        setClubDetail(fresh);
      }
    } catch (err) {
      onNotify?.(err.message || 'Could not cancel event.');
    }
  };

  // System 1 "This Week" strip (up to 3 upcoming events)
  const thisWeekEvents = useMemo(() => {
    return events
      .filter((e) => e.status === 'published' && Date.parse(e.startsAt) >= nowTimestamp - 3_600_000)
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
      .slice(0, 3);
  }, [events, nowTimestamp]);

  const visibleClubs = useMemo(() => {
    if (categoryFilter === 'all') return clubs;
    return clubs.filter((c) => c.category === categoryFilter);
  }, [clubs, categoryFilter]);

  // Calendar computed cells
  const calendarFilteredEvents = useMemo(() => {
    return events.filter((ev) => calClubFilter === 'all' || ev.clubSlug === calClubFilter);
  }, [events, calClubFilter]);

  const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
  const monthEvents = useMemo(
    () => calendarFilteredEvents.filter((ev) => formatDateYmdIst(ev.startsAt).startsWith(monthPrefix)),
    [calendarFilteredEvents, monthPrefix]
  );

  const selectedDayEvents = useMemo(
    () => calendarFilteredEvents.filter((ev) => formatDateYmdIst(ev.startsAt) === selectedDateStr),
    [calendarFilteredEvents, selectedDateStr]
  );

  const changeMonth = (delta) => {
    let m = calMonth + delta;
    let y = calYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setCalMonth(m);
    setCalYear(y);
    const nextPrefix = `${y}-${String(m + 1).padStart(2, '0')}`;
    const firstMatch = calendarFilteredEvents.find((ev) => formatDateYmdIst(ev.startsAt).startsWith(nextPrefix));
    setSelectedDateStr(firstMatch ? formatDateYmdIst(firstMatch.startsAt) : `${nextPrefix}-01`);
  };

  const firstDayIdx = new Date(calYear, calMonth, 1).getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

  return (
    <div className="ph-page" id="clubs-page">
      {headerSlot}

      <main className="ph-wrap">
        {activeClubSlug && clubDetail ? (
          /* ================= CLUB DETAIL VIEW (/#/clubs/:slug) ================= */
          <div className="clubs-detail-view">
            <button type="button" className="ph-back-link" onClick={() => selectClub(null)}>
              &larr; All BIT Jaipur Clubs
            </button>

            <section className={`club-hero-banner theme-${clubDetail.club.themeVariant || 'rose-petal'}`}>
              <div className="club-hero-copy">
                <div className="club-hero-pills">
                  <span className="ph-pill">{clubDetail.club.category}</span>
                  <span className="ph-pill plain mono">
                    {clubDetail.club.followerCount} {clubDetail.club.followerCount === 1 ? 'follower' : 'followers'}
                  </span>
                  {clubDetail.club.instagram && (
                    <span className="ph-pill plain mono">{clubDetail.club.instagram}</span>
                  )}
                </div>
                <h1 className="ph-title" style={{ marginTop: '10px' }}>{clubDetail.club.name}</h1>
                <p className="club-hero-tagline">{clubDetail.club.tagline}</p>
                <p className="club-hero-desc">{clubDetail.club.shortDesc}</p>

                <div className="club-hero-actions">
                  <button
                    type="button"
                    className={`ph-btn-primary ${clubDetail.club.isFollowing ? 'is-following' : ''}`}
                    onClick={() => handleToggleFollow(clubDetail.club)}
                  >
                    {clubDetail.club.isFollowing ? '✓ Following Club' : '+ Follow Club'}
                  </button>

                  {clubDetail.canCoordinate ? (
                    <button type="button" className="ph-btn-secondary" onClick={() => openNewEventSheet(null)}>
                      + Post New Event
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ph-btn-secondary"
                      onClick={() => {
                        if (!isSignedIn) {
                          openAuthModal({ tab: 'signin' });
                        } else {
                          openAuthModal({ tab: 'verify', clubSlug: clubDetail.club.slug });
                        }
                      }}
                    >
                      I coordinate this club
                    </button>
                  )}
                </div>
              </div>
              <ClubArtwork slug={clubDetail.club.slug} />
            </section>

            <div className="club-detail-grid">
              <div className="club-detail-main">
                <section className="prospero-card">
                  <div className="prospero-card-head">
                    <h2>Upcoming Events</h2>
                    <span className="ph-pill plain mono">{clubDetail.upcoming.length} scheduled</span>
                  </div>
                  {clubLoading ? (
                    <div className="ph-muted">Loading events...</div>
                  ) : clubDetail.upcoming.length === 0 ? (
                    <div className="prospero-empty">
                      <strong>No upcoming events scheduled yet</strong>
                      <p className="ph-muted">Follow {clubDetail.club.name} to see new workshops, talks, and meetups as soon as coordinators post them.</p>
                    </div>
                  ) : (
                    <div className="club-events-stack">
                      {clubDetail.upcoming.map((ev) => (
                        <article key={ev.publicId} className="club-event-row">
                          <div className="club-event-row-body">
                            <div className="club-event-meta-row">
                              <span className="ph-pill mono">{formatEventDate(ev.startsAt)}</span>
                              {ev.status === 'cancelled' && <span className="status-tag status-rejected">Cancelled</span>}
                              {ev.audience !== 'all' && <span className="ph-pill plain">{ev.audience.replace('_', ' ')}</span>}
                            </div>
                            <h3>{ev.title}</h3>
                            <p className="ph-muted">{ev.venue}</p>
                          </div>
                          <div className="club-event-row-actions">
                            <button type="button" className="ph-btn-secondary" onClick={() => openEventModal(ev)}>
                              Details &rarr;
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                {clubDetail.past.length > 0 && (
                  <section className="prospero-card" style={{ marginTop: '18px' }}>
                    <div className="prospero-card-head">
                      <h2>Past Events</h2>
                      <span className="ph-pill plain mono">{clubDetail.past.length}</span>
                    </div>
                    <div className="club-events-stack">
                      {clubDetail.past.map((ev) => (
                        <article key={ev.publicId} className="club-event-row is-past">
                          <div className="club-event-row-body">
                            <span className="ph-pill plain mono">{formatEventDate(ev.startsAt)}</span>
                            <h3>{ev.title}</h3>
                            <p className="ph-muted">{ev.venue}</p>
                          </div>
                          <button type="button" className="ph-btn-quiet" onClick={() => openEventModal(ev)}>
                            View
                          </button>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              <aside className="club-detail-aside">
                <section className="prospero-card">
                  <h3>About {clubDetail.club.name}</h3>
                  <SafeMarkdown text={clubDetail.club.aboutMd} />
                  {Array.isArray(clubDetail.club.highlights) && clubDetail.club.highlights.length > 0 && (
                    <div className="club-highlights-wrap">
                      {clubDetail.club.highlights.map((h) => (
                        <span key={h} className="ph-pill plain">{h}</span>
                      ))}
                    </div>
                  )}
                  {clubDetail.club.contactEmail && (
                    <div className="club-contact-foot">
                      <span className="ph-muted">Contact</span>
                      <a href={`mailto:${clubDetail.club.contactEmail}`} className="mono">
                        {clubDetail.club.contactEmail}
                      </a>
                    </div>
                  )}
                </section>
              </aside>
            </div>
          </div>
        ) : (
          /* ================= CLUBS DIRECTORY & CALENDAR VIEW (/#/clubs) ================= */
          <>
            <div className="clubs-header-row">
              <div>
                <button type="button" className="ph-back-link" onClick={onBack}>
                  &larr; Home
                </button>
                <h1 className="ph-title">Clubs &amp; Events</h1>
                <p className="ph-sub">
                  {clubs.length} BIT Jaipur clubs · upcoming events and monthly schedule
                  {isOfflinePreview ? ' (offline preview)' : ''}
                </p>
              </div>

              <div className="prospero-segmented" role="tablist" aria-label="Clubs view switcher">
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'clubs'}
                  className={`prospero-seg-btn ${viewMode === 'clubs' ? 'active' : ''}`}
                  onClick={() => setViewMode('clubs')}
                >
                  Clubs View
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'calendar'}
                  className={`prospero-seg-btn ${viewMode === 'calendar' ? 'active' : ''}`}
                  onClick={() => setViewMode('calendar')}
                >
                  Calendar View
                </button>
              </div>
            </div>

            {/* System 1: Upcoming Strip (horizontal snap-scroll on mobile so Clubs appear above the fold) */}
            {thisWeekEvents.length > 0 && (
              <section className="clubs-this-week" aria-label="Upcoming campus events">
                <div className="clubs-strip-head">
                  <h2>Upcoming</h2>
                  <button type="button" className="ph-btn-quiet" onClick={() => setViewMode('calendar')}>
                    Calendar &rarr;
                  </button>
                </div>
                <div className="clubs-strip-grid">
                  {thisWeekEvents.map((ev) => (
                    <button
                      key={ev.publicId}
                      type="button"
                      className="clubs-strip-card"
                      onClick={() => openEventModal(ev)}
                    >
                      <div className="clubs-strip-meta">
                        <span className="clubs-strip-club">{ev.clubName}</span>
                        <span className="mono ph-muted clubs-strip-time">{formatEventDate(ev.startsAt)}</span>
                      </div>
                      <strong className="clubs-strip-title">{ev.title}</strong>
                      <span className="ph-muted clubs-strip-venue">{ev.venue}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {viewMode === 'clubs' ? (
              <section aria-label="BIT Jaipur Clubs Directory">
                <div className="clubs-filter-bar">
                  {CATEGORY_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`ph-filter-pill ${categoryFilter === f.id ? 'active' : ''}`}
                      onClick={() => setCategoryFilter(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {loading ? (
                  <div className="prospero-skeleton-grid">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="prospero-skeleton-card" />
                    ))}
                  </div>
                ) : (
                  <div className="bento-grid">
                    {visibleClubs.map((club, idx) => {
                      const spanClass = BENTO_SPANS[idx % BENTO_SPANS.length];
                      const themeVariant = club.themeVariant || 'rose-petal';
                      const isDarkCard = themeVariant === 'dark-indigo' || themeVariant === 'cosmic-plum';
                      return (
                        <article
                          key={club.slug}
                          className={`bento-card ${spanClass} theme-${themeVariant}`}
                        >
                          <div className="bento-inner">
                            <div className="bento-copy">
                              <div>
                                <div className="bento-meta-line mono">
                                  <span>
                                    {club.followerCount} {club.followerCount === 1 ? 'follower' : 'followers'}
                                  </span>
                                  {club.upcomingCount > 0 && (
                                    <>
                                      <span aria-hidden="true">&middot;</span>
                                      <span className="bento-meta-accent">{club.upcomingCount} upcoming</span>
                                    </>
                                  )}
                                </div>
                                <h2 className="bento-title">{club.name}</h2>
                                <p className="bento-tagline">{club.tagline}</p>
                                <p className="bento-sub">{club.shortDesc}</p>
                              </div>

                              <div className="bento-actions">
                                <button
                                  type="button"
                                  className={isDarkCard ? 'ph-btn-primary' : 'ph-btn-dark'}
                                  onClick={() => selectClub(club.slug)}
                                >
                                  Open Club &rarr;
                                </button>
                                <button
                                  type="button"
                                  className={`ph-btn-quiet ${isDarkCard ? 'on-dark' : ''}`}
                                  onClick={() => handleToggleFollow(club)}
                                >
                                  {club.isFollowing ? '✓ Following' : '+ Follow'}
                                </button>
                              </div>
                            </div>
                            <ClubArtwork slug={club.slug} />
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            ) : (
              /* CALENDAR VIEW */
              <section className="calendar-shell" aria-label="Campus Events Calendar">
                <article className="prospero-card calendar-card">
                  <div className="calendar-toolbar">
                    <div className="month-nav">
                      <button type="button" className="month-btn" onClick={() => changeMonth(-1)} aria-label="Previous month">
                        &lsaquo;
                      </button>
                      <h2 className="calendar-month-title">{MONTH_NAMES[calMonth]} {calYear}</h2>
                      <button type="button" className="month-btn" onClick={() => changeMonth(1)} aria-label="Next month">
                        &rsaquo;
                      </button>
                    </div>

                    <select
                      className="prospero-select"
                      aria-label="Filter calendar by club"
                      value={calClubFilter}
                      onChange={(e) => setCalClubFilter(e.target.value)}
                    >
                      <option value="all">All 10 Clubs</option>
                      {clubs.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="weekdays-row" aria-hidden="true">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                      <div key={d} className="weekday-lbl">{d}</div>
                    ))}
                  </div>

                  <div className="days-grid">
                    {Array.from({ length: firstDayIdx }).map((_, i) => (
                      <div key={`empty-${i}`} className="day-cell empty" />
                    ))}
                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dayNum) => {
                      const dateStr = `${monthPrefix}-${String(dayNum).padStart(2, '0')}`;
                      const dayEvents = monthEvents.filter((ev) => formatDateYmdIst(ev.startsAt) === dateStr);
                      const isSelected = dateStr === selectedDateStr;
                      return (
                        <button
                          key={dateStr}
                          type="button"
                          className={`day-cell ${dayEvents.length ? 'has-events' : ''} ${isSelected ? 'selected' : ''}`}
                          onClick={() => setSelectedDateStr(dateStr)}
                        >
                          <span className="tabular">{dayNum}</span>
                          {dayEvents.length > 0 && (
                            <span className="event-dots">
                              {dayEvents.slice(0, 3).map((e) => (
                                <span key={e.publicId} className="event-dot" />
                              ))}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="calendar-footer-meta">
                    <strong>{monthEvents.length} {monthEvents.length === 1 ? 'Event' : 'Events'} in {MONTH_NAMES[calMonth]}</strong>
                    <span className="ph-muted">Select any highlighted date to inspect details</span>
                  </div>
                </article>

                <aside className="prospero-card date-events-popup" aria-live="polite">
                  <div className="date-popup-head">
                    <div>
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 700 }}>
                        Selected Date
                      </span>
                      <h3>
                        {new Date(`${selectedDateStr}T12:00:00+05:30`).toLocaleDateString('en-IN', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </h3>
                    </div>
                    <span className="ph-pill plain">{selectedDayEvents.length} scheduled</span>
                  </div>

                  {selectedDayEvents.length === 0 ? (
                    <div className="prospero-empty">
                      <p className="ph-muted">No campus events scheduled on this date for the selected filter.</p>
                    </div>
                  ) : (
                    <div className="club-events-stack">
                      {selectedDayEvents.map((ev) => (
                        <div key={ev.publicId} className="event-item-card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                            <span className="ph-pill">{ev.clubName}</span>
                            <span className="mono ph-muted" style={{ fontSize: '0.76rem' }}>{formatEventDate(ev.startsAt)}</span>
                          </div>
                          <h4>{ev.title}</h4>
                          <p className="ph-muted" style={{ fontSize: '0.84rem' }}>{ev.venue}</p>
                          <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                            <button type="button" className="ph-btn-secondary" onClick={() => openEventModal(ev)}>
                              View Details &rarr;
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </aside>
              </section>
            )}
          </>
        )}
      </main>

      {/* ================= EVENT DETAIL MODAL ================= */}
      {activeEvent && (
        <div
          className="prospero-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activeEvent.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) openEventModal(null);
          }}
        >
          <div className="prospero-modal-card">
            <div className="prospero-modal-head">
              <div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="ph-pill"
                    onClick={() => {
                      const slug = activeEvent.clubSlug;
                      openEventModal(null);
                      selectClub(slug);
                    }}
                  >
                    {activeEvent.clubName}
                  </button>
                  {activeEvent.status === 'cancelled' && <span className="status-tag status-rejected">Cancelled</span>}
                </div>
                <h2 className="prospero-modal-title">{activeEvent.title}</h2>
              </div>
              <button type="button" className="prospero-modal-close" onClick={() => openEventModal(null)} aria-label="Close">
                &times;
              </button>
            </div>

            {activeEvent.posterUrl && (
              <img src={activeEvent.posterUrl} alt={activeEvent.title} className="event-detail-poster" />
            )}

            <div className="event-detail-meta">
              <div>
                <span className="ph-muted">Starts</span>
                <strong>{formatEventDate(activeEvent.startsAt)}</strong>
              </div>
              {activeEvent.endsAt && (
                <div>
                  <span className="ph-muted">Ends</span>
                  <strong>{formatEventDate(activeEvent.endsAt)}</strong>
                </div>
              )}
              <div>
                <span className="ph-muted">Venue</span>
                <strong>{activeEvent.venue}</strong>
              </div>
              <div>
                <span className="ph-muted">Audience</span>
                <strong style={{ textTransform: 'capitalize' }}>{(activeEvent.audience || 'all').replace('_', ' ')}</strong>
              </div>
            </div>

            <div style={{ margin: '14px 0' }}>
              <SafeMarkdown text={activeEvent.bodyMd} />
            </div>

            <div className="event-detail-actions">
              <button
                type="button"
                className="ph-btn-primary"
                onClick={() => {
                  downloadEventIcs(activeEvent);
                  onNotify?.('Downloaded .ics calendar invite');
                }}
              >
                Add to Calendar (.ics)
              </button>

              {activeEvent.registrationUrl && activeEvent.registrationUrl.startsWith('https://') && (
                <a
                  href={activeEvent.registrationUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="ph-btn-secondary"
                >
                  Register Externally &nearr;
                </a>
              )}

              {canCoordinateClub(activeEvent.clubSlug) && activeEvent.status !== 'cancelled' && (
                <>
                  <button
                    type="button"
                    className="ph-btn-quiet"
                    onClick={() => {
                      const ev = activeEvent;
                      setActiveClubSlug(ev.clubSlug);
                      openEventModal(null);
                      openNewEventSheet(ev);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="ph-btn-quiet danger"
                    onClick={() => handleCancelEvent(activeEvent)}
                  >
                    Cancel Event
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= COORDINATOR NEW / EDIT EVENT SHEET ================= */}
      {eventSheetOpen && (
        <div
          className="prospero-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={editingEvent ? 'Edit club event' : 'Post new club event'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEventSheetOpen(false);
          }}
        >
          <div className="prospero-modal-card">
            <div className="prospero-modal-head">
              <div>
                <span className="ph-pill">Verified Coordinator</span>
                <h2 className="prospero-modal-title">
                  {editingEvent ? 'Edit Event' : `Post Event · ${clubDetail?.club?.name || activeClubSlug}`}
                </h2>
              </div>
              <button type="button" className="prospero-modal-close" onClick={() => setEventSheetOpen(false)} aria-label="Close">
                &times;
              </button>
            </div>

            {evError && <div className="prospero-alert error">{evError}</div>}

            <form onSubmit={handleSaveEvent} className="prospero-form">
              <label className="prospero-field">
                <span>Event Title</span>
                <input
                  type="text"
                  maxLength={120}
                  placeholder="e.g. Build with AI Workshop"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  required
                />
              </label>

              <div className="prospero-form-row">
                <label className="prospero-field">
                  <span>Date</span>
                  <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} required />
                </label>
                <label className="prospero-field">
                  <span>Start (IST)</span>
                  <input type="time" value={evStartTime} onChange={(e) => setEvStartTime(e.target.value)} required />
                </label>
                <label className="prospero-field">
                  <span>End (IST)</span>
                  <input type="time" value={evEndTime} onChange={(e) => setEvEndTime(e.target.value)} />
                </label>
              </div>

              <div className="prospero-form-row">
                <label className="prospero-field">
                  <span>Classroom Picker (M3)</span>
                  <select
                    value={evClassroomId}
                    onChange={(e) => {
                      setEvClassroomId(e.target.value);
                      if (e.target.value && !evVenueText) {
                        setEvVenueText(`${e.target.value} · Academic Block`);
                      }
                    }}
                  >
                    <option value="">Custom campus venue</option>
                    {classrooms.map((rm) => (
                      <option key={rm.classroomId} value={rm.classroomId}>
                        {rm.classroomId} ({rm.displayName})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="prospero-field">
                  <span>Venue Display Text</span>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="e.g. CR-04 or RIC Auditorium"
                    value={evVenueText}
                    onChange={(e) => setEvVenueText(e.target.value)}
                    required
                  />
                </label>
              </div>

              <div className="prospero-form-row">
                <label className="prospero-field">
                  <span>Audience</span>
                  <select value={evAudience} onChange={(e) => setEvAudience(e.target.value)}>
                    <option value="all">All students</option>
                    <option value="first_year">First year</option>
                    <option value="second_year">Second year</option>
                  </select>
                </label>

                <label className="prospero-field">
                  <span>Registration Link (https:// optional)</span>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={evRegUrl}
                    onChange={(e) => setEvRegUrl(e.target.value)}
                  />
                </label>
              </div>

              <label className="prospero-field">
                <span>Event Details (Markdown bullets supported)</span>
                <textarea
                  rows={4}
                  maxLength={5000}
                  placeholder="Share agenda, prerequisites, and speaker info..."
                  value={evBodyMd}
                  onChange={(e) => setEvBodyMd(e.target.value)}
                  required
                />
              </label>

              <label className="prospero-field">
                <span>Event Poster (Optional · JPG/PNG/WebP up to 5 MB)</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePosterUpload} disabled={evUploading} />
                {evUploading && <small className="ph-muted">Optimizing image & stripping EXIF...</small>}
                {evPosterUrl && <img src={evPosterUrl} alt="Poster preview" className="upload-mini-preview" />}
              </label>

              <button type="submit" className="ph-btn-primary" disabled={evSubmitting || evUploading}>
                {evSubmitting ? 'Publishing...' : editingEvent ? 'Save Changes →' : 'Publish Event Immediately →'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default ClubsHub;
