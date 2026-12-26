import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  LayoutAnimation,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type TextInputInstance,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthBackground, AuthButton, AuthInput, TempleMark } from '../components/AuthUI';
import { Icon, type IconName } from '../components/Icon';
import { Chip } from '../components/ui';
import { MEMBER_STATUS } from '../data/remote';
import { MemberMaster } from '../Services/Api';
import { sendNewMemberNotification } from '../Services/NotificationServices';
import { colors, gradients, radius, shadow } from '../theme';
import type { Member } from '../types/Login';
import { apiErrorMessage, toApiDate } from '../utils/apiFormat';

/* ------------------------------------------------------------------ *
 * New-member registration, before login. Fills the Member fields a
 * devotee can provide in four steps, then posts to the no-login signup
 * endpoint (MemberMaster/Member/WithoutAuth) as pending (status 1,
 * apvRemark "pending"). The role, photo and annual payment are left for
 * the committee, who approve the request.
 * ------------------------------------------------------------------ */

const STEPS: { key: string; title: string; sub: string; icon: IconName }[] = [
  { key: 'personal', title: 'Personal', sub: 'Tell us about yourself', icon: 'account-outline' },
  { key: 'contact', title: 'Contact', sub: 'How the temple can reach you', icon: 'phone-outline' },
  { key: 'account', title: 'Account', sub: 'Choose how you’ll sign in', icon: 'lock-outline' },
  { key: 'review', title: 'Review', sub: 'Check your details and send', icon: 'check-decagram-outline' },
];

const GENDERS = ['Male', 'Female', 'Other'];
const MARITAL = ['Unmarried', 'Married', 'Widowed'];

type Form = {
  fullname: string; fathers: string; gender: string; martialStatus: string;
  mobileNo: string; email: string; address: string;
  username: string; password: string; confirm: string;
};
type Errors = Partial<Record<keyof Form, string>>;

const EMPTY: Form = { fullname: '', fathers: '', gender: '', martialStatus: '', mobileNo: '', email: '', address: '', username: '', password: '', confirm: '' };

/** Indian mobile: keep the last 10 digits (drops +91 / 0 / spaces). */
const cleanMobile = (v: string) => v.replace(/\D/g, '').slice(-10);

function validate(step: number, f: Form): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (f.fullname.trim().length < 3) e.fullname = 'Enter your full name.';
    if (!f.gender) e.gender = 'Choose one.';
  } else if (step === 1) {
    if (!/^[6-9]\d{9}$/.test(cleanMobile(f.mobileNo))) e.mobileNo = 'Enter a valid 10-digit mobile number.';
    if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'This email doesn’t look right.';
    if (f.address.trim().length < 5) e.address = 'Enter your address.';
  } else if (step === 2) {
    if (!/^[a-zA-Z0-9._]{3,30}$/.test(f.username.trim())) e.username = '3–30 letters, numbers, dots or underscores; no spaces.';
    if (f.password.length < 6) e.password = 'At least 6 characters.';
    if (f.confirm !== f.password) e.confirm = 'Passwords don’t match.';
  }
  return e;
}

