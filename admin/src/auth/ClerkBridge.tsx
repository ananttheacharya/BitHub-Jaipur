import { useMemo, type ReactNode } from "react";
import { ClerkProvider, SignIn, useAuth } from "@clerk/clerk-react";
import type { ExternalAuthAdapter } from "./AuthContext";

function ClerkAdapterInner({
  children,
}: {
  children: (adapter: ExternalAuthAdapter) => ReactNode;
}) {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();

  const adapter = useMemo<ExternalAuthAdapter>(
    () => ({
      mode: "clerk",
      isReady: isLoaded,
      isSignedIn: Boolean(isSignedIn),
      getToken: async () => {
        try {
          return await getToken();
        } catch {
          return null;
        }
      },
      signOut: async () => {
        await signOut();
      },
    }),
    [isLoaded, isSignedIn, getToken, signOut],
  );

  return <>{children(adapter)}</>;
}

export default function ClerkBridge({
  publishableKey,
  children,
}: {
  publishableKey: string;
  children: (adapter: ExternalAuthAdapter) => ReactNode;
}) {
  return (
    <ClerkProvider publishableKey={publishableKey}>
      <ClerkAdapterInner>{children}</ClerkAdapterInner>
    </ClerkProvider>
  );
}

export function ClerkSignInWidget() {
  return <SignIn routing="hash" />;
}
