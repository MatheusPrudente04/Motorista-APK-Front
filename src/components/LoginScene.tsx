import { useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { Asset } from 'expo-asset'
import { File } from 'expo-file-system'
import { COLORS } from '../theme'
import { SCENE_PROBE, type SceneMessage } from './loginSceneProbe'

const ORBIT_SCENE_MODULE: number = require('../assets/orbit-delivery-scene.html')
// Origem https fixa: o HTML vai como texto e não depende de acesso a file://, bloqueado por padrão desde a API 30.
// quality=high: sem isso a cena trata todo celular como "low" (1x, borrado); ela ainda reduz a resolução sozinha se perder fps.
const SCENE_BASE_URL = 'https://appassets.androidplatform.net/?quality=high'
const SCENE_TIMEOUT_MS = 10_000

async function loadSceneHtml() {
  const asset = await Asset.fromModule(ORBIT_SCENE_MODULE).downloadAsync()
  if (!asset.localUri) throw new Error('asset da cena sem arquivo local')
  return new File(asset.localUri).text()
}

export function LoginScene() {
  const [html, setHtml] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  const fail = (reason: unknown) => {
    console.warn('Cena 3D do login indisponível:', reason)
    setFailed(true)
  }

  useEffect(() => {
    let active = true
    loadSceneHtml()
      .then((text) => { if (active) setHtml(text) })
      .catch((cause: unknown) => { if (active) fail(cause) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (loaded || failed) return
    const timer = setTimeout(() => fail('tempo esgotado ao abrir a cena'), SCENE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [loaded, failed])

  const onMessage = (event: WebViewMessageEvent) => {
    let message: SceneMessage
    try { message = JSON.parse(event.nativeEvent.data) as SceneMessage } catch { return }
    if (message.type === 'webgl2' && !message.ok) fail('aparelho sem WebGL2')
    if (message.type === 'error') console.warn('Erro de JS na cena 3D do login:', message.message)
    if (message.type === 'log') console.warn(`Console da cena 3D (${message.level}):`, message.message)
    if (message.type === 'status' && __DEV__) console.log('Estado da cena 3D do login:', JSON.stringify(message.status))
  }

  if (failed) return (
    <View style={styles.fallback}>
      <Ionicons name="cloud-offline-outline" size={28} color="#6e8573" />
      <Text style={styles.fallbackText}>Não foi possível carregar a animação 3D.</Text>
    </View>
  )
  if (!html) return <ActivityIndicator style={styles.fill} color={COLORS.brandDark} />
  return (
    // A WebView ignora pointerEvents no Android; o View pai é quem devolve o gesto ao ScrollView.
    <View pointerEvents="none" style={styles.fill}>
      <WebView
        source={{ html, baseUrl: SCENE_BASE_URL }}
        style={styles.fill}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        injectedJavaScriptBeforeContentLoaded={SCENE_PROBE}
        onMessage={onMessage}
        onLoadEnd={() => setLoaded(true)}
        onError={(event) => fail(event.nativeEvent.description)}
        onRenderProcessGone={() => fail('processo da WebView encerrado')}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: 'transparent' },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  fallbackText: { color: '#5b6d5e', fontSize: 13, textAlign: 'center' },
})
