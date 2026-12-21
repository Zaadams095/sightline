import { useSignInWithApple } from '@clerk/expo/apple';
import { useState } from 'react';
import { Alert } from 'react-native';

import { cancelled, SocialButton } from '@/auth/social-button';
import { SymbolView } from '@/components/ui/symbol';
import { tr } from '@/i18n';
import { useT } from '@/i18n/use-t';
import { useApp } from '@/state/store';
import { usePalette } from '@/theme/use-palette';

/** Apple's own look: black on light screens, white on dark ones, like Apple's button. */
export function AppleButton() {
  const p = usePalette();
  const t = useT();
  const { startAppleAuthenticationFlow } = useSignInWithApple();
  const last = useApp((s) => s.lastSignIn);
  const setLast = useApp((s) => s.setLastSignIn);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const { createdSessionId, setActive } = await startAppleAuthenticationFlow();
      if (createdSessionId && setActive) {
        setLast('apple');
        await setActive({ session: createdSessionId });
      }
    } catch (e) {
      if (!cancelled(e)) Alert.alert(t.auth.continueApple, tr().auth.failed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <SocialButton
      label={t.auth.continueApple}
      onPress={() => void go()}
      busy={busy}
      background={p.text}
      foreground={p.bg}
      icon={<SymbolView name="apple.logo" tintColor={p.bg} size={20} />}
      badge={last === 'apple' ? t.auth.lastUsed : undefined}
    />
  );
}
