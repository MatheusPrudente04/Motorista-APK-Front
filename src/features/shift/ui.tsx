import type { ReactNode } from 'react'
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { COLORS } from '../../theme'

export type IconName = keyof typeof Ionicons.glyphMap

export function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>
}

export function SectionHeading({ title, icon, artwork }: { title: string; icon: IconName; artwork?: ImageSourcePropType }) {
  return (
    <View style={styles.headingRow}>
      <View style={styles.headingIcon}>
        {artwork
          ? <Image source={artwork} resizeMode="contain" style={styles.headingArtwork} />
          : <Ionicons name={icon} size={20} color={COLORS.brandDark} />}
      </View>
      <Text style={styles.heading}>{title}</Text>
    </View>
  )
}

export function ActionButton({ label, icon, artwork, onPress, disabled, busy }: {
  label: string
  icon: IconName
  artwork?: ImageSourcePropType
  onPress: () => void
  disabled?: boolean
  busy?: boolean
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, disabled && styles.disabled, pressed && !disabled && styles.pressed]}>
      {busy ? <ActivityIndicator color={COLORS.ink} />
        : artwork ? <Image source={artwork} resizeMode="contain" style={styles.buttonArtwork} />
          : <Ionicons name={icon} size={19} color={COLORS.ink} />}
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  )
}

export function Metric({ label, value, compact }: { label: string; value: number; compact?: boolean }) {
  return (
    <View style={[styles.metric, compact && styles.metricCompact]}>
      <Text style={styles.metricLabel}>{label.replaceAll('_', ' ')}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  )
}

export function EmptyCard({ text }: { text: string }) {
  return (
    <View style={styles.empty}>
      <Ionicons name="file-tray-outline" size={24} color={COLORS.muted} />
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  )
}

export function Notice({ text }: { text: string }) {
  return (
    <View style={styles.notice}>
      <Ionicons name="information-circle-outline" size={18} color={COLORS.brandDark} />
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  )
}

export const text = StyleSheet.create({
  title: { color: COLORS.ink, fontSize: 14, fontWeight: '800' },
  meta: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  flex: { flex: 1 },
  smallIcon: { width: 35, height: 35, borderRadius: 12, backgroundColor: COLORS.chip, alignItems: 'center', justifyContent: 'center' },
})

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.white, borderRadius: 21, borderWidth: 1, borderColor: COLORS.line, padding: 15, marginBottom: 10 },
  headingRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 23, marginBottom: 10 },
  headingIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  headingArtwork: { width: 37, height: 37 },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: COLORS.ink, flex: 1 },
  button: { minHeight: 44, borderRadius: 15, backgroundColor: COLORS.brand, paddingHorizontal: 14, marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  disabled: { opacity: 0.52 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  buttonArtwork: { width: 28, height: 28 },
  buttonText: { color: COLORS.ink, fontSize: 12, fontWeight: '800' },
  metric: { minWidth: 72, flexGrow: 1, backgroundColor: COLORS.chip, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 13 },
  metricCompact: { minWidth: 60, paddingHorizontal: 8, paddingVertical: 6 },
  metricLabel: { color: COLORS.muted, fontSize: 9, textTransform: 'capitalize' },
  metricValue: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginTop: 2 },
  empty: { minHeight: 66, borderRadius: 18, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, padding: 13 },
  emptyText: { flexShrink: 1, color: COLORS.muted, textAlign: 'center', fontSize: 11, lineHeight: 16 },
  notice: { marginTop: 10, borderRadius: 14, backgroundColor: '#e3f3df', flexDirection: 'row', alignItems: 'flex-start', gap: 7, padding: 11 },
  noticeText: { flex: 1, color: COLORS.brandDark, fontSize: 11, lineHeight: 16 },
})
