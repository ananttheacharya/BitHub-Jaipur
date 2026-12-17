/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { ClerkProvider, useAuth as useClerkAuth, useUser as useClerkUser, useClerk } from '@clerk/clerk-react';
import { CLERK_PUBLISHABLE_KEY, INSTITUTE_EMAIL_RE } from '../config';
import { fetchMe, setAuthTokenProvider } from './prosperoApi';

const AuthContext = createContext(null);
const DEV_SESSION_KEY = 'bithub.prospero.devSession.v1';

function useProsperoProfile(isSignedIn, getToken, fallbackEmail) {
  const [me, setMe] = useState(null);
  const [loadingMe, setLoadingMe] = useState(false);
  const [authError, setAuthError] = useState(null);

  const refreshMe = useCallback(async () => {
    if (!isSignedIn) {
      setMe(null);
      setAuthError(null);
      return null;
    }
    setLoadingMe(true);
    setAuthError(null);
    try {
      const token = await getToken();
      const data = await fetchMe({ authToken: token });
      setMe(data);
      return data;
    } catch (err) {
      if (err && err.code === 'EMAIL_DOMAIN') {
        setAuthError('Use your @bitmesra.ac.in email to access signed-in BitHub features.');
      } else if (err && err.isUnavailable && fallbackEmail) {
        // Offline / static preview fallback profile
        setMe({
          user: {
            publicId: 'LOCAL_PREVIEW',
            email: fallbackEmail,
            displayName: fallbackEmail.split('@')[0].replace(/[._]/g, ' '),
            status: 'active',
          },
          roles: [{ id: 1, role: 'student', clubSlug: null, facultyCode: null }],
          roleRequests: [],
          notificationPrefs: { clubEmail: 'digest_weekly' },
          followedClubSlugs: [],
          offlineFallback: true,
        });
      } else {
        setAuthError(err?.message || 'Could not load account profile.');
      }
      return null;
    } finally {
      setLoadingMe(false);
    }
  }, [isSignedIn, getToken, fallbackEmail]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) refreshMe();
    });
    return () => {
      cancelled = true;
    };
  }, [refreshMe]);

  return { me, setMe, loadingMe, authError, refreshMe };
}

