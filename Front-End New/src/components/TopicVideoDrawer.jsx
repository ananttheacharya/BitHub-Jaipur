import { useState, useEffect, useCallback } from 'react';
import { fetchModuleV2, markTopicDone, unmarkTopicDone } from '../services/prosperoApi';
import { useProsperoAuth } from '../services/authContext';

const LOCAL_PROGRESS_KEY = 'bithub.topicProgress.v1';

// Built-in curated fallback lectures (Option 1 & Option 2) matching M8 curation rules (<30 min, distinct channels)
const CURATED_FALLBACK_VIDEOS = {
  'MA24101:1': [
    { option: 1, title: 'Infinite Series, Ratio & Root Convergence Tests', channel: 'Dr. Gajendra Purohit', durationSec: 1260, youtubeId: 'L4M6b-J3K8Y', lang: 'hi' },
    { option: 2, title: 'Convergence Tests for Series — Intuition', channel: 'Professor Leonard', durationSec: 1580, youtubeId: 'B8G8fK2wX9E', lang: 'en' },
  ],
  'MA24101:2': [
    { option: 1, title: 'Eigenvalues & Eigenvectors — Geometric Intuition', channel: '3Blue1Brown', durationSec: 1035, youtubeId: 'PFDu9oVAE-g', lang: 'en' },
  ],
  'CS24101:1': [
    { option: 1, title: 'C Programming Basics, Memory & Control Flow', channel: 'Neso Academy', durationSec: 1410, youtubeId: 'rLf3jnHxSmU', lang: 'en' },
  ],
  'CS24201:1': [
    { option: 1, title: 'Time & Space Complexity — Big-O Made Simple', channel: 'Abdul Bari', durationSec: 1320, youtubeId: '0IAPZzGSbME', lang: 'en' },
  ],
  'CS24201:2': [
    { option: 1, title: 'Infix to Postfix & Stack Applications', channel: "Jenny's Lectures", durationSec: 1180, youtubeId: 'vq-nUF0G4fI', lang: 'mixed' },
  ],
  'EC24203:1': [
    { option: 1, title: 'Karnaugh Maps (K-Map) 3 & 4 Variable Minimization', channel: 'Neso Academy', durationSec: 1140, youtubeId: 'FPrcIQTjTr0', lang: 'en' },
  ],
  'AI24201:1': [
    { option: 1, title: 'A* Search Algorithm & Admissible Heuristics', channel: 'Gate Smashers', durationSec: 1090, youtubeId: 'tvAh0JZF2YE', lang: 'hi' },
  ],
};

