import { router } from 'expo-router';
import { Platform, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';

import { IconButton, Row, Screen, Section, T } from '@/components/ui/primitives';
import { useT } from '@/i18n/use-t';
import { useApp } from '@/state/store';
import { useAllCameras } from '@/systems/registry';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Settings → Cameras & layout: order and hide cameras, then groups (and grids and wall display on a big screen). */
export default function CameraOrder() {
  const p = usePalette();
  const t = useT();
  const nav = t.home.nav;
  const { width } = useWindowDimensions();
  // Custom grid layouts only matter on a big screen (same rule as the Live tab).
  const tablet = (Platform.OS === 'ios' && Platform.isPad) || width >= 700;
  const { entries } = useAllCameras({ includeHidden: true });
  const hidden = useApp((s) => s.hidden);
  const toggleHidden = useApp((s) => s.toggleHidden);
  const setOrder = useApp((s) => s.setPhoneOrder);
  const keys = entries.map((e) => e.camera.key);

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= keys.length) return;
    const next = [...keys];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
  };

  return (
    <Screen>
      <Section footer={t.settings.cameras.footer}>
        {entries.map((e, i) => (
          <View key={e.camera.key} style={[styles.row, { borderBottomColor: p.border, borderBottomWidth: i === entries.length - 1 ? 0 : StyleSheet.hairlineWidth }]}>
            <View style={styles.arrows}>
              <IconButton icon="chevron.up" label={t.settings.moveUp(e.camera.name)} onPress={() => move(i, -1)} disabled={i === 0} />
              <IconButton icon="chevron.down" label={t.settings.moveDown(e.camera.name)} onPress={() => move(i, 1)} disabled={i === entries.length - 1} />
            </View>
            <T style={{ flex: 1 }}>{e.camera.name}</T>
            <Switch
              value={!hidden.includes(e.camera.key)}
              onValueChange={() => toggleHidden(e.camera.key)}
              trackColor={{ true: p.accent }}
              accessibilityLabel={t.settings.cameras.showOnLive(e.camera.name)}
            />
          </View>
        ))}
      </Section>

      <Section>
        <Row label={nav.cameraGroups} onPress={() => router.push('/settings/groups')} last={!tablet} />
        {tablet && <Row label={nav.gridLayouts} onPress={() => router.push('/settings/grid')} />}
        {tablet && <Row label={nav.wallDisplay} onPress={() => router.push('/settings/wall')} last />}
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, minHeight: 52 },
  arrows: { flexDirection: 'row', marginLeft: -space.sm },
});
