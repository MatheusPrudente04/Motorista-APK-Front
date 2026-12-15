import { useEffect, useState } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useShiftData } from '../ShiftProvider'
import { SpeedScene } from './SpeedScene'

const VISIBLE_MS = 6000

// Aparece uma vez por abertura do turno, depois do primeiro carregamento, e fecha sozinho.
export function SpeedWarning() {
  const { ready } = useShiftData()
  const [dismissed, setDismissed] = useState(false)
  const visible = ready && !dismissed
  const close = () => setDismissed(true)

  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => setDismissed(true), VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [visible])

  return (
    // Sem campo de texto, o Modal nativo serve e já trata o botão voltar.
    <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={close}>
      <View style={styles.speedBackdrop}>
        <View style={styles.speedCard}>
          <View style={styles.speedHeader}>
            <Text style={styles.speedTitle}>Respeite o limite de velocidade</Text>
            <View style={styles.speedTimer}><Text style={styles.speedTime}>6 s</Text></View>
          </View>
          <SpeedScene />
          <Pressable accessibilityRole="button" onPress={close} style={({ pressed }) => [styles.speedContinueButton, pressed && styles.pressed]}>
            <Ionicons name="checkmark-circle" size={20} color="#fff" />
            <Text style={styles.speedContinueText}>Entendi, vamos com segurança</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  speedBackdrop: { flex: 1, backgroundColor: 'rgba(4,17,11,0.7)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  speedCard: { width: '100%', maxWidth: 390, minHeight: 430, borderRadius: 28, backgroundColor: '#f7faf6', padding: 14, elevation: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#c9dccd', shadowColor: '#06160c', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.3, shadowRadius: 22 },
  speedHeader: { minHeight: 66, borderRadius: 20, backgroundColor: '#edf5ee', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, marginBottom: 8, borderWidth: 1, borderColor: '#d7e6d9' },
  speedTitle: { flex: 1, color: '#183b25', fontSize: 20, lineHeight: 25, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4 },
  speedTimer: { position: 'absolute', right: 9, top: 8, height: 23, minWidth: 38, borderRadius: 12, backgroundColor: '#d9eedc', alignItems: 'center', justifyContent: 'center' },
  speedTime: { color: '#21663a', fontSize: 10, fontWeight: '900' },
  speedContinueButton: { height: 44, marginTop: 10, borderRadius: 14, backgroundColor: '#218346', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 4, shadowColor: '#14552b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 5 },
  speedContinueText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
})
