import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountRow } from '@/auth/account-section';
import { confirmRemoveDemo, offerSampleAlert } from '@/components/demo-banner';
import { Row, Screen, Section, StatusDot, T, ToggleRow } from '@/components/ui/primitives';
import { SUPPORT_URL } from '@/config';
import { useT } from '@/i18n/use-t';
import { useLinks } from '@/net/connection';
import { useAppLockToggle, useBiometricName } from '@/security/use-app-lock';
import { useApp } from '@/state/store';
import { startDemo, useDemoActive } from '@/systems/demo/session';
import { canShare, isGuest } from '@/systems/hub';
import { sharedByText } from '@/systems/hub-links';
import type { SystemConfig } from '@/systems/types';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** "Shared by Home · ends Oct 12" for systems someone shared with this phone. */
function sharedDetail(s: SystemConfig): string | undefined {
  if (s.kind !== 'hub' || !s.extra?.role || s.extra.role === 'owner') return undefined;
  return sharedByText(s.extra.hubName || s.name, s.extra.expiresAt ? Number(s.extra.expiresAt) : null);
}

export default function SettingsScreen() {
  const p = usePalette();
  const t = useT();
  const L = t.home.settings;
  const nav = t.home.nav;
  const insets = useSafeAreaInsets();
  const systems = useApp((s) => s.systems);
  const alerts = useApp((s) => s.alerts);
  const links = useLinks((s) => s.links);
  const tunnelUp = useLinks((s) => s.tunnelUp);
  const hubRemote = systems.some((s) => s.kind === 'hub' && !!s.extra?.remoteUrl);
  // Someone who only has shared cameras doesn't need away-from-home or Hub setup.
  const guestOnly = systems.length > 0 && systems.every(isGuest);
  const sharable = systems.some(canShare);
  const shared = systems.find((s) => sharedDetail(s));
  const demoActive = useDemoActive();
  const biometricName = useBiometricName();
  const [lockOn, setLock] = useAppLockToggle();

  return (
    <Screen style={{ paddingTop: insets.top + space.sm }}>
      <T v="title">{t.home.tabs.settings}</T>

      <Section title={L.cameras}>
        {systems.map((s) => {
          const mode = links[s.id]?.mode ?? 'connecting';
          const color = { lan: p.success, tunnel: p.accent, connecting: p.warning, offline: p.danger }[mode];
          return (
            <Row
              key={s.id}
              label={s.name}
              detail={s.kind === 'demo' ? L.demoDetail : (links[s.id]?.error ?? sharedDetail(s))}
              icon={<StatusDot color={color} />}
              onPress={() => router.push({ pathname: '/settings/systems', params: { id: s.id } })}
            />
          );
        })}
        <Row label={L.addSystem} onPress={() => router.push('/onboarding')} />
        {/* Sample cameras: offered until there are real ones, and while they're on. */}
        {demoActive ? (
          <>
            <Row label={L.sendSample} onPress={offerSampleAlert} />
            <Row label={L.removeSamples} destructive onPress={confirmRemoveDemo} />
          </>
        ) : (
          systems.length === 0 && <Row label={L.addSamples} onPress={() => void startDemo().then(() => router.navigate('/'))} />
        )}
        <Row label={nav.camerasOrder} onPress={() => router.push('/settings/cameras')} last />
      </Section>

      <Section>
        <Row label={nav.alerts} detail={alerts.mode === 'instant' ? nav.instantAlerts : undefined} onPress={() => router.push('/settings/alerts')} />
        {!guestOnly && (
          <Row
            label={nav.awayFromHome}
            detail={hubRemote ? L.awayViaHub : tunnelUp ? L.connected : undefined}
            onPress={() => router.push('/settings/vpn')}
          />
        )}
        <Row
          label={sharable || !shared ? nav.sharing : L.sharedWithYou}
          detail={!sharable && shared ? sharedDetail(shared) : undefined}
          onPress={() => router.push('/settings/sharing')}
          last
        />
      </Section>

      <Section title={L.you}>
        <AccountRow />
        {/* The app lock right here; how it unlocks and when it locks again are in Privacy & lock. */}
        <ToggleRow label={L.lockWith(biometricName)} detail={L.lockWithDetail} value={lockOn} onChange={(v) => void setLock(v)} />
        <Row label={nav.privacyLock} onPress={() => router.push('/settings/security')} />
        <Row label={nav.backup} onPress={() => router.push('/settings/backup')} />
        <Row label={t.common.appearance.title} onPress={() => router.push('/settings/appearance')} last />
      </Section>

      <Section title={L.help}>
        <Row label={L.report} onPress={() => router.push('/settings/report')} />
        {/* Away from home (and its connection check) is hidden for shared-camera guests, so it's here for them. */}
        {guestOnly && <Row label={nav.connectionCheck} onPress={() => router.push('/settings/diagnostics')} />}
        <Row label={L.supportSite} onPress={() => void WebBrowser.openBrowserAsync(SUPPORT_URL)} last />
      </Section>

      <View style={{ alignItems: 'center', paddingTop: space.md }}>
        <T v="caption" muted style={{ textAlign: 'center' }}>
          {L.footer}
        </T>
      </View>
    </Screen>
  );
}
