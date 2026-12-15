import { useCallback, useState } from 'react'
import { Animated, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useShiftData } from '../ShiftProvider'
import { RoadGround } from './RoadGround'
import { TRAVEL } from './route'
import { Shade } from './Shade'
import { Truck } from './Truck'
import { useDrive } from './useDrive'

// Aparece uma vez por abertura do turno. Sai sozinho em 7 s ou no primeiro toque.
export function SpeedWarning() {
  const { ready } = useShiftData()
  const [dismissed, setDismissed] = useState(false)
  const visible = ready && !dismissed
  const close = useCallback(() => setDismissed(true), [])
  const { progress, step } = useDrive(visible, close)
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  if (!visible) return null

  const truckY = height * 0.49
  const ground = progress.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] })
  const remaining = progress.interpolate({ inputRange: [0, 1], outputRange: [0, -(width - 48)] })
  return (
    <>
      {/* Fora do Modal: a janela dele herda o estilo da barra de status da tela. */}
      <StatusBar style="light" />
      <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={close}>
        <Pressable accessibilityRole="button" accessibilityLabel="Respeite o limite de velocidade. Toque para continuar." onPress={close} style={styles.screen}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: ground }] }]}>
            <RoadGround width={width} height={height} truckY={truckY} />
          </Animated.View>
          <Truck progress={progress} width={width} centerY={truckY} height={Math.min(height * 0.27, 230)} />
          <Shade edge="top" size={insets.top + 230} />
          <Shade edge="bottom" size={insets.bottom + 250} />

          <View style={[styles.title, { top: insets.top + 28 }]}>
            <Text style={styles.label}>ANTES DE SAIR</Text>
            <Text style={styles.heading}>Respeite o limite{'\n'}<Text style={styles.accent}>de velocidade.</Text></Text>
          </View>

          <View style={[styles.footer, { bottom: insets.bottom + 20 }]}>
            <View>
              <Text style={styles.label}>{step.label}</Text>
              <Text style={styles.step}>{step.text}</Text>
            </View>
            {/* Tempo restante: a barra cheia desliza para fora, sem recalcular layout. */}
            <View style={styles.track}><Animated.View style={[styles.fill, { transform: [{ translateX: remaining }] }]} /></View>
            <View style={styles.button}>
              <Ionicons name="checkmark" size={20} color="#0e1a12" />
              <Text style={styles.buttonText}>Entendi, vamos com segurança</Text>
            </View>
          </View>
        </Pressable>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#222729', overflow: 'hidden' },
  title: { position: 'absolute', left: 24, right: 24, gap: 6 },
  label: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  heading: { color: '#ffffff', fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.8 },
  accent: { color: '#6fe08c' },
  footer: { position: 'absolute', left: 24, right: 24, gap: 14 },
  step: { color: '#ffffff', fontSize: 18, fontWeight: '700', marginTop: 4 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#30d158' },
  button: { height: 52, borderRadius: 26, backgroundColor: '#2fcb4f', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { color: '#0e1a12', fontSize: 14, fontWeight: '800' },
})
