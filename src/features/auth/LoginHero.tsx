import { useEffect, useRef } from 'react'
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native'
import { ICONS } from '../../assets3d'

const FLOAT_MS = 1800
const FLOAT_PX = -8

// Capa leve, só com animação nativa: aparece enquanto a cena 3D carrega e quando o aparelho não a aguenta.
export function LoginHero() {
  const float = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: FLOAT_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: FLOAT_MS, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]))
    loop.start()
    return () => loop.stop()
  }, [float])

  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [0, FLOAT_PX] })
  return (
    <View style={styles.hero}>
      <Image source={ICONS.logo} resizeMode="contain" style={styles.logo} />
      <Text style={styles.title}>Comprove Motorista</Text>
      <Text style={styles.subtitle}>Entregas, retornos e canhotos do seu turno.</Text>
      <Animated.Image source={ICONS.truck} resizeMode="contain" style={[styles.truck, { transform: [{ translateY }] }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingHorizontal: 24 },
  logo: { width: 56, height: 56, marginBottom: 10 },
  title: { color: '#162419', fontSize: 25, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { color: '#5b6d5e', fontSize: 14, marginTop: 6, textAlign: 'center' },
  truck: { width: 180, height: 180, marginTop: 8 },
})
