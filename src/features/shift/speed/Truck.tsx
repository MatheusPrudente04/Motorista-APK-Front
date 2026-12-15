import { memo, useMemo } from 'react'
import { Animated, Image, StyleSheet } from 'react-native'
import { samples } from './route'

const TOP_VIEW = require('../../../assets/truck-top.png') as number
const ASPECT = 280 / 600

// Caminhão visto de cima, parado na altura da tela; só desloca de lado e vira acompanhando a linha.
export const Truck = memo(function Truck({ progress, width, centerY, height }: {
  progress: Animated.Value
  width: number
  centerY: number
  height: number
}) {
  const route = useMemo(() => samples(), [])
  const truckWidth = height * ASPECT
  const translateX = progress.interpolate({ inputRange: route.progress, outputRange: route.x })
  const rotate = progress.interpolate({ inputRange: route.progress, outputRange: route.angle })
  const frame = { position: 'absolute' as const, width: truckWidth, height, left: (width - truckWidth) / 2, top: centerY - height / 2 }
  return (
    <Animated.View style={[frame, { transform: [{ translateX }, { rotate }] }]}>
      {/* A sombra é a própria foto em preto, deslocada: sol baixo vindo da direita. */}
      <Image source={TOP_VIEW} resizeMode="contain" style={[styles.image, styles.shadow]} />
      <Image source={TOP_VIEW} resizeMode="contain" style={styles.image} />
    </Animated.View>
  )
})

const styles = StyleSheet.create({
  image: { position: 'absolute', width: '100%', height: '100%' },
  shadow: { tintColor: '#000000', opacity: 0.45, transform: [{ translateX: -12 }, { translateY: 12 }] },
})
