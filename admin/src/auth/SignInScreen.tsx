import { Suspense, lazy, useState } from "react";
import { Lock, Moon, ShieldAlert, Sun } from "lucide-react";
import { IS_CLERK_ENABLED, useAdminAuth } from "./AuthContext";
import { useTheme } from "../context/ThemeContext";

const LazyClerkSignInWidget = lazy(async () => {
  const mod = await import("./ClerkBridge");
  return { default: mod.ClerkSignInWidget };
});

export function SignInScreen() {
  const { signInWithDevToken, sessionNotice, meError, clearSessionNotice } = useAdminAuth();
  const { theme, toggleTheme } = useTheme();
  const [tokenInput, setTokenInput] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    signInWithDevToken(tokenInput);
  };

  return (
    <div className="auth-screen">
      <div className="auth-card stack-md">
        <div className="row-gap" style={{ justifyContent: "space-between" }}>
          <div className="brand-mark">
            <div className="brand-badge">BH</div>
            <div>
              <div className="brand-title">BitHub Admin Gateway</div>
              <div className="brand-sub">BIT Jaipur · Restricted Console</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-quiet btn-sm"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
        </div>

        <div className="callout callout-info">
          <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            Access requires an institute <strong>@bitmesra.ac.in</strong> account with the{" "}
            <strong>admin</strong> or <strong>organizer</strong> role and TOTP MFA enabled.
            Sessions lock after 15 min idle or 8 hours total.
          </div>
        </div>

        {sessionNotice && (
          <div className="callout callout-warning">
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              {sessionNotice}
              <div>
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  style={{ paddingLeft: 0, marginTop: 4 }}
                  onClick={clearSessionNotice}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

        {meError && (
          <div className="callout callout-danger">
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>{meError}</div>
          </div>
        )}

        {IS_CLERK_ENABLED ? (
          <Suspense fallback={<div style={{ textAlign: "center" }}>Loading Clerk Sign-In…</div>}>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <LazyClerkSignInWidget />
            </div>
          </Suspense>
        ) : (
          <form onSubmit={handleSubmit} className="stack-sm">
            <div className="callout" style={{ fontSize: 12 }}>
              <div>
                <strong>Local QA Mode:</strong> <code className="mono">VITE_CLERK_PUBLISHABLE_KEY</code>{" "}
                is not set. Sign in with a dev Bearer token accepted by{" "}
                <code className="mono">/v2/me</code>.
              </div>
            </div>

            <label className="field">
              <span className="field-label">Bearer Session Token</span>
              <input
                type="password"
                className="input mono"
                placeholder="Paste dev JWT or local QA token..."
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                autoFocus
                required
              />
            </label>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={!tokenInput.trim()}
              style={{ width: "100%" }}
            >
              Sign in to Admin Gateway
            </button>

            <div className="field-hint" style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 6, alignItems: "center" }}>
              <span>Quick local dev MFA tokens (non-prod API):</span>
              <button
                type="button"
                className="btn btn-quiet btn-sm mono"
                onClick={() => setTokenInput("dev:anant.admin@bitmesra.ac.in:mfa")}
              >
                dev:anant.admin@bitmesra.ac.in:mfa
              </button>
              <button
                type="button"
                className="btn btn-quiet btn-sm mono"
                onClick={() => setTokenInput("dev:krishna.admin@bitmesra.ac.in:mfa")}
              >
                dev:krishna.admin@bitmesra.ac.in:mfa
              </button>
              <button
                type="button"
                className="btn btn-quiet btn-sm mono"
                onClick={() => setTokenInput("dev:organizer@bitmesra.ac.in:mfa")}
              >
                dev:organizer@bitmesra.ac.in:mfa
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
