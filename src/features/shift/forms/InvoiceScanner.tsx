import { useRef, useState } from 'react'
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera'
import { router, useIsFocused } from 'expo-router'
import { PrimaryButton } from '../../../shared/ui/PrimaryButton'
import { makeStyles } from '../../../theme'
import { readInvoiceKey } from './invoiceKey'
import { putScannedKey } from './scanInbox'

const DEFAULT_HINT = 'Aponte para o código de barras ou o QR da nota fiscal.'
const WRONG_CODE_HINT = 'Esse código não é a chave da nota. Aponte para o código de barras da nota fiscal.'

// Tela cheia: o código de barras da NF-e é longo e precisa de largura. Leitura inválida é ignorada e o leitor continua.
export function InvoiceScanner() {
  const styles = useStyles()
  const focused = useIsFocused()
  const [permission, requestPermission] = useCameraPermissions()
  const [torch, setTorch] = useState(false)
  const [hint, setHint] = useState(DEFAULT_HINT)
  const handled = useRef(false)

  const onScanned = ({ data, raw }: BarcodeScanningResult) => {
    if (handled.current) return
    const found = readInvoiceKey(data) ?? (raw ? readInvoiceKey(raw) : null)
    if (!found) return setHint(WRONG_CODE_HINT)
    handled.current = true
    putScannedKey(found.key)
    router.back()
  }

  if (!permission) return <View style={styles.screen} />
  if (!permission.granted) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Text style={styles.message}>O leitor precisa da câmera para ler o código da nota.</Text>
        <PrimaryButton label={permission.canAskAgain ? 'Permitir câmera' : 'Abrir configurações'}
          onPress={() => void (permission.canAskAgain ? requestPermission() : Linking.openSettings())} />
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      {focused && (
        <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['code128', 'qr'] }} onBarcodeScanned={onScanned}
          onMountError={() => setHint('Não foi possível abrir a câmera. Feche e abra o leitor de novo.')} />
      )}
      <View pointerEvents="none" style={styles.frame} />
      <Text style={styles.hint}>{hint}</Text>
      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityLabel={torch ? 'Apagar lanterna' : 'Acender lanterna'}
          onPress={() => setTorch((value) => !value)} style={styles.control}>
          <Ionicons name={torch ? 'flash' : 'flash-outline'} size={22} color="#fff" />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.manual}>
          <Text style={styles.manualText}>Digitar a chave</Text>
        </Pressable>
      </View>
    </View>
  )
}

const useStyles = makeStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  centered: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  message: { color: '#fff', fontSize: 14, textAlign: 'center' },
  frame: { position: 'absolute', left: '5%', right: '5%', top: '32%', height: 160, borderWidth: 2, borderColor: '#55e18a', borderRadius: 14 },
  hint: { position: 'absolute', left: 20, right: 20, top: 40, color: '#fff', fontSize: 13, textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, padding: 10, overflow: 'hidden' },
  controls: { position: 'absolute', left: 20, right: 20, bottom: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  control: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  manual: { height: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  manualText: { color: '#fff', fontSize: 13, fontWeight: '800' },
}))
