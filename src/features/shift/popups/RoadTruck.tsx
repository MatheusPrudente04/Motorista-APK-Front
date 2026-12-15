import { StyleSheet, View } from 'react-native'

export function RoadTruck() {
  return (
    <View style={styles.roadTruckSide}>
      <View style={styles.roadTruckTrailer}>
        <View style={styles.roadTruckTrailerRoof} />
        {[22, 43, 64, 85].map((left) => <View key={left} style={[styles.roadTruckTrailerRib, { left }]} />)}
        <View style={styles.roadTruckTrailerStripe} />
        <View style={styles.roadTruckRearFrame} />
      </View>
      <View style={styles.roadTruckChassis} />
      <View style={styles.roadTruckCab}>
        <View style={styles.roadTruckCabRoof} />
        <View style={styles.roadTruckCabWindow} />
        <View style={styles.roadTruckDoorLine} />
        <View style={styles.roadTruckDoorHandle} />
        <View style={styles.roadTruckMirror} />
        <View style={styles.roadTruckGrille} />
        <View style={styles.roadTruckHeadlight} />
        <View style={styles.roadTruckBumper} />
      </View>
      {[66, 85, 128, 147].map((left) => (
        <View key={left} style={[styles.roadTruckWheel, { left }]}>
          <View style={styles.roadTruckWheelHub} />
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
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
