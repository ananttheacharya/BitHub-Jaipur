import { createClerkClient, verifyToken } from "@clerk/express";
import type { Request } from "express";

export interface VerifiedIdentity {
  authProviderId: string;
  email: string;
  displayName: string;
  mfaVerified: boolean;
}

const clerkUserCache = new Map<string, { email: string; displayName: string; expiresAt: number }>();

/**
 * Extracts and verifies the caller's Bearer token.
 * - Path A (Clerk): verifies Clerk session JWT via `@clerk/express` and resolves the verified primary email.
 * - Dev / QA fallback (non-production only): accepts `Bearer dev:<email>` or `Bearer dev:<email>:mfa`
 *   so tests and local QA work seamlessly without live Clerk keys.
 */
export async function verifyBearerRequest(req: Request): Promise<VerifiedIdentity | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const isProd = process.env.NODE_ENV === "production";
  const allowDevTokens = !isProd || process.env.AUTH_PROVIDER === "dev";

  if (allowDevTokens && token.startsWith("dev:")) {
    const rest = token.slice(4);
    const hasMfa = rest.endsWith(":mfa");
    const email = (hasMfa ? rest.slice(0, -4) : rest).trim();
    if (!email || !email.includes("@")) return null;
    return {
      authProviderId: `dev:${email.toLowerCase()}`,
      email,
      displayName: email.split("@")[0].replace(/[._]/g, " "),
      mfaVerified: hasMfa,
    };
  }

  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey || secretKey === "sk_test_replace_me") {
    return null;
  }

  try {
    const payload = await verifyToken(token, { secretKey });
    const sub = payload.sub;
    if (!sub) return null;

    // Check TOTP / second factor verification claim (Clerk sets fva: [factor1, factor2])
    const fva = (payload as { fva?: unknown }).fva;
    const mfaVerified = Array.isArray(fva) && fva.length >= 2 && Number(fva[1]) >= 0;

    // Resolve verified primary email (cached for 5 minutes)
    const nowMs = Date.now();
    const cached = clerkUserCache.get(sub);
    if (cached && cached.expiresAt > nowMs) {
      return {
        authProviderId: sub,
        email: cached.email,
        displayName: cached.displayName,
        mfaVerified,
      };
    }

    const clerk = createClerkClient({ secretKey });
    const clerkUser = await clerk.users.getUser(sub);
    const primaryEmailObj =
      clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId) ??
      clerkUser.emailAddresses[0];

    if (!primaryEmailObj || primaryEmailObj.verification?.status !== "verified") {
      return null;
    }

    const displayName =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
      clerkUser.username ||
      primaryEmailObj.emailAddress.split("@")[0];

    clerkUserCache.set(sub, {
      email: primaryEmailObj.emailAddress,
      displayName,
      expiresAt: nowMs + 5 * 60_000,
    });

    return {
      authProviderId: sub,
      email: primaryEmailObj.emailAddress,
      displayName,
      mfaVerified,
    };
  } catch {
    return null;
  }
}
