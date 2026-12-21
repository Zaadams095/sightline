import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useScaledFont } from '@/components/ui/primitives';
import { space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** The sign-in provider's own sheet was closed by the user: not an error to show. */
export function cancelled(e: unknown): boolean {
  const code = (e as { code?: string } | null)?.code ?? '';
  return code === 'ERR_REQUEST_CANCELED' || code === 'ERR_CANCELED' || /cancel/i.test(String((e as Error | null)?.message ?? ''));
}

/** A full-width sign-in button with a provider mark (Apple, Google). */
export function SocialButton({
  label,
  onPress,
  busy,
  background,
  foreground,
  border,
  icon,
  badge,
}: {
  label: string;
  onPress: () => void;
  busy: boolean;
  background: string;
  foreground: string;
  border?: string;
  icon: React.ReactNode;
  /** A small tag on the corner, e.g. "Last used". */
  badge?: string;
}) {
  const p = usePalette();
  const tag = useScaledFont('caption');
  const font = useScaledFont('label');
  return (
    <Pressable
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      accessibilityState={{ busy }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, opacity: pressed ? 0.85 : 1 },
        border ? { borderWidth: StyleSheet.hairlineWidth, borderColor: border } : null,
      ]}>
      {busy ? (
        <ActivityIndicator color={foreground} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text
            maxFontSizeMultiplier={font.maxFontSizeMultiplier}
            style={[font.style, { color: foreground, fontSize: (16 * (font.style.fontSize ?? 13)) / 13, flexShrink: 1, textAlign: 'center' }]}>
            {label}
          </Text>
        </View>
      )}
      {badge && (
        <View style={[styles.badge, { backgroundColor: p.accent }]} pointerEvents="none">
          <Text maxFontSizeMultiplier={1.3} style={[tag.style, styles.badgeText, { color: p.accentText }]}>
            {badge}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: 14, paddingHorizontal: space.md, paddingVertical: 10, justifyContent: 'center' },
  badge: { position: 'absolute', top: -9, right: 12, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
});
