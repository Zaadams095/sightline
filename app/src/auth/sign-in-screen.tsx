import { useSignIn, useSignUp } from '@clerk/expo';
import * as Haptics from 'expo-haptics';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  ZoomIn,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { SignInHeroArt } from '@/auth/sign-in-hero-art';
import { SignInOpening, type RestPoint } from '@/auth/sign-in-opening';
import { SocialButton } from '@/auth/social-button';
import { AppleButton, GoogleButton } from '@/auth/social-buttons';
import { openingFrame } from '@/components/brand/opening-frame';
import { OPENING, OPENING_TOTAL, REST_MARK, REST_TILE, REST_TILE_RADIUS } from '@/components/brand/opening-timeline';
import { SightlineMark } from '@/components/brand/sightline-mark';
import { Button, T, useScaledFont } from '@/components/ui/primitives';
import { SymbolView } from '@/components/ui/symbol';
import { PRIVACY_URL, TERMS_URL } from '@/config';
import { useT } from '@/i18n/use-t';
import { useApp } from '@/state/store';
import { BRAND, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Never keep someone on the launch screen if the image or layout doesn't report in. */
const START_TIMEOUT_MS = 900;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** How far the sheet travels up as it appears. */
const SHEET_RISE = 56;
/** How long the ✓ shows on the button before the app takes over. */
const SUCCESS_HOLD_MS = 550;
const SHEET_RADIUS = 28;

/**
 * The first screen for someone who isn't signed in. It opens with the logo's short story
 * (sign-in-opening.tsx) straight out of the launch screen, then: Apple / Google, or an email
 * with a one-time code. One combined flow: a new email gets an account, a known one signs in.
 */
export function SignInScreen() {
  const p = usePalette();
  const t = useT();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const clock = useSharedValue(reduceMotion ? OPENING_TOTAL : 0);
  const [opening, setOpening] = useState(!reduceMotion);
  const [rest, setRest] = useState<RestPoint | null>(null);
  const [imageReady, setImageReady] = useState(false);
  const tileRef = useRef<View>(null);
  // Apple and Google come first; email waits behind its own button until it's wanted.
  const [emailOpen, setEmailOpen] = useState(false);
  const lastSignIn = useApp((s) => s.lastSignIn);

  // Where the tile is on screen decides where the logo glides to.
  const measureTile = (_: LayoutChangeEvent) => {
    tileRef.current?.measureInWindow((x, y, w, h) => setRest({ x: x + w / 2, y: y + h / 2 }));
  };

  useEffect(() => {
    if (!opening) {
      // Reduce Motion: straight to the finished screen.
      void SplashScreen.hideAsync();
      return;
    }
    const timer = setTimeout(() => setImageReady(true), START_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [opening]);

  useEffect(() => {
    if (!opening || !rest || !imageReady) return;
    // Our first frame is the launch screen's, so hiding it now can't be seen.
    void SplashScreen.hideAsync();
    const finish = () => setOpening(false);
    clock.value = withTiming(OPENING_TOTAL, { duration: OPENING_TOTAL, easing: Easing.linear }, (done) => {
      if (done) scheduleOnRN(finish);
    });
  }, [opening, rest, imageReady, clock]);

  const nameStyle = useAnimatedStyle(() => {
    const n = openingFrame(clock.value).name;
    return { opacity: n, transform: [{ translateY: OPENING.name.rise * (1 - n) }] };
  });
  // The sheet slides up from the bottom edge as the form's beat plays.
  const sheetStyle = useAnimatedStyle(() => {
    const f = openingFrame(clock.value).form;
    return { opacity: f, transform: [{ translateY: SHEET_RISE * (1 - f) }] };
  });

  const nameFont = useScaledFont('title');
  const bodyFont = useScaledFont('body');

  return (
    // The top half is always the launch screen's night, in light and dark mode alike, so the
    // opening hands over to it without a change of colour; the sheet below follows the theme.
    <View style={[styles.root, { backgroundColor: BRAND.night }]}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          bounces={false}>
          <View style={[styles.hero, { paddingTop: insets.top + space.xl }]}>
            <SignInHeroArt />
            {/* The logo on its tile. During the opening the copy above the screen stands in for it. */}
            <View ref={tileRef} onLayout={measureTile} style={styles.tileSlot}>
              {!opening && (
                <>
                  <View style={[styles.tile, { backgroundColor: BRAND.tile, borderColor: BRAND.tileEdge }]} />
                  <SightlineMark size={REST_MARK} style={styles.restMark} />
                </>
              )}
            </View>

            <Animated.View style={nameStyle}>
              <Text
                accessibilityRole="header"
                maxFontSizeMultiplier={nameFont.maxFontSizeMultiplier}
                style={[nameFont.style, styles.center, { color: BRAND.house }]}>
                Sightline
              </Text>
              <Text maxFontSizeMultiplier={bodyFont.maxFontSizeMultiplier} style={[bodyFont.style, styles.center, styles.tagline]}>
                {t.auth.subtitle}
              </Text>
            </Animated.View>
          </View>

          <Animated.View
            style={[
              styles.sheet,
              { backgroundColor: p.bg, borderColor: p.border, paddingBottom: insets.bottom + space.lg },
              sheetStyle,
            ]}>
            <View style={styles.buttons}>
              {AppleButton && <AppleButton />}
              <GoogleButton />
              {emailOpen ? (
                <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(220)}>
                  <EmailCodeForm />
                </Animated.View>
              ) : (
                <SocialButton
                  label={t.auth.continueEmail}
                  onPress={() => setEmailOpen(true)}
                  busy={false}
                  background={p.surfaceRaised}
                  foreground={p.text}
                  border={p.border}
                  icon={<SymbolView name="envelope" tintColor={p.text} size={20} />}
                  badge={lastSignIn === 'email' ? t.auth.lastUsed : undefined}
                />
              )}
            </View>
            {/* The small print sits at the bottom, out of the way. */}
            <Legal />
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>

      {opening && rest && <SignInOpening clock={clock} rest={rest} onImageReady={() => setImageReady(true)} />}
      {/* Until the tile has been measured, the launch screen's colour covers everything. */}
      {opening && !rest && <View style={[StyleSheet.absoluteFill, { backgroundColor: BRAND.night }]} pointerEvents="none" />}
    </View>
  );
}

function codeOf(e: unknown): string {
  if (!e || typeof e !== 'object') return '';
  const err = e as { code?: string; errors?: { code?: string }[] };
  return err.errors?.[0]?.code ?? err.code ?? '';
}

/**
 * Email, then a 6-digit code. The address is only checked once the field is left or Send is
 * tapped, never while typing. A new address quietly becomes a new account.
 */
function EmailCodeForm() {
  const p = usePalette();
  const t = useT();
  const body = useScaledFont('body');
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const setLast = useApp((s) => s.setLastSignIn);
  const [shakeStyle, shake] = useShake();
  const [email, setEmail] = useState('');
  const [checked, setChecked] = useState(false);
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // The code was right: the button turns into a ✓ for a moment, then the app opens.
  const [done, setDone] = useState(false);
  const reduceMotion = useReducedMotion();

  const celebrate = async () => {
    setDone(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (!reduceMotion) await new Promise((r) => setTimeout(r, SUCCESS_HOLD_MS));
  };

  const trimmed = email.trim();
  const emailOk = EMAIL_RE.test(trimmed);
  const showBad = checked && !emailOk;

  const send = async () => {
    setChecked(true);
    setMessage(null);
    if (!emailOk) return shake();
    setBusy(true);
    try {
      let { error } = await signIn.emailCode.sendCode({ emailAddress: trimmed });
      let nextMode: 'signIn' | 'signUp' = 'signIn';
      if (error && codeOf(error) === 'form_identifier_not_found') {
        // No account with this email yet: make one, with the same code step.
        nextMode = 'signUp';
        ({ error } = await signUp.create({ emailAddress: trimmed }));
        if (!error) ({ error } = await signUp.verifications.sendEmailCode());
      }
      if (error) {
        shake();
        setMessage(codeOf(error).startsWith('form_identifier') || codeOf(error).includes('email') ? t.auth.badEmail : t.auth.failed);
        return;
      }
      setMode(nextMode);
      setStep('code');
    } catch {
      setMessage(t.auth.failed);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setMessage(null);
    setBusy(true);
    try {
      const { error } = mode === 'signIn' ? await signIn.emailCode.sendCode() : await signUp.verifications.sendEmailCode();
      if (error) setMessage(t.auth.failed);
      else setNote(t.auth.resent);
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    const c = code.replace(/\D/g, '');
    if (c.length < 6) return;
    setMessage(null);
    setBusy(true);
    try {
      if (mode === 'signIn') {
        const { error } = await signIn.emailCode.verifyCode({ code: c });
        if (error) {
          shake();
          return setMessage(codeOf(error).includes('expired') ? t.auth.expiredCode : t.auth.wrongCode);
        }
        if (signIn.status !== 'complete') return setMessage(t.auth.needsMore);
        setLast('email');
        await celebrate();
        const result = await signIn.finalize();
        if (result.error) {
          setDone(false);
          setMessage(t.auth.failed);
        }
      } else {
        const { error } = await signUp.verifications.verifyEmailCode({ code: c });
        if (error) {
          shake();
          return setMessage(codeOf(error).includes('expired') ? t.auth.expiredCode : t.auth.wrongCode);
        }
        if (signUp.status !== 'complete') return setMessage(t.auth.needsMore);
        setLast('email');
        await celebrate();
        const result = await signUp.finalize();
        if (result.error) {
          setDone(false);
          setMessage(t.auth.failed);
        }
      }
      // Signed in: the app takes over from here (auth-gate.tsx).
    } catch {
      setDone(false);
      setMessage(t.auth.failed);
    } finally {
      setBusy(false);
    }
  };

  const input = [
    body.style,
    styles.input,
    { color: p.text, backgroundColor: p.bg, borderColor: showBad || (step === 'code' && message) ? p.danger : p.border },
  ];

  if (step === 'code') {
    return (
      <View style={styles.form}>
        <T v="heading">{t.auth.checkEmail}</T>
        <T muted>{t.auth.codeSent(trimmed)}</T>
        <Animated.View style={shakeStyle}>
          <TextInput
            value={code}
            onChangeText={(v) => {
              setCode(v);
              setMessage(null);
            }}
            onSubmitEditing={() => void verify()}
            accessibilityLabel={t.auth.codeLabel}
            placeholder="123456"
            placeholderTextColor={p.textMuted}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            maxFontSizeMultiplier={body.maxFontSizeMultiplier}
            style={[input, styles.code]}
          />
        </Animated.View>
        {message && <FieldError text={message} />}
        {done ? (
          <SuccessButton />
        ) : (
          <Button title={t.auth.verify} onPress={() => void verify()} loading={busy} disabled={code.replace(/\D/g, '').length < 6} />
        )}
        {note && !message && (
          <T v="caption" muted style={styles.center}>
            {note}
          </T>
        )}
        <View style={styles.links}>
          <Button kind="ghost" title={t.auth.resend} onPress={() => void resend()} disabled={busy} />
          <Button
            kind="ghost"
            title={t.auth.changeEmail}
            onPress={() => {
              setStep('email');
              setCode('');
              setMessage(null);
              setNote(null);
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.form}>
      <T v="label" muted>
        {t.auth.emailLabel}
      </T>
      <Animated.View style={shakeStyle}>
        <TextInput
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            setMessage(null);
            // Once it looks right again, drop the warning; a new one waits until they leave the field.
            if (checked && EMAIL_RE.test(v.trim())) setChecked(false);
          }}
          onBlur={() => trimmed && setChecked(true)}
          onSubmitEditing={() => void send()}
          accessibilityLabel={t.auth.emailLabel}
          accessibilityHint={showBad ? t.auth.badEmail : undefined}
          placeholder={t.auth.emailPlaceholder}
          placeholderTextColor={p.textMuted}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="send"
          autoFocus
          maxFontSizeMultiplier={body.maxFontSizeMultiplier}
          style={input}
        />
      </Animated.View>
      {(showBad || message) && <FieldError text={showBad ? t.auth.badEmail : (message ?? '')} />}
      <Button title={t.auth.sendCode} onPress={() => void send()} loading={busy} />
      <T v="caption" muted style={styles.center}>
        {t.auth.noPassword}
      </T>
      {/* Clerk's bot check mounts here when it needs to. */}
      <View nativeID="clerk-captcha" />
    </View>
  );
}

/** What's wrong with a field, right under it: an icon and a short line, both in the danger colour. */
function FieldError({ text }: { text: string }) {
  const p = usePalette();
  return (
    <Animated.View entering={FadeIn.duration(160)} style={styles.fieldError} accessibilityLiveRegion="polite">
      <SymbolView name="exclamationmark.circle.fill" tintColor={p.danger} size={18} />
      <T style={{ ...styles.fieldErrorText, color: p.danger }}>{text}</T>
    </Animated.View>
  );
}

/** Where the Continue button was: the same shape, now a ✓, while the app gets ready to open. */
function SuccessButton() {
  const p = usePalette();
  const t = useT();
  return (
    <View
      style={[styles.success, { backgroundColor: p.accent }]}
      accessible
      accessibilityRole="text"
      accessibilityLabel={t.auth.signedIn}
      accessibilityLiveRegion="polite">
      <Animated.View entering={ZoomIn.springify().damping(14)}>
        <SymbolView name="checkmark.circle.fill" tintColor={p.accentText} size={26} />
      </Animated.View>
    </View>
  );
}

/** A short side-to-side shake (and an error buzz) for a field that needs another look. */
function useShake() {
  const reduceMotion = useReducedMotion();
  const x = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const shake = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    if (reduceMotion) return;
    x.set(
      withSequence(
        withTiming(-8, { duration: 50 }),
        withRepeat(withTiming(8, { duration: 90 }), 3, true),
        withTiming(0, { duration: 50 }),
      ),
    );
  };
  return [style, shake] as const;
}

function Legal() {
  const p = usePalette();
  const t = useT();
  const cap = useScaledFont('caption');
  return (
    <Text maxFontSizeMultiplier={cap.maxFontSizeMultiplier} style={[cap.style, styles.center, { color: p.textMuted }]}>
      {t.auth.legalBefore}
      <Text style={{ color: p.accent }} accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}>
        {t.auth.terms}
      </Text>
      {t.auth.legalAnd}
      <Text style={{ color: p.accent }} accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}>
        {t.auth.privacy}
      </Text>
      {t.auth.legalAfter}
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1 },
  // Fills whatever the sheet leaves, with the logo and name sitting low, just above the sheet.
  hero: {
    flexGrow: 1,
    minHeight: 300,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingBottom: space.xl + SHEET_RADIUS,
  },
  tileSlot: { alignSelf: 'center', width: REST_TILE, height: REST_TILE, alignItems: 'center', justifyContent: 'center' },
  tile: { ...StyleSheet.absoluteFill, borderRadius: REST_TILE_RADIUS, borderWidth: 1 },
  restMark: { position: 'absolute', left: (REST_TILE - REST_MARK) / 2, top: (REST_TILE - REST_MARK) / 2 },
  center: { textAlign: 'center' },
  tagline: { color: BRAND.house, opacity: 0.72, marginTop: space.xs },
  // Overlaps the bottom of the hero so the night shows round its top corners.
  sheet: {
    marginTop: -SHEET_RADIUS,
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: space.lg + space.xs,
    paddingHorizontal: space.lg,
    gap: space.lg,
  },
  buttons: { gap: space.md },
  form: { gap: space.sm },
  fieldError: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xs },
  fieldErrorText: { flex: 1 },
  success: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: space.md, paddingVertical: 12 },
  code: { letterSpacing: 8, textAlign: 'center', fontVariant: ['tabular-nums'] },
  links: { gap: 0 },
});
