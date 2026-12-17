import {
  Suspense,
  createContext,
  lazy,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { adminApi, configureApiAuth, ApiError } from "../api";
import type { MeResponse } from "../types/admin";
import { IdleTimeoutModal } from "../components/IdleTimeoutModal";
import { StepUpModal } from "../components/StepUpModal";

const CLERK_PUBLISHABLE_KEY = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? "").trim();
export const IS_CLERK_ENABLED = CLERK_PUBLISHABLE_KEY.length > 0;

const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
const IDLE_WARN_BEFORE_MS = 2 * 60 * 1000; // warn at 13 minutes idle
const ABSOLUTE_TIMEOUT_MS = 8 * 60 * 60 * 1000; // 8 hours

const DEV_TOKEN_KEY = "bithub.admin.devToken";
const SESSION_START_KEY = "bithub.admin.sessionStartedAt";

const LazyClerkBridge = lazy(() => import("./ClerkBridge"));

export interface ExternalAuthAdapter {
  mode: "clerk" | "dev";
  isReady: boolean;
  isSignedIn: boolean;
  getToken: () => Promise<string | null>;
  signOut: () => Promise<void>;
}

interface AuthContextValue {
  authMode: "clerk" | "dev";
  isReady: boolean;
  isAuthenticated: boolean;
  isLoadingMe: boolean;
  me: MeResponse | null;
  meError: string | null;
  isAdmin: boolean;
  isOrganizer: boolean;
  hasConsoleAccess: boolean;
  mfaVerified: boolean;
  lastStepUpAt: string | null;
  sessionNotice: string | null;
  idleSecondsLeft: number;
  absoluteMinutesLeft: number;
  signInWithDevToken: (token: string) => void;
  signOut: (reason?: string) => Promise<void>;
  refreshMe: () => Promise<void>;
  requireStepUp: (actionLabel: string, onVerified: () => void) => void;
  clearSessionNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthCoreProvider({
  adapter,
  devToken,
  onSetDevToken,
  children,
}: {
  adapter: ExternalAuthAdapter;
  devToken: string | null;
  onSetDevToken: (token: string | null) => void;
  children: ReactNode;
}) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [isLoadingMe, setIsLoadingMe] = useState(false);
  const [meError, setMeError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [lastStepUpAt, setLastStepUpAt] = useState<string | null>(null);

  // Idle & absolute timeout state
  const lastActivityRef = useRef<number>(Date.now());
  const [idleSecondsLeft, setIdleSecondsLeft] = useState<number>(Math.floor(IDLE_TIMEOUT_MS / 1000));
  const [absoluteMinutesLeft, setAbsoluteMinutesLeft] = useState<number>(
    Math.floor(ABSOLUTE_TIMEOUT_MS / 60000),
  );
  const [showIdleWarning, setShowIdleWarning] = useState(false);

  // Step-up modal state
  const [stepUpRequest, setStepUpRequest] = useState<{
    actionLabel: string;
    onVerified: () => void;
  } | null>(null);

  const stepUpRef = useRef<string | null>(null);
  stepUpRef.current = lastStepUpAt;

  // Wire token & step-up providers into src/api.ts
  useEffect(() => {
    configureApiAuth(adapter.getToken, () => stepUpRef.current);
  }, [adapter]);

  const signOut = useCallback(
    async (reason?: string) => {
      window.sessionStorage.removeItem(SESSION_START_KEY);
      window.sessionStorage.removeItem(DEV_TOKEN_KEY);
      setMe(null);
      setMeError(null);
      setShowIdleWarning(false);
      setLastStepUpAt(null);
      if (reason) {
        setSessionNotice(reason);
      }
      await adapter.signOut();
    },
    [adapter],
  );

  const refreshMe = useCallback(async () => {
    if (!adapter.isSignedIn) {
      setMe(null);
      setMeError(null);
      return;
    }
    setIsLoadingMe(true);
    setMeError(null);
    try {
      const profile = await adminApi.getMe();
      setMe(profile);
      if (!window.sessionStorage.getItem(SESSION_START_KEY)) {
        window.sessionStorage.setItem(SESSION_START_KEY, String(Date.now()));
      }
      lastActivityRef.current = Date.now();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setMe(null);
          setMeError(`Session rejected (${err.code}): ${err.message}`);
        } else {
          setMe(null);
          setMeError(`${err.code}: ${err.message}`);
        }
      } else {
        setMe(null);
        setMeError(
          err instanceof Error
            ? `Failed to reach /v2/me: ${err.message}`
            : "Failed to load identity from /v2/me",
        );
      }
    } finally {
      setIsLoadingMe(false);
    }
  }, [adapter.isSignedIn]);

  useEffect(() => {
    if (adapter.isReady && adapter.isSignedIn) {
      void refreshMe();
    } else if (adapter.isReady && !adapter.isSignedIn) {
      setMe(null);
      setMeError(null);
    }
  }, [adapter.isReady, adapter.isSignedIn, devToken, refreshMe]);

  // Activity listeners for 15-minute idle timeout
  useEffect(() => {
    if (!adapter.isSignedIn) return;

    if (!window.sessionStorage.getItem(SESSION_START_KEY)) {
      window.sessionStorage.setItem(SESSION_START_KEY, String(Date.now()));
    }
    lastActivityRef.current = Date.now();

    const recordActivity = () => {
      // Only reset idle timer automatically if warning modal isn't open
      if (!showIdleWarning) {
        lastActivityRef.current = Date.now();
      }
    };

    const events: (keyof WindowEventMap)[] = [
      "mousemove",
      "mousedown",
      "keydown",
      "click",
      "scroll",
      "touchstart",
    ];
    for (const ev of events) {
      window.addEventListener(ev, recordActivity, { passive: true });
    }

    const interval = window.setInterval(() => {
      const now = Date.now();
      const idleElapsed = now - lastActivityRef.current;
      const idleRemainingMs = Math.max(0, IDLE_TIMEOUT_MS - idleElapsed);
      setIdleSecondsLeft(Math.ceil(idleRemainingMs / 1000));

      const startedRaw = window.sessionStorage.getItem(SESSION_START_KEY);
      const startedAt = startedRaw ? Number(startedRaw) : now;
      const absRemainingMs = Math.max(0, ABSOLUTE_TIMEOUT_MS - (now - startedAt));
      setAbsoluteMinutesLeft(Math.ceil(absRemainingMs / 60000));

      if (absRemainingMs <= 0) {
        void signOut("Your 8-hour absolute admin session expired. Please sign in again.");
        return;
      }

      if (idleRemainingMs <= 0) {
        void signOut("Signed out after 15 minutes of inactivity.");
        return;
      }

      if (idleRemainingMs <= IDLE_WARN_BEFORE_MS) {
        setShowIdleWarning(true);
      }
    }, 1000);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, recordActivity);
      }
      window.clearInterval(interval);
    };
  }, [adapter.isSignedIn, showIdleWarning, signOut]);

  const handleStaySignedIn = useCallback(() => {
    lastActivityRef.current = Date.now();
    setShowIdleWarning(false);
    setIdleSecondsLeft(Math.floor(IDLE_TIMEOUT_MS / 1000));
  }, []);

  const signInWithDevToken = useCallback(
    (token: string) => {
      const trimmed = token.trim();
      if (!trimmed) return;
      window.sessionStorage.setItem(DEV_TOKEN_KEY, trimmed);
      window.sessionStorage.setItem(SESSION_START_KEY, String(Date.now()));
      lastActivityRef.current = Date.now();
      setSessionNotice(null);
      onSetDevToken(trimmed);
    },
    [onSetDevToken],
  );

  const requireStepUp = useCallback((actionLabel: string, onVerified: () => void) => {
    setStepUpRequest({ actionLabel, onVerified });
  }, []);

  const activeRoles = useMemo(
    () => (me?.roles ?? []).filter((r) => !r.revokedAt).map((r) => r.role),
    [me],
  );
  const isAdmin = activeRoles.includes("admin");
  const isOrganizer = activeRoles.includes("organizer");
  const hasConsoleAccess = isAdmin || isOrganizer;
  const mfaVerified = Boolean(me?.mfaVerified ?? true);

  const value: AuthContextValue = {
    authMode: adapter.mode,
    isReady: adapter.isReady,
    isAuthenticated: adapter.isSignedIn,
    isLoadingMe,
    me,
    meError,
    isAdmin,
    isOrganizer,
    hasConsoleAccess,
    mfaVerified,
    lastStepUpAt,
    sessionNotice,
    idleSecondsLeft,
    absoluteMinutesLeft,
    signInWithDevToken,
    signOut,
    refreshMe,
    requireStepUp,
    clearSessionNotice: () => setSessionNotice(null),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
      <IdleTimeoutModal
        open={showIdleWarning && adapter.isSignedIn}
        secondsRemaining={idleSecondsLeft}
        onStaySignedIn={handleStaySignedIn}
        onSignOutNow={() => void signOut("Signed out by admin.")}
      />
      <StepUpModal
        open={Boolean(stepUpRequest)}
        actionLabel={stepUpRequest?.actionLabel ?? ""}
        authMode={adapter.mode}
        onCancel={() => setStepUpRequest(null)}
        onVerified={() => {
          const cb = stepUpRequest?.onVerified;
          setLastStepUpAt(new Date().toISOString());
          setStepUpRequest(null);
          cb?.();
        }}
      />
    </AuthContext.Provider>
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [devToken, setDevToken] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return window.sessionStorage.getItem(DEV_TOKEN_KEY);
  });

  const devAdapter = useMemo<ExternalAuthAdapter>(
    () => ({
      mode: "dev",
      isReady: true,
      isSignedIn: Boolean(devToken),
      getToken: async () => devToken,
      signOut: async () => {
        window.sessionStorage.removeItem(DEV_TOKEN_KEY);
        setDevToken(null);
      },
    }),
    [devToken],
  );

  if (IS_CLERK_ENABLED) {
    return (
      <Suspense
        fallback={
          <div className="auth-screen">
            <div className="auth-card" style={{ textAlign: "center" }}>
              <div className="brand-title">Loading Admin Gateway auth…</div>
            </div>
          </div>
        }
      >
        <LazyClerkBridge publishableKey={CLERK_PUBLISHABLE_KEY}>
          {(clerkAdapter) => (
            <AuthCoreProvider
              adapter={clerkAdapter}
              devToken={null}
              onSetDevToken={() => {}}
            >
              {children}
            </AuthCoreProvider>
          )}
        </LazyClerkBridge>
      </Suspense>
    );
  }

  return (
    <AuthCoreProvider
      adapter={devAdapter}
      devToken={devToken}
      onSetDevToken={setDevToken}
    >
      {children}
    </AuthCoreProvider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AuthProvider");
  return ctx;
}
