import type { ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./components/Toast";
import { AuthProvider, useAdminAuth } from "./auth/AuthContext";
import { SignInScreen } from "./auth/SignInScreen";
import { Layout } from "./components/Layout";

import { OverviewPage } from "./pages/OverviewPage";
import { VerificationQueuePage } from "./pages/VerificationQueuePage";
import { ModerationPage } from "./pages/ModerationPage";
import { ClubsPage } from "./pages/ClubsPage";
import { UsersRolesPage } from "./pages/UsersRolesPage";
import { FacultyPage } from "./pages/FacultyPage";
import { RoomsTimetablePage } from "./pages/RoomsTimetablePage";
import { ContentVideosPage } from "./pages/ContentVideosPage";
import { EmailPage } from "./pages/EmailPage";
import { AuditLogPage } from "./pages/AuditLogPage";
import { PendingActionsPage } from "./pages/PendingActionsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AdminOnlyRoute({ children }: { children: ReactNode }) {
  const { isAdmin } = useAdminAuth();
  if (!isAdmin) {
    return (
      <div className="card stack-sm" style={{ maxWidth: 520, margin: "40px auto" }}>
        <div className="row-gap">
          <ShieldAlert size={20} style={{ color: "var(--danger)" }} />
          <h2 className="card-title">Admin Role Required</h2>
        </div>
        <p style={{ margin: 0, color: "var(--text-muted)" }}>
          This screen is restricted to users with the <strong>admin</strong> role. Organizers have
          access to Overview, Verification Queue, Moderation, and Clubs.
        </p>
      </div>
    );
  }
  return <>{children}</>;
}

function AdminAppGate() {
  const { isReady, isAuthenticated, isLoadingMe, me, meError, hasConsoleAccess, signOut, refreshMe } =
    useAdminAuth();

  if (!isReady || isLoadingMe) {
    return (
      <div className="auth-screen">
        <div className="auth-card" style={{ textAlign: "center" }}>
          <div className="brand-title">Verifying Admin Gateway session…</div>
          <div className="field-hint" style={{ marginTop: 6 }}>
            Checking identity, roles, and MFA status via /v2/me
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !me) {
    return <SignInScreen />;
  }

  if (!hasConsoleAccess) {
    return (
      <div className="auth-screen">
        <div className="auth-card stack-md">
          <div className="row-gap">
            <ShieldAlert size={22} style={{ color: "var(--danger)" }} />
            <h2 className="modal-title">Access Denied</h2>
          </div>
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            Signed in as <strong className="mono">{me.email}</strong>, which does not hold the{" "}
            <strong>admin</strong> or <strong>organizer</strong> role.
          </p>
          {meError && <div className="callout callout-danger">{meError}</div>}
          <div className="row-gap" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn" onClick={() => void refreshMe()}>
              Re-check Roles
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void signOut()}>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/verification" element={<VerificationQueuePage />} />
        <Route path="/moderation" element={<ModerationPage />} />
        <Route path="/clubs" element={<ClubsPage />} />
        <Route
          path="/users"
          element={
            <AdminOnlyRoute>
              <UsersRolesPage />
            </AdminOnlyRoute>
          }
        />
        <Route
          path="/faculty"
          element={
            <AdminOnlyRoute>
              <FacultyPage />
            </AdminOnlyRoute>
          }
        />
        <Route
          path="/rooms"
          element={
            <AdminOnlyRoute>
              <RoomsTimetablePage />
            </AdminOnlyRoute>
          }
        />
        <Route
          path="/content"
          element={
            <AdminOnlyRoute>
              <ContentVideosPage />
            </AdminOnlyRoute>
          }
        />
        <Route
          path="/email"
          element={
            <AdminOnlyRoute>
              <EmailPage />
            </AdminOnlyRoute>
          }
        />
        <Route
          path="/audit"
          element={
            <AdminOnlyRoute>
              <AuditLogPage />
            </AdminOnlyRoute>
          }
        />
        <Route
          path="/pending-actions"
          element={
            <AdminOnlyRoute>
              <PendingActionsPage />
            </AdminOnlyRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AdminAppGate />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
