import type { NextFunction, Request, Response } from "express";
import { verifyBearerRequest } from "./provider";
import { httpError } from "../lib/errors";
import { isInstituteEmail, type ProsperoStore, type RoleName, type UserRoleRow } from "../lib/store";

export interface AuthenticatedUser {
  id: number;
  publicId: string;
  email: string;
  displayName: string;
  roles: Array<{ role: RoleName; clubId: number | null; clubSlug: string | null; facultyCode: string | null }>;
  mfaVerified: boolean;
}

export interface AuthedRequest extends Request {
  user?: AuthenticatedUser;
  requestId?: string;
}

export interface RequireUserOpts {
  role?: RoleName | RoleName[];
  clubSlugParam?: string;
  mfa?: boolean;
  optional?: boolean;
}

export function createRequireUser(store: ProsperoStore) {
  return function requireUser(opts: RequireUserOpts = {}) {
    return async (req: AuthedRequest, _res: Response, next: NextFunction) => {
      try {
        const identity = await verifyBearerRequest(req);
        if (!identity) {
          if (opts.optional) return next();
          throw httpError(401, "NO_SESSION", "Sign in with your @bitmesra.ac.in account to continue.");
        }

        if (!isInstituteEmail(identity.email)) {
          throw httpError(403, "EMAIL_DOMAIN", "Use your @bitmesra.ac.in email.");
        }

        const userRow = store.upsertUserFromAuth({
          authProviderId: identity.authProviderId,
          email: identity.email,
          displayName: identity.displayName,
        });

        if (userRow.status === "suspended") {
          throw httpError(403, "SUSPENDED", "Your account has been suspended.");
        }

        const activeRoles: UserRoleRow[] = store.getActiveRoles(userRow.id);
        const authed: AuthenticatedUser = {
          id: userRow.id,
          publicId: userRow.publicId,
          email: userRow.email,
          displayName: userRow.displayName,
          roles: activeRoles.map((r) => ({
            role: r.role,
            clubId: r.clubId,
            clubSlug: r.clubSlug,
            facultyCode: r.facultyCode,
          })),
          mfaVerified: identity.mfaVerified,
        };
        req.user = authed;

        if (opts.mfa && !authed.mfaVerified) {
          throw httpError(403, "MFA_REQUIRED", "TOTP multi-factor authentication is required for admin actions.");
        }

        if (opts.role) {
          const allowed = Array.isArray(opts.role) ? opts.role : [opts.role];
          const hasRole = authed.roles.some((r) => allowed.includes(r.role));
          if (!hasRole) {
            throw httpError(403, "FORBIDDEN_ROLE", `Requires role: ${allowed.join(" or ")}.`);
          }
        }

        if (opts.clubSlugParam) {
          const targetSlug = String(req.params[opts.clubSlugParam] || "").trim().toLowerCase();
          const isAdminOrOrganizer = authed.roles.some((r) => r.role === "admin" || r.role === "organizer");
          const isClubCoord = authed.roles.some(
            (r) => r.role === "coordinator" && r.clubSlug?.toLowerCase() === targetSlug
          );
          if (!isAdminOrOrganizer && !isClubCoord) {
            throw httpError(403, "FORBIDDEN_CLUB", "You are not a verified coordinator for this club.");
          }
        }

        next();
      } catch (err) {
        next(err);
      }
    };
  };
}

export function reqMeta(req: AuthedRequest) {
  return {
    actorUserId: req.user?.id ?? null,
    actorIp: req.ip ?? null,
    actorUa: String(req.headers["user-agent"] || "").slice(0, 255) || null,
    requestId: req.requestId ?? null,
  };
}
