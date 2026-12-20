import { useClerk, useUser } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert } from 'react-native';

import { accountsEnabled } from '@/auth/auth-gate';
import { showActionSheet } from '@/components/ui/action-sheet';
import { Row, Section } from '@/components/ui/primitives';
import { useT } from '@/i18n/use-t';
import { useApp } from '@/state/store';

/** The Account row in Settings: who is signed in, opening Settings → Account. Nothing when accounts are off. */
export function AccountRow() {
  return accountsEnabled ? <SignedInRow /> : null;
}

function SignedInRow() {
  const t = useT();
  const { user } = useUser();
  return (
    <Row
      label={t.auth.account}
      detail={user?.primaryEmailAddress?.emailAddress ?? user?.fullName ?? undefined}
      onPress={() => router.push('/settings/account')}
    />
  );
}

/** Settings → Account: who is signed in, Sign out and Delete account. Nothing when accounts are off. */
export function AccountSection() {
  return accountsEnabled ? <SignedInAccount /> : null;
}

function SignedInAccount() {
  const t = useT();
  const { user } = useUser();
  const { signOut } = useClerk();
  const setSignedInBefore = useApp((s) => s.setSignedInBefore);
  const [deleting, setDeleting] = useState(false);

  const confirmSignOut = () =>
    showActionSheet(
      {
        title: t.auth.signOutConfirm,
        message: t.auth.signOutBody,
        options: [t.auth.signOut, t.common.cancel],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (i) => {
        if (i !== 0) return;
        // Forget it here first, so the sign-in screen shows even if the service can't be reached.
        setSignedInBefore(false);
        void signOut();
      },
    );

  // Apple requires apps with accounts to let people delete them in the app (guideline 5.1.1(v)).
  // Only the account goes: cameras, recordings and settings live on the phone and the user's own system.
  const remove = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      await user.delete();
      setSignedInBefore(false);
      // Deleting ends the session; signing out clears what's left of it on this phone.
      await signOut().catch(() => undefined);
    } catch {
      setDeleting(false);
      Alert.alert(t.auth.deleteFailed, t.auth.deleteFailedBody);
    }
  };
  const confirmDelete = () =>
    showActionSheet(
      {
        title: t.auth.deleteConfirm,
        message: t.auth.deleteBody,
        options: [t.auth.deleteAccount, t.common.cancel],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (i) => {
        if (i === 0) void remove();
      },
    );

  return (
    <Section title={t.auth.account}>
      <Row label={user?.primaryEmailAddress?.emailAddress ?? user?.fullName ?? t.auth.account} />
      <Row label={t.auth.signOut} onPress={deleting ? undefined : confirmSignOut} />
      <Row
        label={t.auth.deleteAccount}
        destructive
        onPress={deleting ? undefined : confirmDelete}
        right={deleting ? <ActivityIndicator /> : undefined}
        last
      />
    </Section>
  );
}
