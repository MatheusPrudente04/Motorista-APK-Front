// Login do motorista: cena 3D do planeta e caminhão ou capa leve se o aparelho não aguentar a cena .
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { Asset } from 'expo-asset'
import { File } from 'expo-file-system'
import { LoginHero } from '../LoginHero'
import { SCENE_PROBE, scenePauseScript, type SceneMessage } from './sceneProbe'

const ORBIT_SCENE_MODULE: number = require('../../../assets/orbit-delivery-scene.html')
// Origem https fixa: o HTML vai como texto e não depende de file://, bloqueado por padrão desde a API 30.
// Sem ?quality=high: a cena escolhe a resolução pelo aparelho (1x a 1,25x no celular).
const SCENE_BASE_URL = 'https://appassets.androidplatform.net/'
const SCENE_TIMEOUT_MS = 10_000

// Vale até fechar o app: aparelho que não aguentou a cena uma vez fica com a capa leve.
let sceneUnavailable = false

async function loadSceneHtml() {
  const asset = await Asset.fromModule(ORBIT_SCENE_MODULE).downloadAsync()
  if (!asset.localUri) throw new Error('asset da cena sem arquivo local')
  return new File(asset.localUri).text()
}

// Planeta e caminhão 3D. paused: a tela saiu de foco e a cena para de desenhar, sem ser recarregada.
export function LoginScene({ paused }: { paused: boolean }) {
  const webView = useRef<ComponentRef<typeof WebView>>(null)
  const [html, setHtml] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [unavailable, setUnavailable] = useState(sceneUnavailable)

  const giveUp = (reason: unknown) => {
    console.warn('Cena 3D trocada pela capa leve:', reason)
    sceneUnavailable = true
    setUnavailable(true)
  }

  useEffect(() => {
    if (sceneUnavailable) return
    let active = true
    loadSceneHtml()
      .then((text) => { if (active) setHtml(text) })
      .catch((cause: unknown) => { if (active) giveUp(cause) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (loaded || unavailable) return
    const timer = setTimeout(() => giveUp('tempo esgotado ao abrir a cena'), SCENE_TIMEOUT_MS)
    return () => clearTimeout(timer)
  }, [loaded, unavailable])

  useEffect(() => {
    if (loaded) webView.current?.injectJavaScript(scenePauseScript(paused))
  }, [paused, loaded])

  const onMessage = (event: WebViewMessageEvent) => {
    let message: SceneMessage
    try { message = JSON.parse(event.nativeEvent.data) as SceneMessage } catch { return }
    if (message.type === 'webgl2' && !message.ok) giveUp('aparelho sem WebGL2')
    if (message.type === 'fps' && message.slow) giveUp(`cena a ${message.fps} fps`)
    if (message.type === 'error') console.warn('Erro de JS na cena 3D:', message.message)
  }

  if (unavailable) return <LoginHero />
  return (
    <View style={styles.fill}>
      {/* A capa aparece na hora e some quando a cena termina de carregar por cima dela. */}
      {!loaded && <View style={styles.cover}><LoginHero /></View>}
      {!!html && (
        // A WebView ignora pointerEvents no Android; o View pai é quem deixa o toque passar.
        <View pointerEvents="none" style={[styles.fill, !loaded && styles.hidden]}>
          <WebView
            ref={webView}
            source={{ html, baseUrl: SCENE_BASE_URL }}
            style={styles.webView}
            originWhitelist={['*']}
            javaScriptEnabled
            scrollEnabled={false}
            overScrollMode="never"
            injectedJavaScriptBeforeContentLoaded={SCENE_PROBE}
            onMessage={onMessage}
            onLoadEnd={() => setLoaded(true)}
            onError={(event) => giveUp(event.nativeEvent.description)}
            onRenderProcessGone={() => giveUp('processo da WebView encerrado')}
          />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { opacity: 0 },
  cover: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'center' },
  webView: { flex: 1, backgroundColor: 'transparent' },
})