/** 0–3: too short, weak, fair, strong. */
function strength(p: string) {
  if (p.length < 6) return 0;
  let s = 1;
  if (p.length >= 8 && /[A-Z]/.test(p) && /[a-z]/.test(p)) s++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
}
const STRENGTH = [
  { label: 'Too short', color: colors.faint },
  { label: 'Weak', color: colors.red },
  { label: 'Fair', color: colors.gold },
  { label: 'Strong', color: colors.green },
];

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [confirmed, setConfirmed] = useState(false);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const scrollRef = useRef<ScrollViewInstance>(null);
  const fathersRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const addressRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  // Each step slides in from the side it's coming from.
  const [slide] = useState(() => new Animated.Value(1));
  const [dir, setDir] = useState(1);
  useEffect(() => {
    slide.setValue(0);
    Animated.timing(slide, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [step, slide]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const goTo = (next: number) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setDir(next > step ? 1 : -1);
    setStep(next);
    setSubmitError(null);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const next = () => {
    const e = validate(step, form);
    setErrors(e);
    if (Object.keys(e).length === 0) goTo(step + 1);
  };

  const back = () => (step === 0 ? router.back() : goTo(step - 1));

  const submit = async () => {
    // Re-check every step in case something was edited from the review.
    for (let s = 0; s < 3; s++) {
      const e = validate(s, form);
      if (Object.keys(e).length) {
        setErrors(e);
        goTo(s);
        return;
      }
    }
    if (!confirmed) {
      setSubmitError('Please confirm your details are correct.');
      return;
    }
    setSending(true);
    setSubmitError(null);
    const now = new Date();
    const name = form.fullname.trim().replace(/\s+/g, ' ');
    const member: Partial<Member> = {
      fullname: name,
      fathers: form.fathers.trim(),
      gender: form.gender,
      martialStatus: form.martialStatus,
      mobileNo: cleanMobile(form.mobileNo),
      email: form.email.trim(),
      address: form.address.trim(),
      username: form.username.trim(),
      password: form.password,
      joiningDate: toApiDate(now),
      createdBy: name,
      createdOn: now.toISOString(),
      updatedBy: name,
      updatedOn: now.toISOString(),
      // Waiting for the committee's approval. The role is assigned when they approve.
      status: MEMBER_STATUS.pending,
      apvRemark: 'pending',
      roleName: "USER",
    };
    try {
      await MemberMaster.signup(member);
      sendNewMemberNotification(member); // tell the Admin / President; best-effort
      LayoutAnimation.configureNext(LayoutAnimation.Presets.spring);
      setDone(true);
    } catch (e) {
      setSubmitError(apiErrorMessage(e, 'Couldn’t send your request. Check your connection and try again.'));
    } finally {
      setSending(false);
    }
  };

  // Built once per step change, not on every keystroke, so the card's native animation isn't re-attached while typing.
  const stepStyle = useMemo(
    () => ({
      opacity: slide,
      transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [36 * dir, 0] }) }],
    }),
    [slide, dir],
  );

  if (done) return <Success name={form.fullname.trim()} username={form.username.trim()} />;

  const s = STEPS[step];
  const pw = strength(form.password);

  return (
    <AuthBackground>
      {/* "padding" on both platforms: "height" resizes the screen as the keyboard opens, which can
          bounce back and forth on Android (edge-to-edge) and close the keyboard again. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={back} style={styles.round} hitSlop={8} accessibilityLabel={step === 0 ? 'Back to sign in' : 'Previous step'}>
            <Icon name="arrow-left" size={22} color={colors.brown} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Become a member</Text>
            <Text style={styles.headerSub}>Membership request · about 2 minutes</Text>
          </View>
          <TempleMark size={34} />
        </View>

        <StepProgress step={step} onJump={goTo} />

        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.card, stepStyle]}>
            <Text style={styles.cardTitle}>{s.sub}</Text>

            {step === 0 ? (
              <>
                <AuthInput icon="account-outline" label="Full name *" placeholder="e.g. Ramesh Kumar Agrawal" autoCapitalize="words" autoComplete="name" returnKeyType="next"
                  value={form.fullname} onChangeText={(v) => set('fullname', v)} error={errors.fullname} onSubmitEditing={() => fathersRef.current?.focus()} />
                <AuthInput ref={fathersRef} icon="account-supervisor-outline" label="Father’s / husband’s name" placeholder="Optional" autoCapitalize="words" returnKeyType="done"
                  value={form.fathers} onChangeText={(v) => set('fathers', v)} />
                <Text style={styles.label}>Gender *</Text>
                <View style={styles.chips}>
                  {GENDERS.map((g) => <Chip key={g} label={g} icon="check" selected={form.gender === g} onPress={() => set('gender', g)} />)}
                </View>
                {errors.gender ? <Text style={styles.fieldError}>{errors.gender}</Text> : null}
                <Text style={[styles.label, { marginTop: 14 }]}>Marital status</Text>
                <View style={styles.chips}>
                  {MARITAL.map((m) => <Chip key={m} label={m} icon="check" selected={form.martialStatus === m} onPress={() => set('martialStatus', form.martialStatus === m ? '' : m)} />)}
                </View>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <AuthInput icon="phone-outline" label="Mobile number *" placeholder="10-digit mobile" keyboardType="phone-pad" autoComplete="tel" maxLength={14} returnKeyType="next"
                  value={form.mobileNo} onChangeText={(v) => set('mobileNo', v)} error={errors.mobileNo} onSubmitEditing={() => emailRef.current?.focus()} />
                <AuthInput ref={emailRef} icon="email-outline" label="Email" placeholder="Optional" keyboardType="email-address" autoCapitalize="none" autoComplete="email" returnKeyType="next"
                  value={form.email} onChangeText={(v) => set('email', v)} error={errors.email} onSubmitEditing={() => addressRef.current?.focus()} />
                <AuthInput ref={addressRef} icon="map-marker-outline" label="Address *" placeholder="House, street, area, city" autoComplete="street-address" multiline
                  style={{ paddingTop: 14, textAlignVertical: 'top' }} value={form.address} onChangeText={(v) => set('address', v)} error={errors.address} />
              </>
            ) : null}

            {step === 2 ? (
              <>
                <AuthInput icon="at" label="Username *" placeholder="e.g. ramesh.agrawal" autoCapitalize="none" autoCorrect={false} autoComplete="username-new" returnKeyType="next"
                  value={form.username} onChangeText={(v) => set('username', v.replace(/\s/g, ''))} error={errors.username} onSubmitEditing={() => passwordRef.current?.focus()} />
                <AuthInput ref={passwordRef} icon="lock-outline" label="Password *" placeholder="At least 6 characters" password autoComplete="new-password" textContentType="newPassword" returnKeyType="next"
                  value={form.password} onChangeText={(v) => set('password', v)} error={errors.password} onSubmitEditing={() => confirmRef.current?.focus()} />
                {form.password ? (
                  <View style={styles.meter}>
                    {[1, 2, 3].map((n) => <View key={n} style={[styles.meterBar, { backgroundColor: pw >= n ? STRENGTH[pw].color : colors.line }]} />)}
                    <Text style={[styles.meterText, { color: STRENGTH[pw].color }]}>{STRENGTH[pw].label}</Text>
                  </View>
                ) : null}
                <AuthInput ref={confirmRef} icon="lock-check-outline" label="Confirm password *" placeholder="Type it again" password autoComplete="new-password" returnKeyType="done"
                  value={form.confirm} onChangeText={(v) => set('confirm', v)} error={errors.confirm} onSubmitEditing={next} />
                <View style={styles.tip}>
                  <Icon name="information-outline" size={16} color={colors.brownInk} />
                  <Text style={styles.tipText}>You’ll sign in with this username and password once the committee approves your request.</Text>
                </View>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <ReviewGroup title="Personal" onEdit={() => goTo(0)} rows={[
                  ['Full name', form.fullname.trim()],
                  ['Father’s / husband’s name', form.fathers.trim()],
                  ['Gender', form.gender],
                  ['Marital status', form.martialStatus],
                ]} />
                <ReviewGroup title="Contact" onEdit={() => goTo(1)} rows={[
                  ['Mobile', cleanMobile(form.mobileNo)],
                  ['Email', form.email.trim()],
                  ['Address', form.address.trim()],
                ]} />
                <ReviewGroup title="Account" onEdit={() => goTo(2)} rows={[
                  ['Username', form.username.trim()],
                  ['Password', '•'.repeat(Math.min(form.password.length, 12))],
                ]} />
                <Pressable
                  onPress={() => { setConfirmed((c) => !c); setSubmitError(null); }}
                  style={styles.confirm}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: confirmed }}
                >
                  <View style={[styles.box, confirmed && styles.boxOn]}>{confirmed ? <Icon name="check" size={15} color={colors.white} /> : null}</View>
                  <Text style={styles.confirmText}>I confirm these details are correct and agree to be contacted by the temple committee.</Text>
                </Pressable>
              </>
            ) : null}

            {submitError ? (
              <View style={styles.errorRow} accessibilityLiveRegion="polite">
                <Icon name="alert-circle-outline" size={16} color={colors.red} />
                <Text style={styles.errorText}>{submitError}</Text>
              </View>
            ) : null}
          </Animated.View>
          {step === 0 ? (
            <Pressable onPress={() => router.back()} style={styles.signin} hitSlop={8} accessibilityRole="link">
              <Text style={styles.signinText}>Already a member? <Text style={{ color: colors.ember, fontWeight: '700' }}>Sign in</Text></Text>
            </Pressable>
          ) : null}
        </ScrollView>

        {/* Footer actions */}
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          {step > 0 ? (
            <Pressable onPress={back} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Previous step">
              <Icon name="chevron-left" size={20} color={colors.brown} />
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            {step < 3 ? (
              <AuthButton label="Continue" icon="arrow-right" onPress={next} />
            ) : (
              <AuthButton label="Send request" icon="send" onPress={submit} loading={sending} />
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </AuthBackground>
  );
}

/**
 * Progress card: the current step's icon and name, a percentage, and a segmented bar that fills
 * smoothly. Finished segments show a tick and can be tapped to go back to that step.
 */
function StepProgress({ step, onJump }: { step: number; onJump: (i: number) => void }) {
  const [progress] = useState(() => new Animated.Value(step));
  useEffect(() => {
    Animated.timing(progress, { toValue: step, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [step, progress]);
  // Segment i fills as progress moves from i - 1 to i (so the current step's segment is full).
  const fills = useMemo(
    () => STEPS.map((_, i) => progress.interpolate({ inputRange: [i - 1, i], outputRange: [0, 1], extrapolate: 'clamp' })),
    [progress],
  );

  const current = STEPS[step];
  const nextStep = STEPS[step + 1];
  const percent = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <View
      style={styles.progressCard}
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step + 1} of ${STEPS.length}, ${current.title}`}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View style={styles.progressHead}>
        <LinearGradient colors={gradients.saffron} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.progressIcon}>
          <Icon name={current.icon} size={22} color={colors.white} />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          <Text style={styles.progressEyebrow}>STEP {step + 1} OF {STEPS.length}</Text>
          <Text style={styles.progressTitle}>{current.title} details</Text>
          <Text style={styles.progressNext} numberOfLines={1}>{nextStep ? `Next: ${nextStep.title}` : 'Last step — send your request'}</Text>
        </View>
        <View style={styles.percent}>
          <Text style={styles.percentText}>{percent}%</Text>
        </View>
      </View>

      <View style={styles.segments}>
        {STEPS.map((st, i) => {
          const isDone = i < step;
          const isCurrent = i === step;
          return (
            <Pressable
              key={st.key}
              onPress={() => onJump(i)}
              disabled={!isDone}
              style={styles.segment}
              hitSlop={{ top: 8, bottom: 8 }}
              accessibilityRole="button"
              accessibilityLabel={isDone ? `${st.title}, done. Go back to this step` : st.title}
              accessibilityState={{ disabled: !isDone, selected: isCurrent }}
            >
              <View style={styles.track}>
                <Animated.View style={[styles.fill, isDone && styles.fillDone, { transform: [{ scaleX: fills[i] }] }]} />
              </View>
              <View style={styles.segLabelRow}>
                {isDone ? <Icon name="check-circle" size={12} color={colors.green} /> : null}
                <Text style={[styles.segLabel, isDone && styles.segLabelDone, isCurrent && styles.segLabelCurrent]} numberOfLines={1}>
                  {st.title}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ReviewGroup({ title, rows, onEdit }: { title: string; rows: [string, string][]; onEdit: () => void }) {
  return (
    <View style={styles.review}>
      <View style={styles.reviewHead}>
        <Text style={styles.reviewTitle}>{title}</Text>
        <Pressable onPress={onEdit} hitSlop={8} style={styles.editLink} accessibilityRole="button" accessibilityLabel={`Edit ${title.toLowerCase()} details`}>
          <Icon name="pencil-outline" size={14} color={colors.ember} />
          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>
      {rows.map(([k, v]) => (
        <View key={k} style={styles.reviewRow}>
          <Text style={styles.reviewKey}>{k}</Text>
          <Text style={styles.reviewVal}>{v || '—'}</Text>
        </View>
      ))}
    </View>
  );
}

/** Shown after the request is sent. */
function Success({ name, username }: { name: string; username: string }) {
  const insets = useSafeAreaInsets();
  const [pop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start();
  }, [pop]);
  const first = name.split(' ')[0] || 'Devotee';
  return (
    <AuthBackground>
      <View style={[styles.successWrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}>
        <Animated.View style={[styles.successBadge, { opacity: pop, transform: [{ scale: pop }] }]}>
          <Icon name="check-bold" size={52} color={colors.white} />
        </Animated.View>
        <Text style={styles.successTitle}>Request sent, {first}! 🙏</Text>
        <Text style={styles.successBody}>
          The temple committee will review your membership. Once approved, sign in with your username
          <Text style={{ fontWeight: '700', color: colors.ink }}> {username}</Text> and the password you chose.
        </Text>
        <View style={styles.successSteps}>
          {[
            { icon: 'send-check-outline' as const, text: 'Request sent to the committee' },
            { icon: 'account-search-outline' as const, text: 'Committee reviews your details' },
            { icon: 'login' as const, text: 'Sign in once you’re approved' },
          ].map((it, i) => (
            <View key={it.text} style={styles.successRow}>
              <View style={[styles.successIcon, i === 0 && { backgroundColor: colors.green }]}>
                <Icon name={it.icon} size={17} color={i === 0 ? colors.white : colors.brownInk} />
              </View>
              <Text style={styles.successText}>{it.text}</Text>
            </View>
          ))}
        </View>
        <View style={{ alignSelf: 'stretch', marginTop: 28 }}>
          <AuthButton label="Back to sign in" icon="login" onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))} />
        </View>
      </View>
    </AuthBackground>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 10 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center', ...shadow(1) },
  headerTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  headerSub: { fontSize: 12.5, color: colors.brownInk, marginTop: 1, fontWeight: '600' },

  progressCard: { marginHorizontal: 18, marginTop: 4, marginBottom: 14, padding: 14, borderRadius: radius.xl, backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1, borderColor: 'rgba(242,140,40,0.15)', ...shadow(2) },
  progressHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  progressIcon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  progressEyebrow: { fontSize: 10.5, fontWeight: '800', color: colors.ember, letterSpacing: 1.2 },
  progressTitle: { fontSize: 16.5, fontWeight: '800', color: colors.ink, marginTop: 1 },
  progressNext: { fontSize: 12, color: colors.muted, marginTop: 1 },
  percent: { minWidth: 52, height: 30, paddingHorizontal: 10, borderRadius: radius.pill, backgroundColor: colors.saffronSoft, alignItems: 'center', justifyContent: 'center' },
  percentText: { fontSize: 13, fontWeight: '800', color: colors.ember },
  segments: { flexDirection: 'row', gap: 6, marginTop: 14 },
  segment: { flex: 1 },
  track: { height: 6, borderRadius: 3, backgroundColor: '#F1E4D6', overflow: 'hidden' },
  fill: { flex: 1, borderRadius: 3, backgroundColor: colors.saffron, transformOrigin: 'left' },
  fillDone: { backgroundColor: colors.green },
  segLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 6 },
  segLabel: { fontSize: 11, fontWeight: '600', color: colors.muted },
  segLabelDone: { color: colors.green },
  segLabelCurrent: { color: colors.ember, fontWeight: '800' },

  card: { backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: radius.xl, borderWidth: 1, borderColor: 'rgba(242,140,40,0.15)', padding: 20, ...shadow(3) },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, marginBottom: 18 },
  label: { fontSize: 12.5, fontWeight: '600', color: colors.inkSoft, marginBottom: 8, marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fieldError: { color: colors.red, fontSize: 12, marginTop: 6, marginLeft: 2 },

  meter: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -6, marginBottom: 14, marginLeft: 2 },
  meterBar: { flex: 1, height: 4, borderRadius: 2 },
  meterText: { fontSize: 11.5, fontWeight: '700', width: 62, textAlign: 'right' },
  tip: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.cream, borderWidth: 1, borderColor: '#F3DCC3' },
  tipText: { flex: 1, fontSize: 12.5, color: colors.inkSoft, lineHeight: 18 },

  review: { borderRadius: radius.md, backgroundColor: colors.cream, padding: 14, marginBottom: 12 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  reviewTitle: { flex: 1, fontSize: 12, fontWeight: '800', color: colors.brownInk, letterSpacing: 0.8, textTransform: 'uppercase' },
  editLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  editText: { color: colors.ember, fontSize: 13, fontWeight: '700' },
  reviewRow: { flexDirection: 'row', gap: 12, paddingVertical: 5 },
  reviewKey: { width: 120, fontSize: 13, color: colors.muted },
  reviewVal: { flex: 1, fontSize: 13.5, color: colors.ink, fontWeight: '600' },
  confirm: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 4, paddingVertical: 6 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: colors.saffron, borderColor: colors.saffron },
  confirmText: { flex: 1, fontSize: 13, color: colors.inkSoft, lineHeight: 19 },

  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, padding: 10, borderRadius: radius.sm, backgroundColor: '#FFF1F0' },
  errorText: { color: colors.red, fontSize: 13, flex: 1 },

  footer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingTop: 12, backgroundColor: 'rgba(255,247,238,0.92)', borderTopWidth: 1, borderTopColor: '#F3DCC3' },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 54, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1.5, borderColor: '#EBD3BA', backgroundColor: colors.white },
  backText: { color: colors.brown, fontSize: 15, fontWeight: '700' },
  signin: { alignSelf: 'center', marginTop: 18 },
  signinText: { fontSize: 13.5, color: colors.inkSoft },

  successWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  successBadge: { width: 104, height: 104, borderRadius: 52, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', borderWidth: 6, borderColor: 'rgba(255,255,255,0.9)', ...shadow(3, colors.green) },
  successTitle: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: 22, textAlign: 'center' },
  successBody: { fontSize: 14.5, color: colors.inkSoft, textAlign: 'center', lineHeight: 21, marginTop: 10 },
  successSteps: { alignSelf: 'stretch', marginTop: 24, padding: 16, gap: 12, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.9)', ...shadow(1) },
  successRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  successIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.creamDeep, alignItems: 'center', justifyContent: 'center' },
  successText: { flex: 1, fontSize: 14, color: colors.ink, fontWeight: '500' },
});
