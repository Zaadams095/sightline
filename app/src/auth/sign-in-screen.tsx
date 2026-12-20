import { useSignIn, useSignUp } from '@clerk/expo';
import * as SplashScreen from 'expo-splash-screen';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { SignInOpening, type RestPoint } from '@/auth/sign-in-opening';
import { AppleButton, GoogleButton } from '@/auth/social-buttons';
import { openingFrame } from '@/components/brand/opening-frame';
import { OPENING, OPENING_TOTAL, REST_MARK, REST_TILE, REST_TILE_RADIUS } from '@/components/brand/opening-timeline';
import { SightlineMark } from '@/components/brand/sightline-mark';
import { Button, T, useScaledFont } from '@/components/ui/primitives';
import { PRIVACY_URL, TERMS_URL } from '@/config';
import { useT } from '@/i18n/use-t';
import { BRAND, space } from '@/theme/tokens';
import { usePalette } from '@/theme/use-palette';

/** Never keep someone on the launch screen if the image or layout doesn't report in. */
const START_TIMEOUT_MS = 900;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
  const formStyle = useAnimatedStyle(() => {
    const f = openingFrame(clock.value).form;
    return { opacity: f, transform: [{ translateY: OPENING.form.rise * (1 - f) }] };
  });

  const nameFont = useScaledFont('title');

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive">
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
              style={[nameFont.style, styles.name, { color: p.text }]}>
              Sightline
            </Text>
            <T muted style={styles.center}>
              {t.auth.subtitle}
            </T>
          </Animated.View>

          <Animated.View style={[styles.formWrap, formStyle]}>
            <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
              {AppleButton && <AppleButton />}
              <GoogleButton />
              <View style={styles.orRow}>
                <View style={[styles.rule, { backgroundColor: p.border }]} />
                <T v="caption" muted>
                  {t.auth.or}
                </T>
                <View style={[styles.rule, { backgroundColor: p.border }]} />
              </View>
              <EmailCodeForm />
            </View>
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
  const [email, setEmail] = useState('');
  const [checked, setChecked] = useState(false);
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const trimmed = email.trim();
  const emailOk = EMAIL_RE.test(trimmed);
  const showBad = checked && !emailOk;

  const send = async () => {
    setChecked(true);
    setMessage(null);
    if (!emailOk) return;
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
        if (error) return setMessage(codeOf(error).includes('expired') ? t.auth.expiredCode : t.auth.wrongCode);
        if (signIn.status !== 'complete') return setMessage(t.auth.needsMore);
        const done = await signIn.finalize();
        if (done.error) setMessage(t.auth.failed);
      } else {
        const { error } = await signUp.verifications.verifyEmailCode({ code: c });
        if (error) return setMessage(codeOf(error).includes('expired') ? t.auth.expiredCode : t.auth.wrongCode);
        if (signUp.status !== 'complete') return setMessage(t.auth.needsMore);
        const done = await signUp.finalize();
        if (done.error) setMessage(t.auth.failed);
      }
      // Signed in: the app takes over from here (auth-gate.tsx).
    } catch {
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
        {message && <T style={{ color: p.danger }}>{message}</T>}
        <Button title={t.auth.verify} onPress={() => void verify()} loading={busy} disabled={code.replace(/\D/g, '').length < 6} />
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
        maxFontSizeMultiplier={body.maxFontSizeMultiplier}
        style={input}
      />
      {(showBad || message) && <T style={{ color: p.danger }}>{showBad ? t.auth.badEmail : message}</T>}
      <Button title={t.auth.sendCode} onPress={() => void send()} loading={busy} />
      <T v="caption" muted style={styles.center}>
        {t.auth.noPassword}
      </T>
      {/* Clerk's bot check mounts here when it needs to. */}
      <View nativeID="clerk-captcha" />
    </View>
  );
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
  content: { flexGrow: 1, paddingHorizontal: space.lg, gap: space.lg, alignItems: 'stretch' },
  tileSlot: { alignSelf: 'center', width: REST_TILE, height: REST_TILE, alignItems: 'center', justifyContent: 'center' },
  tile: { ...StyleSheet.absoluteFill, borderRadius: REST_TILE_RADIUS, borderWidth: 1 },
  restMark: { position: 'absolute', left: (REST_TILE - REST_MARK) / 2, top: (REST_TILE - REST_MARK) / 2 },
  name: { textAlign: 'center' },
  center: { textAlign: 'center' },
  formWrap: { gap: space.lg },
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.md },
  orRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginVertical: space.xs },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  form: { gap: space.sm },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: space.md, paddingVertical: 12 },
  code: { letterSpacing: 8, textAlign: 'center', fontVariant: ['tabular-nums'] },
  links: { gap: 0 },
});
