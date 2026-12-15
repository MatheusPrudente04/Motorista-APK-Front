import { useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, Text, View } from 'react-native'
import { RoadTruck } from './RoadTruck'

const DASHES = [0, 1, 2, 3, 4, 5]

// Estrada com as placas e o caminhão atravessando em loop, na thread nativa.
export function SpeedScene() {
  const truckX = useRef(new Animated.Value(-280)).current

  useEffect(() => {
    const motion = Animated.loop(Animated.sequence([
      Animated.timing(truckX, { toValue: 280, duration: 3200, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(truckX, { toValue: -280, duration: 0, useNativeDriver: true }),
    ]))
    motion.start()
    return () => motion.stop()
  }, [truckX])

  return (
    <View style={styles.speedScene}>
      <View style={styles.speedSkyGlow} />
      <View style={styles.speedHorizon} />
      <View style={styles.speedRoadStart} />
      <View style={styles.fixedSpeedLimits}>
        <View style={styles.fixedSpeedSign}>
          <View style={styles.fixedSpeedRing}><Text style={styles.fixedSpeedNumber}>80</Text></View>
        </View>
        <View style={styles.fixedSpeedSign}>
          <View style={styles.fixedSpeedRing}><Text style={styles.fixedSpeedNumber}>50</Text></View>
        </View>
      </View>
      <View style={styles.speedRoadScene}>
        <View style={styles.roadVerge} />
        <View style={styles.speedRoad}>
          <View style={styles.roadCenterLineGroup}>
            {DASHES.map((left) => (
              <View key={left} style={[styles.roadCenterDash, { left: left * 66 }]} />
            ))}
          </View>
          <Animated.View style={[styles.animatedRoadTruck, { transform: [{ translateX: truckX }] }]}>
            <RoadTruck />
          </Animated.View>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  speedScene: { height: 274, borderRadius: 20, backgroundColor: '#d9eef7', overflow: 'hidden', position: 'relative' },
  speedSkyGlow: { position: 'absolute', top: -68, right: -28, width: 190, height: 150, borderRadius: 95, backgroundColor: '#f4fbff', opacity: 0.78 },
  speedHorizon: { position: 'absolute', left: -30, right: -30, bottom: 80, height: 60, borderTopLeftRadius: 80, borderTopRightRadius: 80, backgroundColor: '#a4d48f' },
  fixedSpeedLimits: { position: 'absolute', left: 12, top: 20, zIndex: 20, gap: 8 },
  fixedSpeedSign: { width: 86, height: 86, borderRadius: 43, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff', borderWidth: 7, borderColor: '#d62828', elevation: 5, shadowColor: '#20362a', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 4 },
  fixedSpeedRing: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  fixedSpeedNumber: { color: '#151b18', fontSize: 32, fontWeight: '900' },
  speedRoadStart: { position: 'absolute', left: 0, bottom: 14, width: 96, height: 110, backgroundColor: '#454d54', borderTopWidth: 4, borderTopColor: '#454d54', borderBottomWidth: 4, borderBottomColor: '#e6c94b' },
  speedRoadScene: { position: 'absolute', left: 96, right: 0, bottom: 0, height: 150 },
  roadVerge: { position: 'absolute', left: 0, right: 0, bottom: 8, height: 122, backgroundColor: '#6ba64e', borderTopLeftRadius: 36 },
  speedRoad: { position: 'absolute', left: 0, right: 0, bottom: 14, height: 110, backgroundColor: '#454d54', borderTopWidth: 4, borderTopColor: '#454d54', borderBottomWidth: 4, borderBottomColor: '#e6c94b' },
  roadCenterLineGroup: { position: 'absolute', left: -66, right: -66, bottom: 48, height: 4, zIndex: 1 },
  roadCenterDash: { position: 'absolute', top: 0, width: 36, height: 4, borderRadius: 2, backgroundColor: '#f5f4e8' },
  animatedRoadTruck: { position: 'absolute', width: 184, height: 80, left: 0, top: 24, zIndex: 2 },
})
