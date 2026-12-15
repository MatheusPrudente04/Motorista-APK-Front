import { memo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { bend, SIGNS, TRAVEL } from './route'

const STEP = 18 // altura de cada trecho reto da linha
const LIGHT_EVERY = 72
const LIGHT_OFFSET = 112
const SIGN = 86

type Props = { width: number; height: number; truckY: number }

// O chão inteiro é desenhado uma vez; quem se move é o contêiner, na thread nativa.
export const RoadGround = memo(function RoadGround({ width, height, truckY }: Props) {
  const center = width / 2
  // Ponto s do chão na tela, com o contêiner parado.
  const y = (s: number) => truckY - s
  const from = -(height - truckY) - STEP
  const to = TRAVEL + truckY + STEP
  const points = Array.from({ length: Math.ceil((to - from) / STEP) }, (_, i) => from + i * STEP)
  // Faixa larga com canto quase reto: cantos redondos deixariam a borda serrilhada nas emendas.
  const segment = (s: number, thickness: number, color: string) => {
    const dx = bend(s + STEP) - bend(s)
    const length = Math.hypot(dx, STEP) + 2
    return (
      <View key={`${color}-${s}`} style={{
        position: 'absolute', width: thickness, height: length, borderRadius: Math.min(2, thickness / 2), backgroundColor: color,
        left: center + bend(s) + dx / 2 - thickness / 2, top: y(s + STEP / 2) - length / 2,
        transform: [{ rotate: `${(Math.atan2(dx, STEP) * 180) / Math.PI}deg` }],
      }} />
    )
  }
  return (
    <>
      {points.map((s) => segment(s, 46, '#1b1f21'))}
      {points.map((s) => segment(s, 4, '#c9ccce'))}
      {points.filter((s) => Math.round((s - from) / STEP) % (LIGHT_EVERY / STEP) === 0).map((s) => [-1, 1].map((side) => (
        <View key={`${s}-${side}`} style={[styles.light, { left: center + bend(s) + side * LIGHT_OFFSET - 3, top: y(s) - 3 }]} />
      )))}
      {SIGNS.map((sign) => (
        <View key={sign.limit} style={[styles.sign, { left: center + bend(sign.s) + sign.side * 100 - SIGN / 2, top: y(sign.s) - SIGN / 2 }]}>
          <Text style={styles.limit}>{sign.limit}</Text>
        </View>
      ))}
    </>
  )
})

const styles = StyleSheet.create({
  light: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: '#30d158' },
  sign: { position: 'absolute', width: SIGN, height: SIGN, borderRadius: SIGN / 2, borderWidth: 9, borderColor: '#d62828', backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
  limit: { color: '#151b18', fontSize: 32, fontWeight: '900' },
})
