import { useEffect, useState } from 'react'
import { Alert, StyleSheet, Text, View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { Asset } from 'expo-asset'
import { File, Paths } from 'expo-file-system'
import * as Crypto from 'expo-crypto'
import { SafeAreaView } from 'react-native-safe-area-context'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { getOpenCheckout, type OpenCheckout } from '../../db/database'
import { makeStyles, useTheme } from '../../theme'
import { discardFiles, persistPhoto } from '../shift/attachments'
import { useShiftActions, useShiftData } from '../shift/ShiftProvider'
import { useCloseScreen } from '../shift/useCloseScreen'
import { editorHtml } from './editorHtml'
import { VIEWS } from './views'

// O JPG composto na WebView vira arquivo; persistPhoto copia para a pasta do app e calcula o hash.
async function saveComposedPhoto(dataUrl: string) {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
  const temp = new File(Paths.cache, `vistoria-${Crypto.randomUUID()}.jpg`)
  temp.create()
  temp.write(Uint8Array.from(binary, (char) => char.charCodeAt(0)))
  return persistPhoto(temp.uri)
}

export function InspectionScreen() {
  const { vista } = useLocalSearchParams<{ vista: string }>()
  const view = VIEWS.find((item) => item.id === vista) ?? VIEWS[0]
  const db = useSQLiteContext()
  const close = useCloseScreen()
  const styles = useStyles()
  const { colors } = useTheme()
  const { busy, notice } = useShiftData()
  const { submit, setBusy } = useShiftActions()
  const [checkout, setCheckout] = useState<OpenCheckout | null>(null)
  const [html, setHtml] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      const asset = await Asset.fromModule(view.photo).downloadAsync()
      if (!asset.localUri) throw new Error('A foto do veículo não abriu.')
      setCheckout(await getOpenCheckout(db))
      setHtml(editorHtml(`data:image/jpeg;base64,${await new File(asset.localUri).base64()}`, colors))
    }
    load().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Não foi possível abrir a vistoria.'))
  }, [db, view, colors])

  const save = async (event: WebViewMessageEvent) => {
    if (busy || !checkout) return
    setError('')
    setBusy(true)
    try {
      const { image } = JSON.parse(event.nativeEvent.data) as { image: string }
      const photo = await saveComposedPhoto(image)
      const saved = await submit({
        type: 'vistoria_registrada',
        label: `Vistoria · ${view.label}`,
        files: photo,
        // "vista" vem primeiro: é o que impede repetir a mesma vista enquanto ela está na fila.
        payload: { vista: `${checkout.bubble_id}:${view.id}`, check_out_id: checkout.bubble_id, posicao: view.id, placa: checkout.placa ?? '' },
      })
      if (saved) {
        Alert.alert('Vistoria', `${view.label} registrada.`)
        close()
      } else {
        discardFiles([photo])
        setError('failed')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível registrar a vistoria.')
    } finally { setBusy(false) }
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.safe}>
      <View style={styles.head}>
        <Text style={styles.title}>{view.label}</Text>
        {!!error && <Text accessibilityRole="alert" style={styles.error}>{error === 'failed' ? notice : error}</Text>}
      </View>
      {!!html && <WebView source={{ html }} originWhitelist={['*']} javaScriptEnabled onMessage={(event) => void save(event)} style={styles.web} />}
    </SafeAreaView>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.mint },
  head: { paddingHorizontal: 14, paddingTop: 10 },
  title: { color: c.ink, fontSize: 16, fontWeight: '800' },
  error: { color: c.error, fontSize: 13 },
  web: { flex: 1, backgroundColor: c.mint },
}))