function ClerkAuthBridge({ children }) {
  const { isSignedIn, getToken } = useClerkAuth();
  const { user: clerkUser } = useClerkUser();
  const clerk = useClerk();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('account');
  const [modalClubSlug, setModalClubSlug] = useState('');

  const primaryEmail = clerkUser?.primaryEmailAddress?.emailAddress || '';
  const safeGetToken = useCallback(async () => {
    if (!isSignedIn) return null;
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [isSignedIn, getToken]);

  useEffect(() => {
    setAuthTokenProvider(safeGetToken);
  }, [safeGetToken]);

  const { me, setMe, loadingMe, authError, refreshMe } = useProsperoProfile(
    Boolean(isSignedIn),
    safeGetToken,
    primaryEmail
  );

  const openAuthModal = useCallback((opts = {}) => {
    setModalTab(opts.tab || (isSignedIn ? 'account' : 'signin'));
    setModalClubSlug(opts.clubSlug || '');
    setModalOpen(true);
  }, [isSignedIn]);

  const closeAuthModal = useCallback(() => setModalOpen(false), []);

  const signOut = useCallback(async () => {
    await clerk.signOut();
    setMe(null);
    setModalOpen(false);
  }, [clerk, setMe]);

  const value = useMemo(() => {
    const roles = me?.roles || [];
    return {
      isClerkMode: true,
      isSignedIn: Boolean(isSignedIn),
      user: me?.user || (isSignedIn ? { email: primaryEmail, displayName: clerkUser?.fullName || primaryEmail } : null),
      roles,
      roleRequests: me?.roleRequests || [],
      notificationPrefs: me?.notificationPrefs || { clubEmail: 'digest_weekly' },
      followedClubSlugs: me?.followedClubSlugs || [],
      loadingMe,
      authError,
      refreshMe,
      getToken: safeGetToken,
      signInDev: null,
      signOut,
      modalOpen,
      modalTab,
      modalClubSlug,
      openAuthModal,
      closeAuthModal,
      hasRole: (roleName) => roles.some((r) => r.role === roleName),
      canCoordinateClub: (slug) =>
        roles.some(
          (r) =>
            r.role === 'admin' ||
            r.role === 'organizer' ||
            (r.role === 'coordinator' && r.clubSlug === slug)
        ),
    };
  }, [isSignedIn, me, primaryEmail, clerkUser, loadingMe, authError, refreshMe, safeGetToken, signOut, modalOpen, modalTab, modalClubSlug, openAuthModal, closeAuthModal]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function DevAuthProvider({ children }) {
  const [devEmail, setDevEmail] = useState(() => {
    try {
      return localStorage.getItem(DEV_SESSION_KEY) || '';
    } catch {
      return '';
    }
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('signin');
  const [modalClubSlug, setModalClubSlug] = useState('');

  const isSignedIn = Boolean(devEmail);
  const getToken = useCallback(async () => {
    if (!devEmail) return null;
    return `dev:${devEmail}`;
  }, [devEmail]);

  useEffect(() => {
    setAuthTokenProvider(getToken);
  }, [getToken]);

  const { me, setMe, loadingMe, authError, refreshMe } = useProsperoProfile(
    isSignedIn,
    getToken,
    devEmail
  );

  const signInDev = useCallback((email) => {
    const clean = String(email || '').trim().toLowerCase();
    if (!INSTITUTE_EMAIL_RE.test(clean)) {
      throw new Error('Use your @bitmesra.ac.in email.');
    }
    try {
      localStorage.setItem(DEV_SESSION_KEY, clean);
    } catch {
      // ignore storage quota errors
    }
    setDevEmail(clean);
  }, []);

  const signOut = useCallback(() => {
    try {
      localStorage.removeItem(DEV_SESSION_KEY);
    } catch {
      // ignore
    }
    setDevEmail('');
    setMe(null);
    setModalOpen(false);
  }, [setMe]);

  const openAuthModal = useCallback((opts = {}) => {
    setModalTab(opts.tab || (devEmail ? 'account' : 'signin'));
    setModalClubSlug(opts.clubSlug || '');
    setModalOpen(true);
  }, [devEmail]);

  const closeAuthModal = useCallback(() => setModalOpen(false), []);

  const value = useMemo(() => {
    const roles = me?.roles || [];
    return {
      isClerkMode: false,
      isSignedIn,
      user: me?.user || (devEmail ? { email: devEmail, displayName: devEmail.split('@')[0] } : null),
      roles,
      roleRequests: me?.roleRequests || [],
      notificationPrefs: me?.notificationPrefs || { clubEmail: 'digest_weekly' },
      followedClubSlugs: me?.followedClubSlugs || [],
      loadingMe,
      authError,
      refreshMe,
      getToken,
      signInDev,
      signOut,
      modalOpen,
      modalTab,
      modalClubSlug,
      openAuthModal,
      closeAuthModal,
      hasRole: (roleName) => roles.some((r) => r.role === roleName),
      canCoordinateClub: (slug) =>
        roles.some(
          (r) =>
            r.role === 'admin' ||
            r.role === 'organizer' ||
            (r.role === 'coordinator' && r.clubSlug === slug)
        ),
    };
  }, [isSignedIn, me, devEmail, loadingMe, authError, refreshMe, getToken, signInDev, signOut, modalOpen, modalTab, modalClubSlug, openAuthModal, closeAuthModal]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function ProsperoAuthProvider({ children }) {
  if (CLERK_PUBLISHABLE_KEY) {
    return (
      <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
        <ClerkAuthBridge>{children}</ClerkAuthBridge>
      </ClerkProvider>
    );
  }
  return <DevAuthProvider>{children}</DevAuthProvider>;
}

export function useProsperoAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useProsperoAuth must be used inside ProsperoAuthProvider');
  return ctx;
}
