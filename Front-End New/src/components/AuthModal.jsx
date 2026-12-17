import { useState, useEffect, useRef } from 'react';
import { SignIn } from '@clerk/clerk-react';
import { INSTITUTE_EMAIL_RE } from '../config';
import { useProsperoAuth } from '../services/authContext';
import {
  createRoleRequest,
  updateNotificationPrefs,
  withdrawRoleRequest,
} from '../services/prosperoApi';
import { BIT_JAIPUR_CLUBS_SEED } from '../data/clubsAndLfSeed';

const QA_PERSONAS = [
  { label: 'Student (Riya)', email: 'student@bitmesra.ac.in', desc: 'Follow clubs, post L&F, request verification' },
  { label: 'Coordinator (GDG & IZAR)', email: 'coordinator@bitmesra.ac.in', desc: 'Publish & edit events for GDG and IZAR' },
  { label: 'Faculty (Dr. JKC)', email: 'jkc.faculty@bitmesra.ac.in', desc: 'Manage faculty consent & away status' },
  { label: 'Organizer', email: 'organizer@bitmesra.ac.in', desc: 'Moderate clubs & Lost & Found' },
];

const DIGEST_OPTIONS = [
  { value: 'digest_weekly', label: 'Weekly digest (Mon 6 pm)' },
  { value: 'digest_daily', label: 'Daily digest (6 pm IST)' },
  { value: 'instant', label: 'Instant event alerts' },
  { value: 'off', label: 'Off (in-app feed only)' },
];