function formatDuration(sec) {
  if (!sec) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function loadLocalDoneSet() {
  try {
    const raw = localStorage.getItem(LOCAL_PROGRESS_KEY);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

function saveLocalDoneSet(set) {
  try {
    localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify([...set]));
  } catch {
    // ignore storage errors
  }
}

/**
 * M7/M8 Per-Module Syllabus Topics + Curated Video Drawer
 * - Zero YouTube iframes exist in DOM until student clicks Play on a thumbnail
 * - At most 2 curated options per topic, only 1 player open at a time
 * - Quiet per-topic "Done" checkbox synced to /v2/me/progress when signed in (no gamification)
 */
function TopicVideoDrawer({ subjectCode, moduleNumber, topics = [] }) {
  const { isSignedIn } = useProsperoAuth();
  const [apiTopics, setApiTopics] = useState(null);
  const [doneSet, setDoneSet] = useState(() => loadLocalDoneSet());

  // Only one topic drawer & one iframe active at a time
  const [openTopicId, setOpenTopicId] = useState(null);
  const [activeOption, setActiveOption] = useState(1);
  const [playingYoutubeId, setPlayingYoutubeId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchModuleV2(subjectCode, moduleNumber)
      .then((data) => {
        if (cancelled || !data?.topics) return;
        setApiTopics(data.topics);
        if (isSignedIn) {
          setDoneSet((prev) => {
            const next = new Set(prev);
            data.topics.forEach((t) => {
              if (t.completed) next.add(t.id);
            });
            return next;
          });
        }
      })
      .catch(() => {
        if (!cancelled) setApiTopics(null);
      });
    return () => {
      cancelled = true;
    };
  }, [subjectCode, moduleNumber, isSignedIn]);

  const toggleDone = useCallback(
    async (topicId) => {
      const nextDone = !doneSet.has(topicId);
      setDoneSet((prev) => {
        const copy = new Set(prev);
        if (nextDone) copy.add(topicId);
        else copy.delete(topicId);
        saveLocalDoneSet(copy);
        return copy;
      });
      if (isSignedIn) {
        try {
          if (nextDone) await markTopicDone(topicId);
          else await unmarkTopicDone(topicId);
        } catch {
          // keep local optimistic state
        }
      }
    },
    [doneSet, isSignedIn]
  );

  const normalizedTopics = topics.map((title, idx) => {
    const id = `${subjectCode}:${moduleNumber}:${idx}`;
    const apiMatch = apiTopics?.find((t) => t.id === id);
    const fallbackVids = idx === 0 ? CURATED_FALLBACK_VIDEOS[`${subjectCode}:${moduleNumber}`] || [] : [];
    const videos = (apiMatch?.videos && apiMatch.videos.length > 0 ? apiMatch.videos : fallbackVids).slice(0, 2);
    return {
      id,
      title,
      videos,
      done: doneSet.has(id),
    };
  });

  const completedCount = normalizedTopics.filter((t) => t.done).length;

  return (
    <div className="sp-topic-drawer-list">
      <div className="sp-topic-progress-head">
        <span className="ph-muted" style={{ fontSize: '0.8rem' }}>
          Completed {completedCount} / {normalizedTopics.length} topics
        </span>
      </div>
      <ul className="sp-topics-list">
        {normalizedTopics.map((topic) => {
          const isOpen = openTopicId === topic.id;
          const selectedVid =
            topic.videos.find((v) => v.option === activeOption) || topic.videos[0] || null;
          const isPlaying = isOpen && selectedVid && playingYoutubeId === selectedVid.youtubeId;

          return (
            <li key={topic.id} className={`sp-topic-item ${topic.done ? 'is-done' : ''}`}>
              <div className="sp-topic-row">
                <label className="sp-topic-check-label">
                  <input
                    type="checkbox"
                    checked={topic.done}
                    onChange={() => toggleDone(topic.id)}
                    aria-label={`Mark ${topic.title} done`}
                  />
                  <span>{topic.title}</span>
                </label>

                {topic.videos.length > 0 && (
                  <button
                    type="button"
                    className={`sp-watch-pill ${isOpen ? 'is-open' : ''}`}
                    onClick={() => {
                      if (isOpen) {
                        setOpenTopicId(null);
                        setPlayingYoutubeId(null);
                      } else {
                        setOpenTopicId(topic.id);
                        setActiveOption(topic.videos[0].option || 1);
                        setPlayingYoutubeId(null);
                      }
                    }}
                  >
                    {isOpen ? 'Hide' : `Watch · ${topic.videos.length}`}
                  </button>
                )}
              </div>

              {isOpen && selectedVid && (
                <div className="sp-video-drawer">
                  {topic.videos.length > 1 && (
                    <div className="sp-video-options">
                      {topic.videos.map((v) => (
                        <button
                          key={v.option}
                          type="button"
                          className={`ph-filter-pill ${selectedVid.youtubeId === v.youtubeId ? 'active' : ''}`}
                          onClick={() => {
                            setActiveOption(v.option);
                            setPlayingYoutubeId(null);
                          }}
                        >
                          Option {v.option} · {v.channel} ({formatDuration(v.durationSec)})
                          {v.lang ? ` · ${v.lang.toUpperCase()}` : ''}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="sp-video-stage">
                    {isPlaying ? (
                      <iframe
                        className="sp-video-iframe"
                        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(selectedVid.youtubeId)}?rel=0&modestbranding=1`}
                        title={selectedVid.title}
                        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                        loading="lazy"
                      />
                    ) : (
                      <button
                        type="button"
                        className="sp-video-thumb-btn"
                        onClick={() => setPlayingYoutubeId(selectedVid.youtubeId)}
                        aria-label={`Play ${selectedVid.title}`}
                      >
                        <img
                          src={`https://i.ytimg.com/vi/${selectedVid.youtubeId}/hqdefault.jpg`}
                          alt={selectedVid.title}
                          loading="lazy"
                        />
                        <span className="sp-video-play-badge" aria-hidden="true">&#9654; Play</span>
                      </button>
                    )}
                  </div>

                  <div className="sp-video-meta">
                    <strong>{selectedVid.title}</strong>
                    <span className="ph-muted">
                      {selectedVid.channel}
                      {selectedVid.durationSec ? ` · ${formatDuration(selectedVid.durationSec)}` : ''}
                      {selectedVid.lang ? ` · ${selectedVid.lang.toUpperCase()}` : ''}
                    </span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default TopicVideoDrawer;
