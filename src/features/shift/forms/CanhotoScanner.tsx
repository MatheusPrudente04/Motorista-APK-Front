import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { makeStyles, useTheme } from '../../../theme'

export function CanhotoScanner({ hasPhoto, onTakePhoto, onScanned }: { hasPhoto: boolean; onTakePhoto: () => void; onScanned: (data: string) => void }) {
  const styles = useStyles()
  const { colors } = useTheme()
  const [permission, requestPermission] = useCameraPermissions()
  const [scanned, setScanned] = useState(false)

  if (!permission) return <ActivityIndicator color={colors.brandDark} style={styles.loading} />
  if (!permission.granted) {
    return (
      <Pressable onPress={() => void requestPermission()} style={styles.request}>
        <Ionicons name="scan-outline" size={30} color={colors.brandDark} />
        <Text style={styles.requestText}>Ativar scanner da câmera</Text>
      </Pressable>
    )
  }

  return (
    <View style={styles.scanner}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr', 'ean13', 'ean8', 'code128', 'code39'] }}
        onBarcodeScanned={scanned ? undefined : ({ data }) => {
          setScanned(true)
          onScanned(data)
        }}
      />
      <View style={styles.frame} />
      <View style={styles.actions}>
        <Pressable onPress={() => setScanned(false)} style={styles.again}>
          <Ionicons name="refresh" size={18} color="#fff" />
          <Text style={styles.againText}>Ler novamente</Text>
        </Pressable>
        <Pressable onPress={onTakePhoto} style={styles.capture}><Ionicons name="camera" size={22} color={colors.brandDark} /></Pressable>
      </View>
      {hasPhoto && (
        <View style={styles.captured}>
          <Ionicons name="checkmark-circle" size={16} color="#fff" />
          <Text style={styles.capturedText}>Foto capturada</Text>
        </View>
      )}
    </View>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  loading: { marginVertical: 20 },
  scanner: { height: 210, borderRadius: 18, overflow: 'hidden', backgroundColor: '#09251a' },
  frame: { position: 'absolute', width: 180, height: 118, left: '50%', marginLeft: -90, top: 38, borderWidth: 2, borderColor: '#55e18a', borderRadius: 14 },
  actions: { position: 'absolute', left: 10, right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  again: { height: 38, borderRadius: 19, backgroundColor: 'rgba(4,30,17,0.82)', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  againText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  capture: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#aee7be' },
  request: { height: 150, borderRadius: 18, backgroundColor: c.chip, alignItems: 'center', justifyContent: 'center', gap: 8 },
  requestText: { color: c.brandDark, fontSize: 12, fontWeight: '800' },
  captured: { position: 'absolute', top: 8, right: 8, borderRadius: 12, backgroundColor: c.primary, height: 28, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  capturedText: { color: '#fff', fontSize: 9, fontWeight: '800' },
}))
