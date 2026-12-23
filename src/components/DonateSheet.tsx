import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useProfile } from '../context/AuthContext';
import { colors } from '../theme';
import type { PayMethod, Seva, SevaReceipt } from '../types';
import { addDays, dayShort, inr, mediumDate, startOfDay, uid } from '../utils/format';
import { BottomSheet } from './BottomSheet';
import { Icon, type IconName } from './Icon';
import { Button } from './ui';

export type DonateIntent = { kind: 'donation' | 'seva'; title: string; purpose: string; seva?: Seva; suggested?: number };

const PRESETS = [51, 101, 251, 501, 1100, 2100];
const METHODS: { key: PayMethod; icon: IconName; hint: string }[] = [
  { key: 'UPI', icon: 'qrcode-scan', hint: 'GPay, PhonePe, Paytm' },
  { key: 'Card', icon: 'credit-card-outline', hint: 'Debit or credit' },
  { key: 'Net Banking', icon: 'bank-outline', hint: 'All major banks' },
];

/**
 * Checkout for donations and seva bookings. Payment is simulated —
 * replace `pay()` with your gateway (e.g. Razorpay / Cashfree) and record the
 * transaction only after the gateway confirms success.
 */
export function DonateSheet({ intent, onClose }: { intent: DonateIntent | null; onClose: () => void }) {
  const last = useRef<DonateIntent | null>(intent);
  if (intent) last.current = intent;
  const it = last.current;
  const profileName = useProfile()?.name ?? '';

  const [step, setStep] = useState<'form' | 'processing' | 'success'>('form');
  const [amount, setAmount] = useState(101);
  const [custom, setCustom] = useState('');
  const [qty, setQty] = useState(1);
  const [dateIdx, setDateIdx] = useState(0);
  const [name, setName] = useState(profileName);
  const [method, setMethod] = useState<PayMethod>('UPI');
  const [tx, setTx] = useState<SevaReceipt | null>(null);
  const check = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (intent) {
      setStep('form');
      setAmount(intent.suggested ?? 101);
      setCustom('');
      setQty(1);
      setDateIdx(0);
      setName(profileName);
      setMethod('UPI');
      setTx(null);
      check.setValue(0);
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [intent, profileName, check]);

  const dates = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(startOfDay(new Date()), i)), [intent]);
  const seva = it?.kind === 'seva' ? it.seva : undefined;
  const customValue = Number(custom.replace(/[^0-9]/g, '')) || 0;
  const total = seva ? seva.price * qty : custom ? customValue : amount;
  const valid = total >= 1 && name.trim().length > 1;

  const pay = () => {
    if (!it || !valid) return;
    Keyboard.dismiss();
    setStep('processing');
    timer.current = setTimeout(() => {
      // Demo only: this receipt is shown on the success screen and is NOT sent to
      // /PaymentTransaction. Record the transaction there once a real gateway confirms payment.
      const t: SevaReceipt = {
        id: uid('t'),
        createdAt: Date.now(),
        status: 'success',
        receiptNo: `SM${String(new Date().getFullYear()).slice(2)}${Math.floor(100000 + Math.random() * 899999)}`,
        kind: it.kind,
        title: it.title,
        purpose: it.purpose,
        amount: total,
        method,
        devoteeName: name.trim(),
        sevaDate: seva ? dates[dateIdx].getTime() : undefined,
        quantity: seva ? qty : undefined,
      };
      setTx(t);
      setStep('success');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Animated.spring(check, { toValue: 1, useNativeDriver: true, bounciness: 14, speed: 10 }).start();
    }, 1500);
  };

  return (
    <BottomSheet visible={!!intent} onClose={onClose} dismissable={step !== 'processing'}>
      {step === 'success' && tx ? (
        <View style={styles.success}>
          <Animated.View style={[styles.checkCircle, { transform: [{ scale: check }] }]}>
            <Icon name="check" size={44} color={colors.white} />
          </Animated.View>
          <Text style={styles.successTitle}>{seva ? 'Seva booked' : 'Thank you for your offering'}</Text>
          <Text style={styles.successAmt}>{inr(tx.amount)}</Text>
          <Text style={styles.successSub}>
            {tx.title}
            {seva && tx.sevaDate ? ` on ${mediumDate(new Date(tx.sevaDate))}` : ''}
          </Text>
          <View style={styles.receiptBox}>
            <Text style={styles.receiptLabel}>Demo receipt number</Text>
            <Text style={styles.receiptNo}>{tx.receiptNo}</Text>
          </View>
          <Text style={styles.blessing}>जय श्री श्याम 🙏</Text>
          <Text style={styles.secure}>Demo checkout: nothing was charged or recorded.</Text>
          <Button label="Done" style={{ marginTop: 16, alignSelf: 'stretch' }} onPress={onClose} />
        </View>
      ) : step === 'processing' ? (
        <View style={styles.processing}>
          <ActivityIndicator size="large" color={colors.saffron} />
          <Text style={styles.procTitle}>Processing {inr(total)}</Text>
          <Text style={styles.procSub}>Confirming with {method}. Keep the app open.</Text>
        </View>
      ) : it ? (
        <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 6 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>{seva ? `Book ${seva.name}` : it.title}</Text>
          <Text style={styles.sub}>{seva ? `${[seva.description, seva.timeLabel, seva.pandit && `with ${seva.pandit}`].filter(Boolean).join(' · ')}` : 'Your offering supports daily seva, bhog and temple upkeep.'}</Text>

          {seva ? (
            <>
              <Text style={styles.label}>Choose a date</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {dates.map((d, i) => {
                  const on = i === dateIdx;
                  return (
                    <Pressable key={d.toISOString()} onPress={() => setDateIdx(i)} style={[styles.dateChip, on && styles.on]}>
                      <Text style={[styles.dateDow, on && styles.onText]}>{i === 0 ? 'Today' : dayShort(d)}</Text>
                      <Text style={[styles.dateNum, on && styles.onText]}>{d.getDate()}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Text style={styles.label}>Number of sevas</Text>
              <View style={styles.qtyRow}>
                <Pressable onPress={() => setQty((q) => Math.max(1, q - 1))} style={styles.qtyBtn} accessibilityLabel="Decrease">
                  <Icon name="minus" size={20} color={colors.brown} />
                </Pressable>
                <Text style={styles.qty}>{qty}</Text>
                <Pressable onPress={() => setQty((q) => Math.min(21, q + 1))} style={styles.qtyBtn} accessibilityLabel="Increase">
                  <Icon name="plus" size={20} color={colors.brown} />
                </Pressable>
                <Text style={styles.qtyHint}>× {inr(seva.price)}</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.label}>Amount</Text>
              <View style={styles.grid}>
                {PRESETS.map((p) => {
                  const on = !custom && amount === p;
                  return (
                    <Pressable key={p} onPress={() => { setAmount(p); setCustom(''); }} style={[styles.amt, on && styles.on]}>
                      <Text style={[styles.amtText, on && styles.onText]}>{inr(p)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={[styles.field, !!custom && { borderColor: colors.saffron }]}>
                <Text style={styles.rupee}>₹</Text>
                <TextInput value={custom} onChangeText={setCustom} placeholder="Enter another amount" placeholderTextColor={colors.faint} keyboardType="number-pad" style={styles.fieldInput} maxLength={7} />
              </View>
            </>
          )}

          <Text style={styles.label}>Name on receipt</Text>
          <View style={styles.field}>
            <Icon name="account-outline" size={18} color={colors.muted} />
            <TextInput value={name} onChangeText={setName} placeholder="Devotee name" placeholderTextColor={colors.faint} style={styles.fieldInput} />
          </View>

          <Text style={styles.label}>Pay with</Text>
          {METHODS.map((m) => {
            const on = method === m.key;
            return (
              <Pressable key={m.key} onPress={() => setMethod(m.key)} style={[styles.method, on && { borderColor: colors.saffron, backgroundColor: colors.cream }]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                <Icon name={m.icon} size={22} color={on ? colors.ember : colors.inkSoft} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.methodName}>{m.key}</Text>
                  <Text style={styles.methodHint}>{m.hint}</Text>
                </View>
                <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} size={22} color={on ? colors.saffron : colors.faint} />
              </Pressable>
            );
          })}

          <Button label={`Pay ${inr(total)}`} icon="lock-outline" onPress={pay} disabled={!valid} style={{ marginTop: 18 }} />
          <Text style={styles.secure}>Demo checkout. No money is charged.</Text>
        </ScrollView>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '700', color: colors.ink },
  sub: { fontSize: 13, color: colors.muted, marginTop: 4, lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '700', color: colors.inkSoft, marginTop: 18, marginBottom: 8 },
  dateChip: { width: 58, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: '#EADCCD', alignItems: 'center', backgroundColor: colors.white },
  dateDow: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  dateNum: { fontSize: 18, color: colors.ink, fontWeight: '700', marginTop: 2 },
  on: { backgroundColor: colors.brown, borderColor: colors.brown },
  onText: { color: colors.white },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  qtyBtn: { width: 42, height: 42, borderRadius: 12, borderWidth: 1, borderColor: '#EADCCD', alignItems: 'center', justifyContent: 'center' },
  qty: { fontSize: 20, fontWeight: '700', color: colors.ink, minWidth: 24, textAlign: 'center' },
  qtyHint: { fontSize: 14, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amt: { width: '31.5%', paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#EADCCD', alignItems: 'center', backgroundColor: colors.white },
  amtText: { fontSize: 15, fontWeight: '700', color: colors.ink },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#EADCCD', borderRadius: 12, paddingHorizontal: 12, marginTop: 8, height: 48, backgroundColor: colors.white },
  rupee: { fontSize: 16, fontWeight: '700', color: colors.muted },
  fieldInput: { flex: 1, fontSize: 15, color: colors.ink, height: '100%' },
  method: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#EADCCD', borderRadius: 14, padding: 12, marginBottom: 8 },
  methodName: { fontSize: 14.5, fontWeight: '600', color: colors.ink },
  methodHint: { fontSize: 12, color: colors.muted },
  secure: { fontSize: 11.5, color: colors.muted, textAlign: 'center', marginTop: 10 },
  processing: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  procTitle: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 18 },
  procSub: { fontSize: 13, color: colors.muted, marginTop: 6 },
  success: { alignItems: 'center', padding: 22, paddingTop: 14 },
  checkCircle: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  successTitle: { fontSize: 19, fontWeight: '700', color: colors.ink, marginTop: 16 },
  successAmt: { fontSize: 30, fontWeight: '800', color: colors.brown, marginTop: 6 },
  successSub: { fontSize: 13.5, color: colors.muted, marginTop: 4, textAlign: 'center' },
  receiptBox: { marginTop: 16, backgroundColor: colors.cream, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 18, alignItems: 'center' },
  receiptLabel: { fontSize: 11, color: colors.muted },
  receiptNo: { fontSize: 16, fontWeight: '700', color: colors.ink, letterSpacing: 1, marginTop: 2 },
  blessing: { fontSize: 15, color: colors.brownInk, marginTop: 14, fontWeight: '600' },
});
