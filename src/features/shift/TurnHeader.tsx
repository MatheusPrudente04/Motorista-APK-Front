import { useEffect, useRef } from 'react'
import { Animated, Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native'
import { useRouter } from 'expo-router'
import { ICONS } from '../../assets3d'
import { COLORS } from '../../theme'

function FloatingImage({ source }: { source: ImageSourcePropType }) {
  const float = useRef(new Animated.Value(0)).current
  const tilt = float.interpolate({ inputRange: [-4, 0], outputRange: ['-3deg', '3deg'] })
  useEffect(() => {
    const motion = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: -4, duration: 1100, useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 1100, useNativeDriver: true }),
    ]))
    motion.start()
    return () => motion.stop()
  }, [float])

  return <Animated.Image source={source} resizeMode="contain"
    style={[styles.heroImage, { transform: [{ perspective: 700 }, { translateY: float }, { rotateY: tilt }] }]} />
}

function QuickAction({ label, artwork, badge, disabled = false, onPress }: {
  label: string
  artwork: ImageSourcePropType
  badge?: string
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.quick, disabled && styles.quickDisabled, pressed && !disabled && styles.pressed]}>
      <Image source={artwork} resizeMode="contain" style={styles.quickArtwork} />
      <Text style={[styles.quickText, disabled && styles.muted]}>{label}</Text>
      {!!badge && <Text style={[styles.tag, !disabled && styles.readyTag]}>{badge}</Text>}
    </Pressable>
  )
}

export function TurnHeader({ updatedAt, signatureCount, routeEndId, routeQueued, busy, onPull, onCanhotos, onCloseRoute }: {
  updatedAt: string | null
  signatureCount: number
  routeEndId: string | null
  routeQueued: boolean
  busy: boolean
  onPull: () => void
  onCanhotos: () => void
  onCloseRoute: () => void
}) {
  const router = useRouter()
  return (
    <View>
      <Pressable onPress={() => router.push('/retorno')} style={({ pressed }) => [styles.hero, pressed && styles.pressed]}>
        <View style={styles.heroTexts}>
          <Text style={styles.eyebrow}>ROTINA DO MOTORISTA</Text>
          <Text style={styles.heroTitle}>Registrar retorno de caixas</Text>
          <Text style={styles.heroSubtitle}>Selecione o cliente, informe as caixas e registre a localização.</Text>
        </View>
        <FloatingImage source={ICONS.hero} />
      </Pressable>
      <View style={styles.quickRow}>
        <QuickAction label="Atualizar turno" artwork={ICONS.pin} disabled={busy} onPress={onPull}
          badge={updatedAt ? `às ${new Date(updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Baixar'} />
        <QuickAction label="Canhotos" artwork={ICONS.checklist} onPress={onCanhotos}
          badge={signatureCount ? `${signatureCount} pendente(s)` : 'Ler canhoto'} />
        <QuickAction label="Fim de rota" artwork={ICONS.truck} disabled={!routeEndId || routeQueued} onPress={onCloseRoute}
          badge={!routeEndId ? 'Concluído' : routeQueued ? 'A enviar' : undefined} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { minHeight: 137, paddingVertical: 17, paddingLeft: 18, paddingRight: 7, borderRadius: 26, backgroundColor: '#34c759', flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  heroTexts: { flex: 1, zIndex: 1 },
  eyebrow: { color: '#1e5128', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  heroTitle: { color: '#0b2411', fontSize: 21, fontWeight: '900', lineHeight: 25, marginTop: 7 },
  heroSubtitle: { color: '#1e5128', fontSize: 10, lineHeight: 14, marginTop: 5 },
  heroImage: { width: 104, height: 112, marginLeft: -5, borderRadius: 16 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 11 },
  quick: { width: '21.5%', minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 20, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, paddingHorizontal: 5, paddingVertical: 8 },
  quickDisabled: { backgroundColor: '#f7f8f6', borderColor: '#e4e9e2' },
  quickArtwork: { width: 45, height: 45 },
  quickText: { color: COLORS.ink, textAlign: 'center', fontSize: 10, fontWeight: '700' },
  muted: { color: COLORS.muted },
  tag: { color: '#9b650e', backgroundColor: '#fff2d6', paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden', borderRadius: 7, fontSize: 8, fontWeight: '700' },
  readyTag: { color: COLORS.brandDark, backgroundColor: COLORS.chip },
})