function AuthModalInner({ onNotify }) {
  const {
    isClerkMode,
    isSignedIn,
    user,
    roles,
    roleRequests,
    notificationPrefs,
    authError,
    refreshMe,
    signInDev,
    signOut,
    modalTab,
    modalClubSlug,
    closeAuthModal,
  } = useProsperoAuth();

  const [step, setStep] = useState('email'); // 'email' | 'otp'
  const [emailInput, setEmailInput] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [formErr, setFormErr] = useState('');
  const [resendSec, setResendSec] = useState(0);
  const otpRefs = useRef([]);

  // Account / Verification Request form state
  const [activeTab, setActiveTab] = useState(() => (modalTab === 'verify' ? 'verify' : 'account'));
  const [reqRole, setReqRole] = useState('coordinator');
  const [clubSlug, setClubSlug] = useState(() => modalClubSlug || 'gdg');
  const [position, setPosition] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [evidence, setEvidence] = useState('');
  const [facultyCode, setFacultyCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (resendSec <= 0) return undefined;
    const t = setTimeout(() => setResendSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSec]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeAuthModal]);

  const handleSendOtp = (e) => {
    e.preventDefault();
    const clean = emailInput.trim().toLowerCase();
    if (!INSTITUTE_EMAIL_RE.test(clean)) {
      setFormErr('Use your @bitmesra.ac.in email address.');
      return;
    }
    setFormErr('');
    setStep('otp');
    setResendSec(30);
    setOtpDigits(['', '', '', '', '', '']);
    setTimeout(() => otpRefs.current[0]?.focus(), 40);
  };

  const handleOtpChange = (idx, raw) => {
    const d = raw.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[idx] = d;
    setOtpDigits(next);
    setFormErr('');
    if (d && idx < 5) otpRefs.current[idx + 1]?.focus();
  };

  const handleOtpKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !otpDigits[idx] && idx > 0) {
      otpRefs.current[idx - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    pasted.split('').forEach((c, i) => {
      next[i] = c;
    });
    setOtpDigits(next);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleVerifyOtp = (e) => {
    e.preventDefault();
    const code = otpDigits.join('');
    if (code.length < 6) {
      setFormErr('Enter all 6 digits of your verification code.');
      return;
    }
    if (code !== '123456') {
      setFormErr('Invalid code. In QA mode without live Clerk keys, enter 123456.');
      return;
    }
    try {
      signInDev(emailInput);
      onNotify?.(`Signed in as ${emailInput.trim().toLowerCase()}`);
      closeAuthModal();
    } catch (err) {
      setFormErr(err.message);
    }
  };

  const handlePersonaLogin = (email) => {
    signInDev(email);
    onNotify?.(`Signed in as ${email}`);
    closeAuthModal();
  };

  const handlePrefChange = async (nextPref) => {
    try {
      await updateNotificationPrefs(nextPref);
      await refreshMe();
      onNotify?.('Email preference updated');
    } catch (err) {
      setFormErr(err.message || 'Could not update preference.');
    }
  };

  const handleSubmitRoleRequest = async (e) => {
    e.preventDefault();
    setFormErr('');
    setSubmitting(true);
    try {
      const payload =
        reqRole === 'coordinator'
          ? {
              role: 'coordinator',
              clubSlug,
              position: position.trim(),
              rollNo: rollNo.trim(),
              evidence: evidence.trim(),
            }
          : {
              role: 'faculty',
              facultyCode: facultyCode.trim().toUpperCase(),
              fullName: fullName.trim(),
              department: department.trim(),
            };
      await createRoleRequest(payload);
      await refreshMe();
      setPosition('');
      setEvidence('');
      setFacultyCode('');
      setFullName('');
      setDepartment('');
      onNotify?.('Verification request submitted to BitHub organizers!');
      setActiveTab('account');
    } catch (err) {
      setFormErr(err.message || 'Could not submit verification request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (id) => {
    try {
      await withdrawRoleRequest(id);
      await refreshMe();
      onNotify?.('Verification request withdrawn.');
    } catch (err) {
      setFormErr(err.message || 'Could not withdraw request.');
    }
  };

  return (
    <div
      className="prospero-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isSignedIn ? 'BitHub Account' : 'Sign in to BitHub'}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="prospero-modal-card auth-modal-card">
        <div className="prospero-modal-head">
          <div>
            <span className="ph-pill mono">{isSignedIn ? 'BIT Jaipur Account' : 'Institute Sign-In'}</span>
            <h2 className="prospero-modal-title">
              {isSignedIn ? user?.displayName || 'Your Account' : step === 'otp' ? 'Verify Your Email' : 'Sign in to BitHub'}
            </h2>
          </div>
          <button type="button" className="prospero-modal-close" onClick={closeAuthModal} aria-label="Close modal">
            &times;
          </button>
        </div>

        {authError && <div className="prospero-alert error">{authError}</div>}
        {formErr && <div className="prospero-alert error">{formErr}</div>}

        {!isSignedIn ? (
          isClerkMode ? (
            <div className="clerk-signin-wrap">
              <p className="ph-muted" style={{ marginBottom: '12px', fontSize: '0.88rem' }}>
                Sign in with your verified <strong>@bitmesra.ac.in</strong> institute email via Clerk OTP.
              </p>
              <SignIn routing="virtual" />
            </div>
          ) : step === 'email' ? (
            <div className="auth-modal-body">
              <p className="ph-muted" style={{ fontSize: '0.9rem' }}>
                Enter your <strong>@bitmesra.ac.in</strong> email to follow clubs, post Lost &amp; Found items, and sync topic progress.
              </p>

              <form onSubmit={handleSendOtp} className="prospero-form">
                <label className="prospero-field">
                  <span>Institute Email</span>
                  <input
                    type="email"
                    placeholder="yourname@bitmesra.ac.in"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    required
                    autoFocus
                  />
                </label>
                <button type="submit" className="ph-btn-primary">
                  Send 6-Digit Verification Code &rarr;
                </button>
              </form>

              <div className="auth-divider">
                <span>Quick QA Personas (Local Dev Mode)</span>
              </div>
              <div className="auth-personas-grid">
                {QA_PERSONAS.map((p) => (
                  <button
                    key={p.email}
                    type="button"
                    className="auth-persona-btn"
                    onClick={() => handlePersonaLogin(p.email)}
                  >
                    <strong>{p.label}</strong>
                    <span className="mono">{p.email}</span>
                    <small>{p.desc}</small>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={handleVerifyOtp} className="prospero-form auth-otp-form">
              <p className="ph-muted" style={{ fontSize: '0.9rem', textAlign: 'center' }}>
                Enter the 6-digit code sent to <strong>{emailInput}</strong>.
                <br />
                <small>QA preview code: <code className="mono">123456</code></small>
              </p>

              <div className="auth-otp-grid" onPaste={handleOtpPaste}>
                {otpDigits.map((digit, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      otpRefs.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    className="auth-otp-box"
                    aria-label={`Digit ${i + 1}`}
                    value={digit}
                    onChange={(e) => handleOtpChange(i, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  />
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                <button type="button" className="ph-btn-quiet" onClick={() => setStep('email')}>
                  &larr; Change email
                </button>
                <button
                  type="button"
                  className="ph-btn-quiet"
                  disabled={resendSec > 0}
                  onClick={() => {
                    setResendSec(30);
                    onNotify?.(`Verification code resent to ${emailInput}`);
                  }}
                >
                  {resendSec > 0 ? `Resend in 00:${String(resendSec).padStart(2, '0')}` : 'Resend Code'}
                </button>
              </div>

              <button type="submit" className="ph-btn-primary">
                Verify &amp; Sign In &rarr;
              </button>
            </form>
          )
        ) : (
          <div className="auth-modal-body">
            <div className="prospero-segmented" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'account'}
                className={`prospero-seg-btn ${activeTab === 'account' ? 'active' : ''}`}
                onClick={() => setActiveTab('account')}
              >
                Profile &amp; Roles
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'verify'}
                className={`prospero-seg-btn ${activeTab === 'verify' ? 'active' : ''}`}
                onClick={() => setActiveTab('verify')}
              >
                Request Verification
              </button>
            </div>

            {activeTab === 'account' ? (
              <div className="auth-account-panel">
                <div className="auth-info-row">
                  <span className="ph-muted">Verified Email</span>
                  <strong className="mono">{user?.email}</strong>
                </div>

                <div className="auth-info-block">
                  <span className="ph-muted">Active Roles</span>
                  <div className="auth-roles-wrap">
                    {roles.map((r) => (
                      <span key={r.id || r.role} className="ph-pill">
                        {r.role}
                        {r.clubSlug ? ` · ${r.clubSlug}` : ''}
                        {r.facultyCode ? ` · ${r.facultyCode}` : ''}
                      </span>
                    ))}
                  </div>
                </div>

                <label className="prospero-field">
                  <span>Club Event Email Digest</span>
                  <select
                    value={notificationPrefs?.clubEmail || 'digest_weekly'}
                    onChange={(e) => handlePrefChange(e.target.value)}
                  >
                    {DIGEST_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {roleRequests.length > 0 && (
                  <div className="auth-info-block">
                    <span className="ph-muted">Your Verification Requests</span>
                    <div className="auth-req-list">
                      {roleRequests.map((rr) => (
                        <div key={rr.publicId} className="auth-req-item">
                          <div>
                            <strong>
                              {rr.role === 'coordinator' ? `Coordinator · ${rr.clubName || rr.clubSlug}` : `Faculty · ${rr.facultyCode}`}
                            </strong>
                            <div className="ph-muted" style={{ fontSize: '0.8rem' }}>
                              Status: <span className={`status-tag status-${rr.status}`}>{rr.status}</span>
                              {rr.reviewNote ? ` — ${rr.reviewNote}` : ''}
                            </div>
                          </div>
                          {rr.status === 'pending' && (
                            <button type="button" className="ph-btn-quiet" onClick={() => handleWithdraw(rr.publicId)}>
                              Withdraw
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px' }}>
                  <button type="button" className="ph-btn-secondary" onClick={() => setActiveTab('verify')}>
                    Apply as Coordinator / Faculty
                  </button>
                  <button type="button" className="ph-btn-quiet danger" onClick={signOut}>
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitRoleRequest} className="prospero-form">
                <p className="ph-muted" style={{ fontSize: '0.86rem' }}>
                  One-time identity verification by BitHub organizers. Once approved, club coordinators publish events immediately with no per-event queue.
                </p>
                <div className="prospero-segmented">
                  <button
                    type="button"
                    className={`prospero-seg-btn ${reqRole === 'coordinator' ? 'active' : ''}`}
                    onClick={() => setReqRole('coordinator')}
                  >
                    Club Coordinator
                  </button>
                  <button
                    type="button"
                    className={`prospero-seg-btn ${reqRole === 'faculty' ? 'active' : ''}`}
                    onClick={() => setReqRole('faculty')}
                  >
                    BIT Jaipur Faculty
                  </button>
                </div>

                {reqRole === 'coordinator' ? (
                  <>
                    <label className="prospero-field">
                      <span>Club</span>
                      <select value={clubSlug} onChange={(e) => setClubSlug(e.target.value)}>
                        {BIT_JAIPUR_CLUBS_SEED.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="prospero-field">
                      <span>Your Position</span>
                      <input
                        type="text"
                        placeholder="e.g. President, Technical Lead, Coordinator"
                        value={position}
                        onChange={(e) => setPosition(e.target.value)}
                        required
                      />
                    </label>
                    <label className="prospero-field">
                      <span>Roll Number</span>
                      <input
                        type="text"
                        placeholder="e.g. BTECH/15042/24"
                        value={rollNo}
                        onChange={(e) => setRollNo(e.target.value)}
                        required
                      />
                    </label>
                    <label className="prospero-field">
                      <span>Verification Evidence</span>
                      <textarea
                        rows={3}
                        placeholder="Faculty in-charge name, official club roster link, or club Instagram handle..."
                        value={evidence}
                        onChange={(e) => setEvidence(e.target.value)}
                        required
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label className="prospero-field">
                      <span>Timetable Initials (Faculty Code)</span>
                      <input
                        type="text"
                        placeholder="e.g. JKC, ABT, NIS"
                        maxLength={16}
                        value={facultyCode}
                        onChange={(e) => setFacultyCode(e.target.value)}
                        required
                      />
                    </label>
                    <label className="prospero-field">
                      <span>Full Name</span>
                      <input
                        type="text"
                        placeholder="e.g. Dr. J. K. Choudhary"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                      />
                    </label>
                    <label className="prospero-field">
                      <span>Department</span>
                      <input
                        type="text"
                        placeholder="e.g. Computer Science & Engineering"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        required
                      />
                    </label>
                  </>
                )}

                <button type="submit" className="ph-btn-primary" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Verification Request →'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function AuthModal({ onNotify }) {
  const { modalOpen, modalTab, modalClubSlug, isSignedIn } = useProsperoAuth();
  if (!modalOpen) return null;
  return (
    <AuthModalInner
      key={`${isSignedIn ? 'in' : 'out'}-${modalTab}-${modalClubSlug}`}
      onNotify={onNotify}
    />
  );
}

export default AuthModal;
