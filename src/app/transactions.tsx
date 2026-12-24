import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet } from '../components/BottomSheet';
import { Icon } from '../components/Icon';
import { RemoteState } from '../components/RemoteState';
import { ScreenHeader } from '../components/ScreenHeader';
import { ListRowsSkeleton } from '../components/Skeleton';
import { Button, Card, EmptyState } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { annualTotal, txTime, useMyTransactions } from '../data/remote';
import { colors, tints } from '../theme';
import type { Transaction } from '../types/TransactionTypes';
import { inr, mediumDate } from '../utils/format';

const txDate = (t: Transaction) => {
  const ms = txTime(t);
  return ms ? mediumDate(new Date(ms)) : '—';
};

function receiptText(t: Transaction) {
  return [
    'Shyam Mandir — Receipt',
    `Transaction ID: ${t.transactionId || t.id}`,
    `Date: ${txDate(t)}`,
    `Devotee: ${t.accountHolderName || '—'}`,
    `Amount: ${inr(t.transAmount, true)}`,
    '',
    'जय श्री श्याम 🙏',
  ].join('\n');
}

export default function Transactions() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { data: all, loading, error, reload } = useMyTransactions(user);
  const [open, setOpen] = useState<Transaction | null>(null);
  const [last, setLast] = useState<Transaction | null>(null);
  const total = all.reduce((n, t) => n + t.transAmount, 0);

  const show = (t: Transaction) => {
    setLast(t);
    setOpen(t);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScreenHeader title="Transactions" subtitle="Donations & seva receipts" leading="back">
        <View style={styles.summary}>
          {[
            { v: inr(total), l: 'Total offered' },
            { v: inr(annualTotal(all)), l: 'Last 12 months' },
            { v: String(all.length), l: 'Receipts' },
          ].map((s, i) => (
            <View key={s.l} style={[styles.sumCell, i > 0 && styles.sumDivider]}>
              <Text style={styles.sumValue} numberOfLines={1} adjustsFontSizeToFit>{s.v}</Text>
              <Text style={styles.sumLabel}>{s.l}</Text>
            </View>
          ))}
        </View>
      </ScreenHeader>
      <FlatList
        data={all}
        keyExtractor={(t) => t.id || t.transactionId}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 + insets.bottom }}
        refreshControl={<RefreshControl refreshing={loading && all.length > 0} onRefresh={reload} tintColor={colors.saffron} colors={[colors.saffron]} />}
        renderItem={({ item }) => (
          <Pressable onPress={() => show(item)} accessibilityLabel={`Offering of ${inr(item.transAmount)} on ${txDate(item)}`}>
            <Card style={styles.row}>
              <View style={[styles.icon, { backgroundColor: tints.green.bg }]}>
                <Icon name="gift" size={20} color={tints.green.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title} numberOfLines={1}>{item.accountHolderName || 'Offering'}</Text>
                <Text style={styles.meta} numberOfLines={1}>{txDate(item)}{item.transactionId ? ` · ${item.transactionId}` : ''}</Text>
              </View>
              <Text style={styles.amount}>{inr(item.transAmount)}</Text>
            </Card>
          </Pressable>
        )}
        ListEmptyComponent={
          <RemoteState
            loading={loading && all.length === 0}
            error={error}
            onRetry={reload}
            skeleton={<ListRowsSkeleton />}
            empty={<EmptyState icon="receipt-text-outline" title="No receipts yet" message="Donations and seva payments recorded by the temple will be listed here." />}
          />
        }
      />

      <BottomSheet visible={!!open} onClose={() => setOpen(null)}>
        {last ? (
          <View style={{ padding: 20, paddingTop: 8 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={styles.receiptIcon}>
                <Icon name="check-decagram" size={34} color={colors.green} />
              </View>
              <Text style={styles.rAmount}>{inr(last.transAmount, true)}</Text>
              <Text style={styles.rTitle}>{last.accountHolderName || 'Offering'}</Text>
            </View>
            <View style={styles.rBox}>
              {[
                ['Transaction ID', last.transactionId || '—'],
                ['Date', txDate(last)],
                ['Account holder', last.accountHolderName || '—'],
                ...(last.transResponse ? [['Gateway response', last.transResponse]] : []),
              ].map(([k, v]) => (
                <View key={k} style={styles.rRow}>
                  <Text style={styles.rKey}>{k}</Text>
                  <Text style={styles.rVal}>{v}</Text>
                </View>
              ))}
            </View>
            <Button label="Share receipt" icon="share-variant" onPress={() => Share.share({ message: receiptText(last) }).catch(() => {})} style={{ marginTop: 16 }} />
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 16, paddingVertical: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  sumCell: { flex: 1, alignItems: 'center', paddingHorizontal: 6 },
  sumDivider: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.25)' },
  sumValue: { color: colors.white, fontSize: 17, fontWeight: '800' },
  sumLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 15, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 15, fontWeight: '800', color: colors.brown },
  receiptIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#E6F6E8', alignItems: 'center', justifyContent: 'center' },
  rAmount: { fontSize: 28, fontWeight: '800', color: colors.ink, marginTop: 10 },
  rTitle: { fontSize: 14, color: colors.muted, marginTop: 2 },
  rBox: { backgroundColor: colors.cream, borderRadius: 16, padding: 14, marginTop: 18, gap: 10 },
  rRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  rKey: { fontSize: 13, color: colors.muted },
  rVal: { fontSize: 13.5, color: colors.ink, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
});
