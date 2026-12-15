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
  roadTruckSide: { width: 184, height: 80, position: 'relative' },
  roadTruckTrailer: { position: 'absolute', left: 3, top: 7, width: 108, height: 46, borderRadius: 4, borderWidth: 2, borderColor: '#aab4ad', backgroundColor: '#f5f7f3', elevation: 3 },
  roadTruckTrailerRoof: { position: 'absolute', left: 4, right: 4, top: -5, height: 7, borderRadius: 4, backgroundColor: '#fff', borderWidth: 1, borderColor: '#c4ccc6' },
  roadTruckTrailerRib: { position: 'absolute', top: 4, bottom: 8, width: 2, backgroundColor: '#d3dbd4' },
  roadTruckTrailerStripe: { position: 'absolute', left: 2, right: 2, bottom: 4, height: 4, backgroundColor: '#2d994d' },
  roadTruckRearFrame: { position: 'absolute', left: 4, top: 4, bottom: 8, width: 6, borderRadius: 2, backgroundColor: '#dce3dc', borderWidth: 1, borderColor: '#98a49b' },
  roadTruckChassis: { position: 'absolute', left: 7, right: 8, top: 54, height: 7, borderRadius: 3, backgroundColor: '#303936' },
  roadTruckCab: { position: 'absolute', left: 103, top: 12, width: 70, height: 46, borderTopLeftRadius: 5, borderBottomLeftRadius: 7, borderTopRightRadius: 15, borderBottomRightRadius: 7, borderWidth: 2, borderColor: '#176a37', backgroundColor: '#2e9b50', elevation: 4 },
  roadTruckCabRoof: { position: 'absolute', left: 9, right: 7, top: -5, height: 8, borderRadius: 5, borderWidth: 1, borderColor: '#176a37', backgroundColor: '#56b66d' },
  roadTruckCabWindow: { position: 'absolute', right: 12, top: 6, width: 28, height: 18, borderRadius: 3, borderWidth: 1, borderColor: '#487683', backgroundColor: '#a8d7e3' },
  roadTruckDoorLine: { position: 'absolute', left: 25, top: 5, bottom: 5, width: 1, backgroundColor: '#197642' },
  roadTruckDoorHandle: { position: 'absolute', left: 18, top: 29, width: 8, height: 2, borderRadius: 1, backgroundColor: '#d1e0d4' },
  roadTruckMirror: { position: 'absolute', right: -7, top: 14, width: 7, height: 10, borderRadius: 3, borderWidth: 1, borderColor: '#314b3a', backgroundColor: '#dce8df' },
  roadTruckGrille: { position: 'absolute', right: 2, top: 26, width: 6, height: 13, borderRadius: 2, borderWidth: 1, borderColor: '#35433a', backgroundColor: '#d7dfd8' },
  roadTruckHeadlight: { position: 'absolute', right: -4, bottom: 10, width: 6, height: 7, borderRadius: 3, backgroundColor: '#fff1a8' },
  roadTruckBumper: { position: 'absolute', right: -8, bottom: 2, width: 11, height: 8, borderRadius: 3, backgroundColor: '#69756e', borderWidth: 1, borderColor: '#46514b' },
  roadTruckWheel: { position: 'absolute', bottom: 0, width: 19, height: 19, borderRadius: 10, borderWidth: 3, borderColor: '#7d8881', backgroundColor: '#1d2421', zIndex: 2 },
  roadTruckWheelHub: { position: 'absolute', left: 4, top: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: '#c2ccc5' },
})
