import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { SignInScreen } from '@/auth/sign-in-screen';
import { T } from '@/components/ui/primitives';
import { CLERK_PUBLISHABLE_KEY } from '@/config';
import { useT } from '@/i18n/use-t';
import { useApp } from '@/state/store';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** How long the launch screen waits for the account service before showing sign-in anyway. */
const OFFLINE_GRACE_MS = 3000;

/** Whether an account (Clerk) is configured for this build. Without one the app doesn't open at all. */
export const accountsEnabled = !!CLERK_PUBLISHABLE_KEY;

/**
 * Wraps the app in the account provider. Sign-in is required: until someone is signed in, the
 * sign-in screen is all there is. `app(intro)` renders the app; `intro` is false right after
 * signing in, when the launch intro has already been seen on the sign-in screen.
 */
export function AuthRoot({ app }: { app: (intro: boolean) => ReactNode }) {
  // Sign-in is required, no matter what: a build without the key shows a dead end, never the app.
  if (!accountsEnabled) return <NotSetUp />;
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
  if (isSignedIn) {
    if (!sawSignIn) return <>{app(true)}</>;
    // Straight from the sign-in screen: the app fades in over it rather than cutting.
    return (
      <Animated.View entering={FadeIn.duration(360)} style={styles.fill}>
        {app(false)}
      </Animated.View>
    );
  }
  return <SignInShown onShown={() => setSawSignIn(true)} />;
}

function SignInShown({ onShown }: { onShown: () => void }) {
  const [shown] = useState(() => onShown);
  useEffect(() => {
    shown();
  }, [shown]);
  return <SignInScreen />;
}

/** Shown only by a build made without the Clerk key (app.config.js stops EAS builds like that). */
function NotSetUp() {
  const p = usePalette();
  const t = useT();
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <View style={[StyleSheet.absoluteFill, styles.notSetUp, { backgroundColor: p.bg }]}>
      <T v="title" style={styles.center}>
        {t.auth.notSetUpTitle}
      </T>
      <T muted style={styles.center}>
        {t.auth.notSetUpBody}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  notSetUp: { alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.xl },
  center: { textAlign: 'center' },
  fill: { flex: 1 },
});
