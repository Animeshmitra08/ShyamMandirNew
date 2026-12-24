import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getImageSource } from '../Services/Api';
import { colors, radius } from '../theme';
import { Icon, type IconName } from './Icon';
import { EmptyState } from './ui';

/** Modal top bar: Cancel · title · Save. */
/** `disabled` greys out Save without the "Saving…" label, e.g. while the form's data is still loading. */
export function FormBar({ title, saving, onSave, disabled }: { title: string; saving: boolean; onSave: () => void; disabled?: boolean }) {
  const insets = useSafeAreaInsets();
  const off = saving || disabled;
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={() => router.back()} hitSlop={10}>
        <Text style={styles.cancel}>Cancel</Text>
      </Pressable>
      <Text style={styles.title}>{title}</Text>
      <Pressable onPress={onSave} disabled={off} style={[styles.save, off && { opacity: 0.6 }]} accessibilityLabel="Save" accessibilityState={{ disabled: off }}>
        <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text>
      </Pressable>
    </View>
  );
}

/** Shown instead of an admin form when the signed-in member's role can't use it. */
export function NotAllowed({ message }: { message: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={styles.cancel}>Close</Text>
        </Pressable>
      </View>
      <EmptyState icon="lock-outline" title="Admins only" message={message} actionLabel="Go back" onAction={() => router.back()} style={{ marginTop: 60 }} />
    </View>
  );
}

export function FormError({ message }: { message: string | null }) {
  return message ? <Text style={styles.error}>{message}</Text> : null;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function TextField({ label, hint, multiline, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <TextInput
        placeholderTextColor={colors.faint}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[styles.input, multiline && styles.multiline]}
        {...props}
      />
    </Field>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');

function formatValue(mode: 'date' | 'time', d: Date) {
  if (mode === 'date') return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const h = d.getHours();
  return `${pad(h % 12 || 12)}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

/**
 * Date or time picker. Android opens the system dialog; iOS shows the compact native picker inline.
 * `value` null means "not chosen yet".
 */
export function DateTimeField({ label, mode, value, onChange, minimumDate }: {
  label: string; mode: 'date' | 'time'; value: Date | null; onChange: (d: Date) => void; minimumDate?: Date;
}) {
  const icon: IconName = mode === 'date' ? 'calendar-month' : 'clock-outline';
  const current = value ?? new Date();

  if (Platform.OS === 'ios') {
    return (
      <Field label={label}>
        <View style={[styles.input, styles.row]}>
          <Icon name={icon} size={18} color={colors.muted} />
          <View style={{ flex: 1 }} />
          <DateTimePicker
            value={current}
            mode={mode}
            display="compact"
            minimumDate={mode === 'date' ? minimumDate : undefined}
            onValueChange={(_, d) => onChange(d)}
          />
        </View>
      </Field>
    );
  }

  const open = () =>
    DateTimePickerAndroid.open({
      value: current,
      mode,
      is24Hour: false,
      minimumDate: mode === 'date' ? minimumDate : undefined,
      onValueChange: (_, d) => onChange(d),
    });

  return (
    <Field label={label}>
      <Pressable onPress={open} style={[styles.input, styles.row]} accessibilityLabel={label}>
        <Icon name={icon} size={18} color={colors.muted} />
        <Text style={[styles.value, !value && { color: colors.faint }]}>
          {value ? formatValue(mode, value) : mode === 'date' ? 'Choose date' : 'Choose time'}
        </Text>
      </Pressable>
    </Field>
  );
}

/** Pick a photo from the library. `uri` is a local file URI or an uploaded API filename. */
export function ImageField({ label, uri, onChange }: { label: string; uri: string | null; onChange: (uri: string | null) => void }) {
  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 0.8 });
    if (!res.canceled && res.assets[0]) onChange(res.assets[0].uri);
  };
  return (
    <Field label={label}>
      {uri ? (
        <View>
          <Image source={getImageSource(uri)} style={styles.preview} contentFit="cover" />
          <View style={styles.previewActions}>
            <Pressable onPress={pick} style={styles.previewBtn} hitSlop={6}>
              <Icon name="image-edit-outline" size={16} color={colors.white} />
              <Text style={styles.previewBtnText}>Change</Text>
            </Pressable>
            <Pressable onPress={() => onChange(null)} style={styles.previewBtn} hitSlop={6} accessibilityLabel="Remove photo">
              <Icon name="close" size={16} color={colors.white} />
            </Pressable>
          </View>
        </View>
      ) : (
        <Pressable onPress={pick} style={styles.pickBox}>
          <Icon name="image-plus" size={28} color={colors.saffron} />
          <Text style={styles.pickText}>Add a photo (optional)</Text>
        </Pressable>
      )}
    </Field>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, backgroundColor: colors.white, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  cancel: { fontSize: 15, color: colors.inkSoft },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  save: { backgroundColor: colors.saffron, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: 8 },
  saveText: { color: colors.white, fontWeight: '700' },
  error: { backgroundColor: '#FFF0F0', color: colors.red, padding: 12, borderRadius: 12, marginBottom: 14, fontSize: 13.5, fontWeight: '600' },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: colors.inkSoft, marginBottom: 6 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 5 },
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: '#EADCCD', backgroundColor: colors.white, paddingHorizontal: 14, fontSize: 15, color: colors.ink },
  multiline: { minHeight: 110, paddingTop: 12, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  value: { flex: 1, fontSize: 15, color: colors.ink },
  pickBox: { height: 120, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.saffron, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', gap: 6 },
  pickText: { fontSize: 13.5, color: colors.inkSoft, fontWeight: '600' },
  preview: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14, backgroundColor: colors.line },
  previewActions: { position: 'absolute', top: 8, right: 8, flexDirection: 'row', gap: 6 },
  previewBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 6 },
  previewBtnText: { color: colors.white, fontSize: 12.5, fontWeight: '600' },
});
