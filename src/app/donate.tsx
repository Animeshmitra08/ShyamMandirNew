import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DonateSheet, type DonateIntent } from '../components/DonateSheet';
import { Icon, type IconName } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { Card, PressableScale, SectionTitle } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { annualTotal, txTime, useMyTransactions } from '../data/remote';
import { colors, tints, type TintName } from '../theme';
import { inr, shortDate } from '../utils/format';

const PURPOSES: { title: string; purpose: string; body: string; icon: IconName; tint: TintName; suggested: number }[] = [
  { title: 'General Donation', purpose: 'General', body: 'Where the temple needs it most', icon: 'hand-heart', tint: 'orange', suggested: 101 },
  { title: 'Annadan Seva', purpose: 'Annadan', body: 'Prasad and bhandara for devotees', icon: 'pot-steam', tint: 'green', suggested: 251 },
  { title: 'Shringar Seva', purpose: 'Shringar', body: 'Flowers and adornment for Baba Shyam', icon: 'flower', tint: 'rose', suggested: 501 },
  { title: 'Gau Seva', purpose: 'Gau Seva', body: 'Fodder and care for the gaushala', icon: 'cow', tint: 'brown', suggested: 251 },
  { title: 'Mandir Nirman', purpose: 'Construction', body: 'Temple building and upkeep', icon: 'home-city-outline', tint: 'blue', suggested: 1100 },
];

export default function Donate() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data: transactions } = useMyTransactions(user);
  const [intent, setIntent] = useState<DonateIntent | null>(null);
  const recent = transactions.slice(0, 3);

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Donate" subtitle="Support the temple" leading="back">
        <View style={styles.summary}>
          <View>
            <Text style={styles.sumLabel}>Your offerings this year</Text>
            <Text style={styles.sumValue}>{inr(annualTotal(transactions))}</Text>
          </View>
          <Icon name="hands-pray" size={40} color="rgba(255,255,255,0.35)" />
        </View>
      </ScreenHeader>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 + insets.bottom }}>
        <SectionTitle icon="gift-outline" title="Choose a cause" style={{ marginBottom: 12, marginHorizontal: 2 }} />
        <View style={{ gap: 10 }}>
          {PURPOSES.map((p) => (
            <PressableScale key={p.title} onPress={() => setIntent({ kind: 'donation', title: p.title, purpose: p.purpose, suggested: p.suggested })} scaleTo={0.98} accessibilityLabel={p.title}>
              <Card style={styles.row}>
                <View style={[styles.icon, { backgroundColor: tints[p.tint].bg }]}>
                  <Icon name={p.icon} size={24} color={tints[p.tint].fg} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{p.title}</Text>
                  <Text style={styles.body}>{p.body}</Text>
                </View>
                <Icon name="chevron-right" size={22} color={colors.faint} />
              </Card>
            </PressableScale>
          ))}
        </View>

        {recent.length ? (
          <>
            <SectionTitle icon="history" title="Recent" action="All receipts" onAction={() => router.push('/transactions')} style={{ marginTop: 26, marginBottom: 12, marginHorizontal: 2 }} />
            <Card>
              {recent.map((t, i) => (
                <View key={t.id || t.transactionId} style={[styles.recent, i < recent.length - 1 && styles.divider]}>
                  <Text style={styles.recentTitle} numberOfLines={1}>{t.accountHolderName || 'Offering'}</Text>
                  <Text style={styles.recentDate}>{txTime(t) ? shortDate(new Date(txTime(t))) : ''}</Text>
                  <Text style={styles.recentAmt}>{inr(t.transAmount)}</Text>
                </View>
              ))}
            </Card>
          </>
        ) : null}
        <Text style={styles.foot}>Donations to the trust may be eligible for tax benefits. Ask the temple office for an 80G receipt.</Text>
      </ScrollView>
      <DonateSheet intent={intent} onClose={() => setIntent(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  sumLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5 },
  sumValue: { color: colors.white, fontSize: 28, fontWeight: '800', marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 },
  icon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15.5, fontWeight: '700', color: colors.ink },
  body: { fontSize: 12.5, color: colors.muted, marginTop: 2 },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 13 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  recentTitle: { flex: 1, fontSize: 14, color: colors.ink, fontWeight: '500' },
  recentDate: { fontSize: 12, color: colors.muted },
  recentAmt: { fontSize: 14, fontWeight: '700', color: colors.brown, minWidth: 64, textAlign: 'right' },
  foot: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 22, lineHeight: 18, paddingHorizontal: 12 },
});
