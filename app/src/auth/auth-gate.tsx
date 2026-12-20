import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import { useEffect, useState, type ReactNode } from 'react';

import { SignInScreen } from '@/auth/sign-in-screen';
import { CLERK_PUBLISHABLE_KEY } from '@/config';
import { useApp } from '@/state/store';

/** How long the launch screen waits for the account service before showing sign-in anyway. */
const OFFLINE_GRACE_MS = 3000;

/** Whether an account (Clerk) is configured for this build; without one the app opens as before. */
export const accountsEnabled = !!CLERK_PUBLISHABLE_KEY;

/**
 * Wraps the app in the account provider. Sign-in is required: until someone is signed in, the
 * sign-in screen is all there is. `app(intro)` renders the app; `intro` is false right after
 * signing in, when the launch intro has already been seen on the sign-in screen.
 */
export function AuthRoot({ app }: { app: (intro: boolean) => ReactNode }) {
  if (!accountsEnabled) return <>{app(true)}</>;
  return (
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY} tokenCache={tokenCache}>
      <Gate app={app} />
    </ClerkProvider>
  );
}

function Gate({ app }: { app: (intro: boolean) => ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  const signedInBefore = useApp((s) => s.signedInBefore);
  const setSignedInBefore = useApp((s) => s.setSignedInBefore);
  const [graceOver, setGraceOver] = useState(false);
  // Once the sign-in screen has played the opening, the app doesn't play its intro again.
  const [sawSignIn, setSawSignIn] = useState(false);

  useEffect(() => {
    if (isLoaded) return;
    const t = setTimeout(() => setGraceOver(true), OFFLINE_GRACE_MS);
    return () => clearTimeout(t);
  }, [isLoaded]);

  useEffect(() => {
    if (isLoaded && isSignedIn !== signedInBefore) setSignedInBefore(!!isSignedIn);
  }, [isLoaded, isSignedIn, signedInBefore, setSignedInBefore]);

  if (!isLoaded) {
    // Someone already signed in on this phone goes straight to their cameras: no waiting on the
    // account service at every launch, and it still works with the internet down at home. If
    // the service then says they're signed out, the sign-in screen takes over.
    if (signedInBefore) return <>{app(true)}</>;
    if (!graceOver) return null; // the launch screen stays up meanwhile
    return <SignInShown onShown={() => setSawSignIn(true)} />;
  }
  if (isSignedIn) return <>{app(!sawSignIn)}</>;
  return <SignInShown onShown={() => setSawSignIn(true)} />;
}

function SignInShown({ onShown }: { onShown: () => void }) {
  const [shown] = useState(() => onShown);
  useEffect(() => {
    shown();
  }, [shown]);
  return <SignInScreen />;
}
