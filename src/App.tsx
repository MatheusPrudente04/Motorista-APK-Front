import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ActivityIndicator, Alert, Animated, AppState, Easing, KeyboardAvoidingView, Modal, Platform,
  Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  useWindowDimensions,
  type ImageStyle, type StyleProp,
  type ImageSourcePropType,
  type ScrollViewInstance,
} from 'react-native'
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite'
import { Directory, File, Paths } from 'expo-file-system'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { Ionicons } from '@expo/vector-icons'
import * as Location from 'expo-location'
import * as Crypto from 'expo-crypto'
import * as ImagePicker from 'expo-image-picker'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio'
import { WebView } from 'react-native-webview'
import { jwtDecode } from 'jwt-decode'
import { ICONS } from './assets3d'
import { api, DEMO_MODE, type Statement } from './services/api'
import { DEMO_PULL, DEMO_STATEMENT, DEMO_TOKEN } from './services/demo'
import { clearToken, getDeviceId, getSavedToken, saveToken } from './services/device'
import { flushEventQueue, flushGpsQueue } from './services/sync'
import { captureGpsNow, GPS_INTERVAL_MS, startGpsTracking, type GpsMode } from './services/gpsTracker'
import { reasonMessage } from './services/messages'
import { initializeDatabase, savePull, getAccounts, getActivePackage, getCachedStatement,
  getEventState, getPickups, getReturnCustomers, getRouteEnd, getSignatures, addGpsPoint, saveStatement,
  enqueueEvent, hasPendingAction, applyLocalEvent, pendingDeliveryCustomers, pendingEventCount,
  getDeliveriesWithoutBoxes, getStoreReturns, getDueLicenseNotice, DATABASE_NAME,
  type QueuedFile, type SignatureRow } from './db/database'

type Account = Awaited<ReturnType<typeof getAccounts>>[number]
type Pickup = Awaited<ReturnType<typeof getPickups>>[number]
type Signature = Awaited<ReturnType<typeof getSignatures>>[number]
type Tab = 'turno' | 'extrato'
// Os mesmos campos do popup de retorno da página motorista.
type BoxType = 'bandeja' | 'caixotao' | 'maloqueira' | 'isopor' | 'agua_de_coco' | 'pregados'
type DeliveryBoxType = 'bandeja' | 'caixotao' | 'maloqueira' | 'outros' | 'isopor' | 'agua_de_coco'
type StoreReturnBoxType = 'bandeja' | 'caixotao' | 'maloqueira' | 'isopor' | 'agua_de_coco'
type DeliveryGroup = { clienteId: string; cliente: string; rota: string | null; requiresStoreCode: boolean; expected: Record<DeliveryBoxType, number> }
type QueuedAttachment = QueuedFile
// Pull em segundo plano para o aparelho ter o turno e o extrato atualizados quando ficar sem sinal.
const BACKGROUND_PULL_MS = 15 * 60 * 1000

const BOX_TYPES: { id: BoxType; label: string }[] = [
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'caixotao', label: 'Caixotão' },
  { id: 'maloqueira', label: 'Caixa pq (maloqueira)' },
  { id: 'isopor', label: 'Isopor' },
  { id: 'agua_de_coco', label: 'Água de coco' },
  { id: 'pregados', label: 'Pregados / descartáveis' },
]

const STORE_RETURN_BOX_TYPES: { id: StoreReturnBoxType; label: string }[] = [
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'caixotao', label: 'Caixotão' },
  { id: 'maloqueira', label: 'Caixa pq (maloqueira)' },
  { id: 'isopor', label: 'Isopor' },
  { id: 'agua_de_coco', label: 'Água de coco' },
]

const DELIVERY_BOX_TYPES: { id: DeliveryBoxType; label: string }[] = [
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'caixotao', label: 'Caixotão' },
  { id: 'maloqueira', label: 'Maloqueira' },
  { id: 'outros', label: 'Outros' },
  { id: 'isopor', label: 'Isopor / legumes' },
  { id: 'agua_de_coco', label: 'Água de coco' },
]

const EMPTY_DELIVERY_COUNTS: Record<DeliveryBoxType, string> = { bandeja: '', caixotao: '', maloqueira: '', outros: '', isopor: '', agua_de_coco: '' }

// Chave de acesso da NF-e (44 dígitos), no código de barras do canhoto ou dentro do QR: CNPJ do emissor e número da nota.
function readInvoiceKey(data: string) {
  const key = data.match(/\d{44}/)?.[0]
  return key ? { nota: key.slice(25, 34), cnpj: key.slice(6, 20) } : null
}

const ORBIT_SCENE_URI = Image.resolveAssetSource(require('./assets/orbit-delivery-scene.html'))?.uri

export default function App() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      <MotoristaApp />
    </SQLiteProvider>
  )
}

function MotoristaApp() {
  const db = useSQLiteContext()
  const [token, setToken] = useState<string | null>(null)
  const [deviceId, setDeviceId] = useState('')
  const [driverName, setDriverName] = useState('Hugo Reis')
  const [booting, setBooting] = useState(true)

  useEffect(() => {
    let mounted = true
    void Promise.all([getSavedToken(), getDeviceId()]).then(async ([saved, device]) => {
      if (!mounted) return
      let usableToken: string | null = null
      if (saved) {
        try {
          const expiry = jwtDecode<{ exp?: number }>(saved).exp
          if (expiry && expiry * 1000 > Date.now()) usableToken = saved
          else await clearToken()
        } catch { await clearToken() }
      }
      setToken(usableToken)
      setDeviceId(device)
      setBooting(false)
    }).catch((error: unknown) => {
      if (!mounted) return
      setBooting(false)
      Alert.alert('Inicialização', error instanceof Error ? error.message : 'Não foi possível iniciar o app.')
    })
    return () => { mounted = false }
  }, [])

  const onLogin = async (cpf: string, password: string) => {
    const result = DEMO_MODE
      ? { token: DEMO_TOKEN, nome: cpf.trim() || 'Motorista' }
      : await api.login(cpf, password, deviceId)
    if (!DEMO_MODE) await saveToken(result.token)
    setDriverName(result.nome?.trim() || 'Motorista')
    setToken(result.token)
    return result.nome
  }
  const onLogout = async () => {
    await clearToken()
    setToken(null)
  }

  if (booting) return <LoadingScreen label="Preparando o armazenamento protegido…" />
  if (!token) return <LoginScreen onLogin={onLogin} />
  return <HomeScreen token={token} driverName={driverName} onLogout={onLogout} />
}

// CPF (11 dígitos) ou CNPJ (14), com a máscara de cada um.
function formatDocument(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 14)
  if (d.length <= 11) {
    if (d.length <= 3) return d
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
  }
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
}

function LoginScreen({ onLogin }: { onLogin: (document: string, password: string) => Promise<string> }) {
  const { height: windowHeight } = useWindowDimensions()
  const [documentText, setDocumentText] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sceneFailed, setSceneFailed] = useState(false)
  const [focusedField, setFocusedField] = useState<'user' | 'password' | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const sheetY = useRef(new Animated.Value(windowHeight)).current
  const backdrop = useRef(new Animated.Value(0)).current
  const scroll = useRef<ScrollViewInstance>(null)

  const openSheet = () => {
    if (sheetOpen) return
    setSheetOpen(true)
    Animated.parallel([
      Animated.spring(sheetY, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 190, mass: 0.9 }),
      Animated.timing(backdrop, { toValue: 1, duration: 260, useNativeDriver: true }),
    ]).start()
  }

  const closeSheet = () => {
    if (busy) return
    Animated.parallel([
      Animated.timing(sheetY, { toValue: windowHeight, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => {
      setSheetOpen(false)
      scroll.current?.scrollTo({ y: 0, animated: true })
    })
  }

  const digits = documentText.replace(/\D/g, '')
  const submit = async () => {
    setError('')
    if (digits.length !== 11 && digits.length !== 14) return setError('Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).')
    if (!password) return setError('Informe sua senha do Comprove.')
    setBusy(true)
    try { await onLogin(digits, password) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível entrar.') }
    finally { setBusy(false) }
  }

  return (
    <SafeAreaView style={styles.loginSafe}>
      <StatusBar style="dark" />
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={styles.loginScrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(event) => {
          // rolar para baixo abre o login
          if (event.nativeEvent.contentOffset.y > 40) openSheet()
        }}
        bounces
      >
        {/* A cena (orbit-delivery-scene.html) traz marca, chamada e o planeta; ocupa a primeira tela inteira. */}
        <View style={[styles.loginHero, { height: Math.max(windowHeight - 24, 600) }]}>
          <View style={styles.loginSceneFrame}>
            {sceneFailed || !ORBIT_SCENE_URI ? (
              <View style={styles.loginSceneError}>
                <Ionicons name="cloud-offline-outline" size={28} color="#6e8573" />
                <Text style={styles.loginSceneErrorText}>Não foi possível carregar a animação 3D.</Text>
              </View>
            ) : (
              <WebView
                source={{ uri: ORBIT_SCENE_URI }}
                style={styles.loginWebView}
                originWhitelist={['*']}
                javaScriptEnabled
                domStorageEnabled
                scrollEnabled={false}
                pointerEvents="none"
                onError={(event) => {
                  console.warn('Falha ao carregar a cena 3D do login:', event.nativeEvent.description)
                  setSceneFailed(true)
                }}
              />
            )}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Acessar com sua conta Comprove" onPress={openSheet} style={styles.loginScrollHint}>
            <Ionicons name="chevron-up" size={18} color="#2f8d41" />
            <Text style={styles.loginScrollHintText}>Deslize para acessar</Text>
          </Pressable>
        </View>
        {/* espaço para o gesto de rolar existir */}
        <View style={{ height: 120 }} />
      </ScrollView>

      <Modal visible={sheetOpen} transparent animationType="none" statusBarTranslucent onRequestClose={closeSheet}>
        <Animated.View style={[styles.sheetBackdrop, { opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} accessibilityLabel="Fechar" />
        </Animated.View>
        <KeyboardAvoidingView style={styles.sheetHost} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} pointerEvents="box-none">
          <Animated.View style={[styles.sheet, { transform: [{ translateY: sheetY }] }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Image source={ICONS.logo} resizeMode="contain" style={styles.sheetLogo} />
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Entrar no Comprove</Text>
                <Text style={styles.sheetSubtitle}>Use o mesmo CPF ou CNPJ e senha do seu cadastro no Comprove.</Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>CPF ou CNPJ</Text>
            <View style={[styles.loginInputWrap, focusedField === 'user' && styles.loginInputFocused]}>
              <Ionicons name="person-outline" size={18} color={COLORS.brandDark} />
              <TextInput
                value={documentText}
                onChangeText={(value) => setDocumentText(formatDocument(value))}
                onFocus={() => setFocusedField('user')}
                onBlur={() => setFocusedField(null)}
                placeholder="000.000.000-00"
                placeholderTextColor="#9aab9c"
                keyboardType="number-pad"
                autoCapitalize="none"
                autoComplete="username"
                textContentType="username"
                returnKeyType="next"
                style={styles.loginInput}
              />
            </View>

            <Text style={[styles.fieldLabel, styles.fieldGap]}>Senha</Text>
            <View style={[styles.loginInputWrap, focusedField === 'password' && styles.loginInputFocused]}>
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.brandDark} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                placeholder="Sua senha do Comprove"
                placeholderTextColor="#9aab9c"
                secureTextEntry={!passwordVisible}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                style={styles.loginInput}
                onSubmitEditing={() => void submit()}
              />
              <Pressable hitSlop={10} onPress={() => setPasswordVisible((v) => !v)} accessibilityLabel={passwordVisible ? 'Ocultar senha' : 'Mostrar senha'}>
                <Ionicons name={passwordVisible ? 'eye-off-outline' : 'eye-outline'} size={19} color="#6e8573" />
              </Pressable>
            </View>

            {!!error && <Text style={styles.errorText}>{error}</Text>}

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void submit()}
              style={({ pressed }) => [styles.loginButton, busy && styles.actionDisabled, pressed && styles.pressed]}
            >
              {busy ? <ActivityIndicator color="#fff" /> : <Image source={ICONS.logo} resizeMode="contain" style={styles.loginButtonLogo} />}
              <Text style={styles.loginButtonText}>{busy ? 'Sincronizando…' : 'Sincronizar com Comprove'}</Text>
            </Pressable>
            <Text style={styles.smallNote}>
              {DEMO_MODE ? 'Ambiente de demonstração' : 'Somente cadastros de Motorista ou Ajudante têm acesso.'}
            </Text>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  )
}

function HomeScreen({ token, driverName, onLogout }: { token: string; driverName: string; onLogout: () => Promise<void> }) {
  const db = useSQLiteContext()
  const [tab, setTab] = useState<Tab>('turno')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [returnCustomers, setReturnCustomers] = useState<Awaited<ReturnType<typeof getReturnCustomers>>>([])
  const [pickups, setPickups] = useState<Pickup[]>([])
  const [signatures, setSignatures] = useState<Signature[]>([])
  const [deliveriesWithoutBoxes, setDeliveriesWithoutBoxes] = useState<Awaited<ReturnType<typeof getDeliveriesWithoutBoxes>>>([])
  const [storeReturns, setStoreReturns] = useState<Awaited<ReturnType<typeof getStoreReturns>>>([])
  const [storeReturnCustomerId, setStoreReturnCustomerId] = useState<string | null>(null)
  const [storeReturnCounts, setStoreReturnCounts] = useState<Record<StoreReturnBoxType, string>>({ bandeja: '', caixotao: '', maloqueira: '', isopor: '', agua_de_coco: '' })
  const [gpsMode, setGpsMode] = useState<GpsMode | null>(null)
  const [canhotoCode, setCanhotoCode] = useState('')
  const [canhotoSignatureId, setCanhotoSignatureId] = useState<string | null>(null)
  const [canhotoInvoice, setCanhotoInvoice] = useState<{ nota: string; cnpj: string } | null>(null)
  const [deliveryStoreCode, setDeliveryStoreCode] = useState('')
  const [deliveryAudioUri, setDeliveryAudioUri] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const lastPullAt = useRef(0)
  const [routeEndId, setRouteEndId] = useState<string | null>(null)
  const [statement, setStatement] = useState<Statement | null>(null)
  const [packageExpiry, setPackageExpiry] = useState<string | null>(null)
  const [pending, setPending] = useState(0)
  const [pendingDeliveryIds, setPendingDeliveryIds] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [settingsVisible, setSettingsVisible] = useState(false)
  const [returnVisible, setReturnVisible] = useState(false)
  const [speedVisible, setSpeedVisible] = useState(false)
  const speedTruckX = useRef(new Animated.Value(-280)).current
  const [canhotoVisible, setCanhotoVisible] = useState(false)
  const [canhotoPhoto, setCanhotoPhoto] = useState<string | null>(null)
  const [deliveryVisible, setDeliveryVisible] = useState(false)
  const [deliveryCustomerId, setDeliveryCustomerId] = useState<string | null>(null)
  const [deliveryPhotoUri, setDeliveryPhotoUri] = useState<string | null>(null)
  const [deliveryCounts, setDeliveryCounts] = useState<Record<DeliveryBoxType, string>>(EMPTY_DELIVERY_COUNTS)
  const [deliveryNotes, setDeliveryNotes] = useState('')
  const [returnBoxes, setReturnBoxes] = useState<Record<BoxType, string>>({
    bandeja: '', caixotao: '', maloqueira: '', isopor: '', agua_de_coco: '', pregados: '',
  })
  const [returnCustomerId, setReturnCustomerId] = useState('')
  const [returnCustomerSearch, setReturnCustomerSearch] = useState('')
  const [returnNoPickupReason, setReturnNoPickupReason] = useState('')
  const turnScroll = useRef<ScrollViewInstance | null>(null)
  const canhotoSectionY = useRef(0)
  const statementSectionY = useRef(0)

  const reload = useCallback(async () => {
    const [packageRow, accountRows, returnCustomerRows, pickupRows, signatureRows, routeEnd, cached, pendingCount, pendingDeliveryIdsNow, stamp,
      withoutBoxes, storeReturnRows] = await Promise.all([
      getActivePackage(db), getAccounts(db), getReturnCustomers(db), getPickups(db), getSignatures(db), getRouteEnd(db), getCachedStatement(db),
      pendingEventCount(db), pendingDeliveryCustomers(db), db.getFirstAsync<{ atualizado_em: string }>('SELECT atualizado_em FROM sync_estado WHERE id = 1'),
      getDeliveriesWithoutBoxes(db), getStoreReturns(db),
    ])
    setDeliveriesWithoutBoxes(withoutBoxes)
    setStoreReturns(storeReturnRows)
    setAccounts(accountRows)
    setReturnCustomers(returnCustomerRows)
    setPickups(pickupRows)
    setSignatures(signatureRows)
    setRouteEndId(routeEnd?.bubble_id ?? null)
    setPackageExpiry(packageRow?.expires_at ?? null)
    setPending(pendingCount)
    setPendingDeliveryIds(pendingDeliveryIdsNow)
    setStatement(cached)
    setUpdatedAt(stamp?.atualizado_em ?? null)
  }, [db])

  const pullNow = useCallback(async (silent = false) => {
    lastPullAt.current = Date.now()
    if (silent) {
      // Atualização de fundo: não ocupa a tela; sem sinal, segue com o que já está no aparelho.
      if (DEMO_MODE) return
      try {
        const pull = await api.pull(token)
        await savePull(db, pull, token, await getDeviceId())
        await api.statement(token).then((statement) => saveStatement(db, statement)).catch(() => undefined)
        await reload()
      } catch { /* sem conexão */ }
      return
    }
    setBusy(true)
    setNotice('Baixando o turno…')
    try {
      if (DEMO_MODE) {
        const active = await getActivePackage(db)
        if (!active || new Date(active.expires_at) <= new Date()) {
          const deviceId = await getDeviceId()
          await savePull(db, DEMO_PULL, DEMO_TOKEN, deviceId)
        }
        await reload()
        setNotice('Modo sem API · dados locais prontos para teste.')
        return
      }
      const deviceId = await getDeviceId()
      const pull = await api.pull(token)
      await savePull(db, pull, token, deviceId)
      await reload()
      setNotice(`Turno atualizado · ${pull.tabelas.reduce((sum, table) => sum + table.linhas.length, 0)} registros`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível atualizar o turno.')
      await reload()
    } finally { setBusy(false) }
  }, [db, reload, token])

  useEffect(() => {
    void reload().then(async () => {
      const active = await getActivePackage(db)
      if (!active || new Date(active.expires_at) <= new Date()) await pullNow()
    })
  }, [db, pullNow, reload])

  useEffect(() => {
    setSpeedVisible(true)
  }, [])

  // GPS como na página: a cada 5 min. Com "Sempre" o Android coleta com o app fechado; senão, enquanto está aberto.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined
    void startGpsTracking().then((mode) => {
      setGpsMode(mode)
      if (mode !== 'em_uso') return
      const tick = async () => {
        if (AppState.currentState !== 'active') return
        try {
          if (await captureGpsNow() && !DEMO_MODE) await flushGpsQueue(db, token)
        } catch { /* sem GPS ou sem sinal: tenta no próximo ciclo */ }
      }
      void tick()
      timer = setInterval(() => void tick(), GPS_INTERVAL_MS)
    }).catch(() => setGpsMode('negado'))
    return () => { if (timer) clearInterval(timer) }
  }, [db, token])

  // Histórico para o offline: baixa o turno e o extrato de tempos em tempos e ao voltar para o app.
  useEffect(() => {
    const timer = setInterval(() => void pullNow(true), BACKGROUND_PULL_MS)
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - lastPullAt.current > BACKGROUND_PULL_MS) void pullNow(true)
    })
    return () => { clearInterval(timer); subscription.remove() }
  }, [pullNow])

  useEffect(() => {
    if (!speedVisible) return

    speedTruckX.setValue(-280)
    const truckMotion = Animated.loop(
      Animated.sequence([
        Animated.timing(speedTruckX, { toValue: 280, duration: 3200, easing: Easing.linear, useNativeDriver: true }),
        Animated.timing(speedTruckX, { toValue: -280, duration: 0, useNativeDriver: true }),
      ]),
    )
    truckMotion.start()
    const timer = setTimeout(() => setSpeedVisible(false), 6000)
    return () => {
      clearTimeout(timer)
      truckMotion.stop()
    }
  }, [speedVisible, speedTruckX])

  const deliveryGroups = useMemo<DeliveryGroup[]>(() => {
    const grouped = new Map<string, DeliveryGroup>()
    for (const account of accounts) {
      if (account.codigo_de_operacao !== 'S' || account.confirmacao_do_motorista || !account.cliente_id) continue
      let group = grouped.get(account.cliente_id)
      if (!group) {
        group = {
          clienteId: account.cliente_id,
          cliente: account.cliente ?? 'Cliente sem nome',
          rota: account.rota,
          requiresStoreCode: false,
          expected: { bandeja: 0, caixotao: 0, maloqueira: 0, outros: 0, isopor: 0, agua_de_coco: 0 },
        }
        grouped.set(account.cliente_id, group)
      }
      if (account.exige_codigo_loja) group.requiresStoreCode = true
      let boxes: Record<string, number> = {}
      try { boxes = account.caixas ? JSON.parse(account.caixas) as Record<string, number> : {} } catch { /* ignore malformed box cache */ }
      for (const { id } of DELIVERY_BOX_TYPES) group.expected[id] += Number(boxes[id]) || 0
    }
    return [...grouped.values()].map((group) => ({
      ...group,
      expected: Object.fromEntries(DELIVERY_BOX_TYPES.map(({ id }) => [id, Math.abs(group.expected[id])])) as Record<DeliveryBoxType, number>,
    }))
  }, [accounts])

  const syncNow = async () => {
    setBusy(true)
    if (DEMO_MODE) {
      try {
        await reload()
        setNotice('Modo demonstração: a sincronização com o servidor está desativada.')
      } catch (error) {
        setNotice(error instanceof Error ? error.message : 'Não foi possível atualizar os dados locais.')
      } finally {
        setBusy(false)
      }
      return
    }
    setNotice('Sincronizando eventos e GPS…')
    try {
      const events = await flushEventQueue(db, token)
      const gps = await flushGpsQueue(db, token)
      await reload()
      const queued = events.pending || gps.pending
      setNotice(queued
        ? events.error ?? gps.error ?? 'Há registros aguardando conexão.'
        : `Sincronização concluída · ${events.sent} eventos · ${gps.batches} lotes de GPS${events.rejected ? ` · ${events.rejected} recusados` : ''}`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Falha ao sincronizar.')
      await reload()
    } finally { setBusy(false) }
  }

  const submitEvent = async (
    type: string,
    payload: Record<string, unknown>,
    confirmation: string,
    options?: { eventId?: string; file?: QueuedAttachment | QueuedAttachment[] },
  ): Promise<boolean> => {
    const targetId = Object.values(payload).find((value): value is string => typeof value === 'string')
    if (targetId && await hasPendingAction(db, type, targetId)) {
      setNotice('Esta ação já está na fila de sincronização.')
      return false
    }
    setBusy(true)
    setNotice('Salvando no aparelho…')
    const id = options?.eventId ?? Crypto.randomUUID()
    try {
      await enqueueEvent(db, { id, type, occurredAt: new Date().toISOString(), payload }, options?.file)
      if (DEMO_MODE) {
        await applyLocalEvent(db, type, payload)
        setNotice(`${confirmation} salvo localmente · modo demonstração (não enviado).`)
        await reload()
        return true
      }
      await flushEventQueue(db, token)
      const state = await getEventState(db, id)
      if (state?.status === 'aceito' || state?.status === 'repetido') {
        setNotice(`${confirmation} · confirmado pelo servidor`)
      } else if (state?.status === 'recusado') {
        setNotice(reasonMessage(state.motivo))
      } else {
        setNotice(`${confirmation} · salvo no aparelho, aguardando sincronização`)
      }
      if (state?.status === 'aceito' && state.motivo) setNotice(`${confirmation} · ${reasonMessage(state.motivo)}`)
      await reload()
      return true
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível registrar a ação.')
      await reload()
      return false
    } finally { setBusy(false) }
  }

  const captureLocation = async () => {
    setBusy(true)
    try {
      const active = await getActivePackage(db)
      if (!active || new Date(active.expires_at) <= new Date()) throw new Error('Pacote expirado. Atualize o turno antes de registrar GPS.')
      const permission = await Location.requestForegroundPermissionsAsync()
      if (permission.status !== 'granted') throw new Error('Permissão de localização não concedida.')
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      await addGpsPoint(db, active.id, {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        speed: position.coords.speed,
        recordedAt: new Date(position.timestamp).toISOString(),
      })
      if (DEMO_MODE) {
        setNotice('Localização salva no aparelho · modo demonstração (não enviada).')
        return
      }
      setNotice('Localização salva no aparelho. Tentando enviar…')
      const result = await flushGpsQueue(db, token)
      setNotice(result.pending ? result.error ?? 'GPS salvo e aguardando conexão.' : 'Localização confirmada pelo servidor.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível registrar a localização.')
    } finally { setBusy(false); await reload() }
  }

  const captureDeliveryPhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync()
    if (permission.status !== 'granted') {
      Alert.alert('Câmera', 'Autorize o uso da câmera para fotografar a entrega.')
      return
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.72, cameraType: ImagePicker.CameraType.back })
    if (!result.canceled && result.assets[0]?.uri) setDeliveryPhotoUri(result.assets[0].uri)
  }

  const persistDeliveryPhoto = (sourceUri: string, fileId: string) => persistFile(sourceUri, fileId, 'foto', 'image/jpeg', 'jpg')

  // Copia o arquivo para a pasta do app (sobrevive ao fechar) e guarda o hash para o envio conferir.
  const persistFile = async (
    sourceUri: string, fileId: string, type: QueuedFile['type'], contentType: string, extension: string,
  ): Promise<QueuedAttachment> => {
    const directory = new Directory(Paths.document, 'delivery-photos')
    directory.create({ idempotent: true, intermediates: true })
    const file = new File(directory, `${type}-${fileId}.${extension}`)
    try {
      await new File(sourceUri).copy(file)
      if (file.size > 10 * 1024 * 1024) throw new Error('O arquivo passa do limite de 10 MB. Grave ou fotografe de novo.')
      const digest = new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, await file.bytes()))
      const sha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
      return { id: fileId, type, contentType, localUri: file.uri, sha256 }
    } catch (error) {
      if (file.exists) file.delete()
      throw error
    }
  }

  const saveDelivery = async () => {
    const group = deliveryGroups.find((item) => item.clienteId === deliveryCustomerId)
    if (!group) return setNotice('Não encontrei as entregas pendentes deste cliente. Atualize o turno.')
    if (!deliveryPhotoUri) return setNotice('Tire uma foto para confirmar a entrega.')

    const counted = Object.fromEntries(DELIVERY_BOX_TYPES.map(({ id }) => [id, Number.parseInt(deliveryCounts[id], 10) || 0])) as Record<DeliveryBoxType, number>
    const differences = Object.fromEntries(DELIVERY_BOX_TYPES
      .filter(({ id }) => counted[id] !== group.expected[id])
      .map(({ id }) => [id, counted[id]]))
    if (Object.keys(differences).length && group.requiresStoreCode && !deliveryStoreCode.trim())
      return setNotice('Para alterar a contagem deste cliente, informe o código da loja.')
    const eventId = Crypto.randomUUID()
    const fileId = Crypto.randomUUID()

    setBusy(true)
    try {
      const permission = await Location.requestForegroundPermissionsAsync()
      if (permission.status !== 'granted') throw new Error('A localização é necessária para confirmar a entrega.')
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      const attachment = await persistDeliveryPhoto(deliveryPhotoUri, fileId)
      const audio = deliveryAudioUri ? await persistFile(deliveryAudioUri, Crypto.randomUUID(), 'audio', 'audio/mp4', 'm4a') : null
      setBusy(false)
      const saved = await submitEvent('entrega_confirmada', {
        cliente_id: group.clienteId,
        conferido: differences,
        observacoes: deliveryNotes.trim(),
        codigo_loja: deliveryStoreCode.trim() || undefined,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      }, 'Entrega', { eventId, file: audio ? [attachment, audio] : attachment })
      if (saved) {
        setDeliveryVisible(false)
        setDeliveryCustomerId(null)
        setDeliveryPhotoUri(null)
        setDeliveryAudioUri(null)
        setDeliveryStoreCode('')
        setDeliveryNotes('')
        setDeliveryCounts(EMPTY_DELIVERY_COUNTS)
      } else {
        for (const item of audio ? [attachment, audio] : [attachment]) if (new File(item.localUri).exists) new File(item.localUri).delete()
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível preparar a confirmação da entrega.')
    } finally { setBusy(false) }
  }

  // Áudio da entrega: o motorista grava um recado curto, enviado junto com a foto.
  const toggleRecording = async () => {
    try {
      if (recording) {
        await recorder.stop()
        setRecording(false)
        if (recorder.uri) setDeliveryAudioUri(recorder.uri)
        return
      }
      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) return Alert.alert('Microfone', 'Autorize o microfone para gravar o áudio da entrega.')
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
      setDeliveryAudioUri(null)
      setRecording(true)
    } catch (error) {
      setRecording(false)
      setNotice(error instanceof Error ? error.message : 'Não foi possível gravar o áudio.')
    }
  }

  // Posição para eventos em que a página registra onde o motorista estava; sem GPS o evento segue sem ela.
  const currentPosition = async () => {
    try {
      const permission = await Location.getForegroundPermissionsAsync()
      if (permission.status !== 'granted') return {}
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      return { latitude: position.coords.latitude, longitude: position.coords.longitude }
    } catch { return {} }
  }

  // Seta da lista: cliente com canhoto do dia e sem saída de caixas. Sem foto, como na página.
  const confirmWithoutBoxes = async (clienteId: string, cliente: string | null) => {
    const position = await currentPosition()
    if (!('latitude' in position)) return setNotice('Ative a localização para confirmar a entrega.')
    await submitEvent('entrega_confirmada', { cliente_id: clienteId, conferido: {}, observacoes: '', ...position }, `Entrega ${cliente ?? ''}`.trim())
  }

  const openStoreReturn = (clienteId: string, caixas: string | null) => {
    let boxes: Record<string, number> = {}
    try { boxes = caixas ? JSON.parse(caixas) as Record<string, number> : {} } catch { /* sem caixas */ }
    setStoreReturnCounts(Object.fromEntries(STORE_RETURN_BOX_TYPES.map(({ id }) => [id, String(Math.abs(Number(boxes[id]) || 0))])) as Record<StoreReturnBoxType, string>)
    setStoreReturnCustomerId(clienteId)
  }

  // "Confirme o Retorno" da página: o motorista confere o que a loja lançou.
  const saveStoreReturn = async () => {
    if (!storeReturnCustomerId) return
    const conferido = Object.fromEntries(STORE_RETURN_BOX_TYPES.map(({ id }) => [id, Number.parseInt(storeReturnCounts[id], 10) || 0]))
    const saved = await submitEvent('retorno_loja_confirmado', { cliente_id: storeReturnCustomerId, conferido, ...await currentPosition() }, 'Retorno da loja')
    if (saved) setStoreReturnCustomerId(null)
  }

  const resetCanhoto = () => {
    setCanhotoVisible(false)
    setCanhotoPhoto(null)
    setCanhotoCode('')
    setCanhotoSignatureId(null)
    setCanhotoInvoice(null)
  }

  // Leitor da página: canhoto escolhido pelo código do cliente, ou nota e CNPJ lidos da chave da NF-e; sempre com foto.
  const saveCanhoto = async () => {
    if (!canhotoPhoto) return setNotice('Fotografe o canhoto assinado.')
    if (!canhotoSignatureId && !canhotoInvoice) return setNotice('Escolha o canhoto na lista ou leia o código da nota.')
    const eventId = Crypto.randomUUID()
    const attachment = await persistDeliveryPhoto(canhotoPhoto, Crypto.randomUUID())
    const saved = await submitEvent('canhoto_fotografado', {
      controle_assinatura_id: canhotoSignatureId ?? '',
      nota: canhotoSignatureId ? '' : canhotoInvoice?.nota ?? '',
      cnpj_emissor: canhotoSignatureId ? '' : canhotoInvoice?.cnpj ?? '',
      ...await currentPosition(),
    }, 'Canhoto', { eventId, file: attachment })
    if (saved) resetCanhoto()
    else if (new File(attachment.localUri).exists) new File(attachment.localUri).delete()
  }

  // A página marca o aviso de vencimento da carteira ao abrir o registro de retorno.
  const openReturn = async () => {
    const notice = await getDueLicenseNotice(db)
    if (notice) {
      const due = notice.data_de_validade ? new Date(notice.data_de_validade).toLocaleDateString('pt-BR') : 'em breve'
      Alert.alert('Carteira de motorista', `Sua CNH vence em ${due}. Providencie a renovação.`, [{
        text: 'Entendi',
        onPress: () => void submitEvent('aviso_carteira_lido', { validade_carteira_id: notice.bubble_id, aviso: notice.aviso }, 'Aviso da carteira'),
      }])
    }
    setReturnVisible(true)
  }

  const closeRoute = async () => {
    if (!routeEndId) return
    await submitEvent('rota_encerrada', { fim_de_rota_id: routeEndId, encerrada_em: new Date().toISOString(), ...await currentPosition() }, 'Fim de rota')
  }

  const showStatement = async () => {
    setTab('turno')
    setBusy(true)
    try {
      if (DEMO_MODE) {
        await saveStatement(db, DEMO_STATEMENT)
        setStatement(DEMO_STATEMENT)
        setNotice('Extrato de demonstração carregado sem API.')
        return
      }
      const result = await api.statement(token)
      await saveStatement(db, result)
      setStatement(result)
      setNotice('Extrato atualizado.')
    } catch (error) {
      const cached = await getCachedStatement(db)
      setStatement(cached)
      setNotice(error instanceof Error ? `${error.message} Exibindo a última cópia salva.` : 'Exibindo o último extrato salvo.')
    } finally { setBusy(false) }
  }

  const saveReturn = async () => {
    if (!returnCustomerId) {
      setNotice('Selecione o cliente do retorno.')
      return
    }
    const quantities = Object.fromEntries(
      BOX_TYPES.map(({ id }) => [id, Number.parseInt(returnBoxes[id], 10) || 0]),
    ) as Record<BoxType, number>
    const boxes = Object.fromEntries(Object.entries(quantities).filter(([, quantity]) => quantity > 0))
    const noPickupReason = returnNoPickupReason.trim()
    if (!Object.keys(boxes).length && !noPickupReason) {
      setNotice('Informe ao menos uma quantidade ou o motivo de não coleta.')
      return
    }

    setBusy(true)
    try {
      const permission = await Location.requestForegroundPermissionsAsync()
      if (permission.status !== 'granted') throw new Error('A localização é necessária para registrar o retorno.')
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
      setBusy(false)
      const saved = await submitEvent('retorno_registrado', {
        cliente_id: returnCustomerId,
        caixas: boxes,
        motivo_nao_coleta: noPickupReason,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      }, 'Retorno')
      if (saved) {
        setReturnVisible(false)
        setReturnBoxes(Object.fromEntries(BOX_TYPES.map(({ id }) => [id, ''])) as Record<BoxType, string>)
        setReturnCustomerId('')
        setReturnCustomerSearch('')
        setReturnNoPickupReason('')
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível obter a localização do retorno.')
    } finally {
      setBusy(false)
    }
  }

  const packageIsExpired = useMemo(() => !packageExpiry || new Date(packageExpiry) <= new Date(), [packageExpiry])
  const selectedReturnCustomer = returnCustomers.find((customer) => customer.cliente_id === returnCustomerId)
  const filteredReturnCustomers = returnCustomers.filter((customer) => {
    const query = returnCustomerSearch.trim().toLocaleLowerCase('pt-BR')
    return !query || `${customer.nome ?? ''} ${customer.codigo ?? ''}`.toLocaleLowerCase('pt-BR').includes(query)
  }).slice(0, 80)
  const selectedDelivery = deliveryGroups.find((group) => group.clienteId === deliveryCustomerId)
  const pendingDeliverySet = useMemo(() => new Set(pendingDeliveryIds), [pendingDeliveryIds])

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <Image source={ICONS.logo} resizeMode="contain" style={styles.headerLogo} />
          <View>
            <Text style={styles.headerTitle}>{driverName}</Text>
            <Text style={styles.headerCaption}>{new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' })} · {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir configurações" onPress={() => setSettingsVisible(true)} style={styles.iconButton}>
          <Ionicons name="settings-outline" size={22} color={COLORS.ink} />
        </Pressable>
      </View>

      <View style={styles.statusBar}>
        <View style={styles.welcomeIcon}>
          <Ionicons name="sunny-outline" size={17} color={COLORS.brandDark} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.statusWelcome}>Bem-vindo, {driverName}</Text>
          <Text style={styles.statusSubtitle}>Que sua rota seja segura e produtiva</Text>
        </View>
        <View style={styles.topBus}>
          <Ionicons name="bus-outline" size={20} color={COLORS.brandDark} />
          <Text style={styles.topBusText}>Em breve</Text>
        </View>
      </View>

      {tab === 'turno' ? (
        <ScrollView ref={turnScroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={() => void openReturn()}
            style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
          >
            <View style={styles.heroTextWrap}>
              <Text style={styles.heroEyebrow}>ROTINA DO MOTORISTA</Text>
              <Text style={styles.heroTitle}>Registrar retorno de caixas</Text>
              <Text style={styles.heroSubtitle}>Selecione o cliente, informe as caixas e registre a localização.</Text>
            </View>
            <Floating3DImage source={ICONS.hero} style={styles.heroImage} />
          </Pressable>

          <View style={styles.quickRow}>
            <QuickAction
              label="Atualizar turno"
              icon="refresh-outline"
              artwork={ICONS.pin}
              badge={updatedAt ? `às ${new Date(updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Baixar'}
              disabled={busy}
              onPress={() => void pullNow()}
            />
            <QuickAction
              label="Canhotos"
              icon="document-text-outline"
              artwork={ICONS.checklist}
              badge={signatures.length ? `${signatures.length} pendente(s)` : 'Ler canhoto'}
              disabled={false}
              onPress={() => setCanhotoVisible(true)}
            />
            <QuickAction
              label="Fim de rota"
              icon="flag-outline"
              artwork={ICONS.truck}
              badge={routeEndId ? undefined : 'Concluído'}
              disabled={!routeEndId}
              onPress={() => void closeRoute()}
            />
          </View>

          <SectionHeading title="Entregas do turno" icon="cube-outline" artwork={ICONS.boxes} />
          {deliveryGroups.length === 0 ? <EmptyCard text="Nenhuma entrega pendente foi encontrada no pacote do turno." /> :
            deliveryGroups.map((group) => (
              <Card key={group.clienteId} style={styles.listCard}>
                <View style={styles.cardTitleRow}>
                  <View style={styles.smallIcon}><Ionicons name="storefront-outline" size={18} color={COLORS.brandDark} /></View>
                  <View style={styles.flex}><Text style={styles.cardTitle}>{group.cliente}</Text><Text style={styles.cardMeta}>Rota · {group.rota ?? 'não informada'}</Text></View>
                </View>
                <Text style={styles.cardMeta}>Contagem esperada das saídas pendentes:</Text>
                <View style={styles.boxGrid}>{DELIVERY_BOX_TYPES.filter(({ id }) => group.expected[id] > 0).map(({ id, label }) => <Metric key={id} label={label} value={group.expected[id]} compact />)}</View>
                {pendingDeliverySet.has(group.clienteId) && <Text style={styles.cardMeta}>{DEMO_MODE ? 'Entrega salva no aparelho · modo demonstração (não enviada).' : 'Entrega e foto aguardam sincronização.'}</Text>}
                <ActionButton label={pendingDeliverySet.has(group.clienteId) ? 'Entrega já registrada' : 'Conferir e confirmar entrega'} icon="checkmark-circle-outline" artwork={ICONS.boxes} disabled={busy || packageIsExpired || pendingDeliverySet.has(group.clienteId)} onPress={() => {
                  setDeliveryCustomerId(group.clienteId)
                  setDeliveryCounts(Object.fromEntries(DELIVERY_BOX_TYPES.map(({ id }) => [id, String(group.expected[id])])) as Record<DeliveryBoxType, string>)
                  setDeliveryPhotoUri(null)
                  setDeliveryNotes('')
                  setDeliveryVisible(true)
                }} />
              </Card>
            ))}

          {deliveriesWithoutBoxes.length > 0 && <SectionHeading title="Entregas sem caixas" icon="arrow-forward-circle-outline" artwork={ICONS.canhoto} />}
          {deliveriesWithoutBoxes.map((item) => (
            <Card key={`sem-caixas-${item.cliente_id}`} style={styles.listCard}>
              <Text style={styles.cardTitle}>{item.cliente ?? 'Cliente sem nome'}</Text>
              <Text style={styles.cardMeta}>{item.notas} nota(s) do dia · sem saída de caixas</Text>
              <ActionButton
                label={pendingDeliverySet.has(item.cliente_id) ? 'Entrega já registrada' : 'Confirmar entrega'}
                icon="arrow-forward-circle-outline"
                disabled={busy || packageIsExpired || pendingDeliverySet.has(item.cliente_id)}
                onPress={() => void confirmWithoutBoxes(item.cliente_id, item.cliente)}
              />
            </Card>
          ))}

          <SectionHeading title="Recolhimentos" icon="archive-outline" artwork={ICONS.cash} />
          {pickups.length === 0 ? <EmptyCard text="Nenhum recolhimento pendente no pacote." /> : pickups.map((pickup) => (
            <Card key={pickup.bubble_id} style={styles.listCard}>
              <Text style={styles.cardTitle}>{pickup.fornecedor ?? 'Fornecedor'}</Text>
              <Text style={styles.cardMeta}>{pickup.objeto ?? 'Caixa'} · {pickup.endereco_texto ?? 'Endereço não informado'}</Text>
              <ActionButton label="Marcar recolhido" icon="checkmark-outline" artwork={ICONS.cash} disabled={busy || packageIsExpired} onPress={() => void submitEvent('recolhimento_feito', { recolhimento_id: pickup.bubble_id, recolhido: true }, 'Recolhimento')} />
            </Card>
          ))}

          <SectionHeading title="Retornos lançados pela loja" icon="return-down-back-outline" artwork={ICONS.boxes} />
          {storeReturns.length === 0
            ? <EmptyCard text="Nenhum retorno da loja aguardando sua conferência." />
            : storeReturns.map((item) => (
              <Card key={`loja-${item.cliente_id}`} style={styles.listCard}>
                <Text style={styles.cardTitle}>{item.cliente ?? 'Cliente sem nome'}</Text>
                <Text style={styles.cardMeta}>A loja lançou este retorno. Confira as caixas antes de levar.</Text>
                <ActionButton label="Conferir retorno" icon="checkmark-circle-outline" artwork={ICONS.boxes} disabled={busy || packageIsExpired}
                  onPress={() => openStoreReturn(item.cliente_id, item.caixas)} />
              </Card>
            ))}

          <View onLayout={(event) => { canhotoSectionY.current = event.nativeEvent.layout.y }}>
            <SectionHeading title="Canhotos pendentes" icon="receipt-outline" artwork={ICONS.checklist} />
          </View>
          {signatures.length === 0 ? <EmptyCard text="Nenhum canhoto pendente no pacote." /> : signatures.slice(0, 30).map((item) => (
            <Card key={item.bubble_id} style={styles.listCard}>
              <Text style={styles.cardTitle}>{item.cliente ?? 'Cliente'} · Nota {item.numero_do_documento ?? item.nota ?? '—'}</Text>
              <Text style={styles.cardMeta}>Código do cliente {item.codigo_cliente ?? '—'}</Text>
              <ActionButton label="Fotografar canhoto" icon="camera-outline" artwork={ICONS.canhoto} disabled={busy || packageIsExpired} onPress={() => {
                setCanhotoCode(item.codigo_cliente ?? '')
                setCanhotoSignatureId(item.bubble_id)
                setCanhotoVisible(true)
              }} />
            </Card>
          ))}

          <SectionHeading title="Localização" icon="navigate-outline" artwork={ICONS.pin} />
          <Card style={styles.listCard}>
            <Text style={styles.cardMeta}>{gpsMode === 'sempre'
              ? 'Rota registrada a cada 5 minutos, mesmo com o app fechado.'
              : gpsMode === 'em_uso'
                ? 'Rota registrada a cada 5 minutos enquanto o app está aberto. Para registrar com o app fechado, permita a localização "o tempo todo".'
                : 'Localização desativada: a rota não está sendo registrada.'}</Text>
            <ActionButton label="Registrar ponto GPS" icon="locate-outline" artwork={ICONS.pin} disabled={busy || packageIsExpired} busy={busy} onPress={() => void captureLocation()} />
          </Card>

          <View onLayout={(event) => { statementSectionY.current = event.nativeEvent.layout.y }}>
            <StatementInline statement={statement} demo={DEMO_MODE} busy={busy} onReload={() => void showStatement()} />
          </View>

          <View style={styles.syncPanel}>
            <View style={styles.flex}><Text style={styles.syncTitle}>{DEMO_MODE ? `${pending} registro(s) salvo(s) localmente` : `${pending} evento(s) aguardando envio`}</Text><Text style={styles.syncCaption}>{DEMO_MODE ? 'Modo demonstração · sem sincronização' : updatedAt ? `Pacote salvo ${formatDate(updatedAt)}` : 'Baixe o turno para iniciar'}</Text></View>
            <Pressable accessibilityRole="button" onPress={() => void syncNow()} disabled={busy} style={styles.syncIcon}>
              {busy ? <ActivityIndicator color={COLORS.brandDark} /> : <Ionicons name="sync-outline" size={22} color={COLORS.brandDark} />}
            </Pressable>
          </View>
          {!!notice && <Notice text={notice} />}
          <View style={{ height: 30 }} />
        </ScrollView>
      ) : (
        <StatementScreen statement={statement} busy={busy} notice={notice} demo={DEMO_MODE} onReload={() => void showStatement()} />
      )}

      <Modal visible={settingsVisible} transparent animationType="fade" onRequestClose={() => setSettingsVisible(false)}>
        <ModalFrame title="Configurações" onClose={() => setSettingsVisible(false)}>
          <Text style={styles.cardMeta}>{DEMO_MODE ? 'Modo de demonstração · dados fictícios e locais' : 'Sessão do motorista'}</Text>
          <ActionButton label="Fechar" icon="close-outline" onPress={() => setSettingsVisible(false)} />
          <ActionButton
            label="Sair do aplicativo"
            icon="log-out-outline"
            onPress={() => Alert.alert('Sessão', 'Deseja sair do aplicativo?', [
              { text: 'Cancelar', style: 'cancel' },
              { text: 'Sair', style: 'destructive', onPress: () => { setSettingsVisible(false); void onLogout() } },
            ])}
          />
        </ModalFrame>
      </Modal>

      <Modal visible={speedVisible} transparent animationType="fade" onRequestClose={() => setSpeedVisible(false)}>
        <View style={styles.speedBackdrop}>
          <View style={styles.speedCard}>
            <View style={styles.speedHeader}>
              <Text style={styles.speedTitle}>Respeite o limite de velocidade</Text>
              <View style={styles.speedTimer}><Text style={styles.speedTime}>6 s</Text></View>
            </View>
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
                    {[0, 1, 2, 3, 4, 5].map((left) => (
                      <View key={left} style={[styles.roadCenterDash, { left: left * 66 }]} />
                    ))}
                  </View>
                  <Animated.View style={[styles.animatedRoadTruck, { transform: [{ translateX: speedTruckX }] }]}>
                    <RoadTruckSideView />
                  </Animated.View>
                </View>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSpeedVisible(false)}
              style={({ pressed }) => [styles.speedContinueButton, pressed && styles.pressed]}
            >
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
              <Text style={styles.speedContinueText}>Entendi, vamos com segurança</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={deliveryVisible} transparent animationType="fade" onRequestClose={() => setDeliveryVisible(false)}>
        <ModalFrame title="Confirmar entrega" onClose={() => setDeliveryVisible(false)}>
          <Text style={styles.cardTitle}>{selectedDelivery?.cliente ?? 'Cliente'}</Text>
          <Text style={styles.cardMeta}>Confira as quantidades recebidas e fotografe a entrega. A divergência será calculada em relação às saídas pendentes.</Text>
          <Text style={[styles.fieldLabel, styles.fieldGap]}>Contagem recebida</Text>
          {DELIVERY_BOX_TYPES.map(({ id, label }) => (
            <View key={id} style={styles.quantityRow}>
              <View style={styles.flex}>
                <Text style={styles.cardTitle}>{label}</Text>
                <Text style={styles.cardMeta}>Esperado: {selectedDelivery?.expected[id] ?? 0}</Text>
              </View>
              <TextInput
                accessibilityLabel={`Contagem recebida de ${label}`}
                value={deliveryCounts[id]}
                onChangeText={(value) => setDeliveryCounts((current) => ({ ...current, [id]: value.replace(/[^0-9]/g, '').slice(0, 6) }))}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="0"
                style={styles.quantityInput}
              />
            </View>
          ))}
          <Text style={[styles.fieldLabel, styles.fieldGap]}>Observações</Text>
          <TextInput
            accessibilityLabel="Observações da entrega"
            value={deliveryNotes}
            onChangeText={setDeliveryNotes}
            placeholder="Opcional"
            multiline
            style={[styles.input, styles.returnReasonInput]}
          />
          {selectedDelivery?.requiresStoreCode && <>
            <Text style={[styles.fieldLabel, styles.fieldGap]}>Código da loja · obrigatório para alterar a contagem</Text>
            <TextInput accessibilityLabel="Código da loja" value={deliveryStoreCode} onChangeText={setDeliveryStoreCode}
              placeholder="Peça ao responsável da loja" autoCapitalize="none" style={styles.input} />
          </>}
          <Text style={[styles.fieldLabel, styles.fieldGap]}>Áudio · opcional</Text>
          <ActionButton
            label={recording ? 'Parar gravação' : deliveryAudioUri ? 'Gravar de novo' : 'Gravar áudio da entrega'}
            icon={recording ? 'stop-circle-outline' : 'mic-outline'}
            disabled={busy}
            onPress={() => void toggleRecording()}
          />
          {!!deliveryAudioUri && !recording && <Text style={styles.cardMeta}>Áudio gravado · vai junto com a entrega.</Text>}
          <Text style={[styles.fieldLabel, styles.fieldGap]}>Foto da entrega · obrigatória</Text>
          {deliveryPhotoUri ? <Image source={{ uri: deliveryPhotoUri }} resizeMode="cover" style={styles.deliveryPhotoPreview} /> : (
            <View style={styles.deliveryPhotoPlaceholder}>
              <Ionicons name="camera-outline" size={26} color={COLORS.brandDark} />
              <Text style={styles.cardMeta}>A foto será mantida no aparelho até sincronizar.</Text>
            </View>
          )}
          <ActionButton label={deliveryPhotoUri ? 'Tirar outra foto' : 'Fotografar entrega'} icon="camera-outline" onPress={() => void captureDeliveryPhoto()} disabled={busy} />
          <ActionButton label="Registrar entrega" icon="checkmark-circle-outline" artwork={ICONS.boxes} busy={busy} disabled={busy || !deliveryPhotoUri || packageIsExpired} onPress={() => void saveDelivery()} />
          {packageIsExpired && <Text style={styles.cardMeta}>Atualize o turno antes de confirmar a entrega.</Text>}
        </ModalFrame>
      </Modal>

      <Modal visible={canhotoVisible} transparent animationType="fade" onRequestClose={resetCanhoto}>
        <ModalFrame title="Canhoto" onClose={resetCanhoto}>
          <Text style={styles.cardMeta}>Leia o código de barras ou o QR da nota, ou escolha o canhoto pelo código do cliente. Depois fotografe o canhoto assinado.</Text>
          <CanhotoScanner
            photo={canhotoPhoto}
            onPhoto={(uri) => setCanhotoPhoto(uri)}
            onScanned={(data) => {
              const invoice = readInvoiceKey(data)
              if (!invoice) return Alert.alert('Código', 'Não encontrei a chave da nota neste código. Escolha o canhoto pelo código do cliente.')
              setCanhotoInvoice(invoice)
              setCanhotoSignatureId(null)
            }}
          />
          {!!canhotoInvoice && <Text style={styles.cardTitle}>Nota {canhotoInvoice.nota} · CNPJ {canhotoInvoice.cnpj}</Text>}
          <Text style={[styles.fieldLabel, styles.fieldGap]}>Código do cliente</Text>
          <TextInput accessibilityLabel="Código do cliente" value={canhotoCode}
            onChangeText={(value) => { setCanhotoCode(value); setCanhotoSignatureId(null) }}
            placeholder="Ex.: CL000500" autoCapitalize="characters" style={styles.input} />
          {canhotoCode.trim().length >= 3 && signatures
            .filter((item: SignatureRow) => (item.codigo_cliente ?? '').toUpperCase().includes(canhotoCode.trim().toUpperCase()))
            .slice(0, 20)
            .map((item: SignatureRow) => (
              <Pressable key={item.bubble_id} onPress={() => { setCanhotoSignatureId(item.bubble_id); setCanhotoInvoice(null) }}
                style={[styles.returnCustomerOption, canhotoSignatureId === item.bubble_id && styles.returnCustomerSelected]}>
                <Ionicons name={canhotoSignatureId === item.bubble_id ? 'checkmark-circle' : 'document-text-outline'} size={18} color={COLORS.brandDark} />
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>Nota {item.numero_do_documento ?? item.nota ?? '—'}</Text>
                  <Text style={styles.cardMeta}>{item.cliente ?? 'Cliente'}</Text>
                </View>
              </Pressable>
            ))}
          {!!canhotoPhoto && <Image source={{ uri: canhotoPhoto }} resizeMode="cover" style={styles.canhotoPreview} />}
          <ActionButton
            label="Registrar canhoto"
            icon="document-text-outline"
            artwork={ICONS.canhoto}
            busy={busy}
            disabled={busy || !canhotoPhoto || (!canhotoSignatureId && !canhotoInvoice) || packageIsExpired}
            onPress={() => void saveCanhoto()}
          />
        </ModalFrame>
      </Modal>

      <Modal visible={!!storeReturnCustomerId} transparent animationType="fade" onRequestClose={() => setStoreReturnCustomerId(null)}>
        <ModalFrame title="Confirme o retorno" onClose={() => setStoreReturnCustomerId(null)}>
          <Text style={styles.cardTitle}>{storeReturns.find((item) => item.cliente_id === storeReturnCustomerId)?.cliente ?? 'Cliente'}</Text>
          <Text style={styles.cardMeta}>Os números vêm do que a loja lançou. Corrija se contar diferente: a diferença vira divergência.</Text>
          {STORE_RETURN_BOX_TYPES.map(({ id, label }) => (
            <View key={id} style={styles.quantityRow}>
              <Text style={styles.cardTitle}>{label}</Text>
              <TextInput
                accessibilityLabel={`Quantidade conferida de ${label}`}
                value={storeReturnCounts[id]}
                onChangeText={(value) => setStoreReturnCounts((current) => ({ ...current, [id]: value.replace(/[^0-9]/g, '').slice(0, 6) }))}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="0"
                style={styles.quantityInput}
              />
            </View>
          ))}
          <ActionButton label="Concluir" icon="checkmark-circle-outline" artwork={ICONS.boxes} busy={busy} disabled={busy || packageIsExpired} onPress={() => void saveStoreReturn()} />
        </ModalFrame>
      </Modal>

      <Modal visible={returnVisible} transparent animationType="fade" onRequestClose={() => setReturnVisible(false)}>
        <ModalFrame title="Registrar retorno de caixas" onClose={() => setReturnVisible(false)}>
          <Floating3DImage source={ICONS.boxes} style={styles.modalArtwork} />
          <Text style={styles.cardMeta}>O retorno será salvo na fila do aparelho e enviado quando houver conexão. A localização é obrigatória.</Text>
          <Text style={styles.fieldLabel}>Cliente</Text>
          <TextInput
            accessibilityLabel="Buscar cliente para retorno"
            value={returnCustomerSearch}
            onChangeText={(value) => { setReturnCustomerSearch(value); setReturnCustomerId('') }}
            placeholder="Buscar por nome ou código"
            style={styles.input}
          />
          {selectedReturnCustomer ? (
            <Pressable onPress={() => setReturnCustomerId('')} style={[styles.returnCustomerOption, styles.returnCustomerSelected]}>
              <Ionicons name="checkmark-circle" size={19} color={COLORS.brandDark} />
              <View style={styles.flex}>
                <Text style={styles.cardTitle}>{selectedReturnCustomer.nome ?? 'Cliente sem nome'}</Text>
                {!!selectedReturnCustomer.codigo && <Text style={styles.cardMeta}>{selectedReturnCustomer.codigo}</Text>}
              </View>
              <Text style={styles.returnChange}>Alterar</Text>
            </Pressable>
          ) : returnCustomers.length === 0 ? (
            <Text style={styles.cardMeta}>Nenhum cliente de retorno no pacote. Atualize o turno quando estiver conectado.</Text>
          ) : (
            <View style={styles.returnCustomerList}>
              {filteredReturnCustomers.map((customer) => (
                <Pressable key={customer.cliente_id} onPress={() => { setReturnCustomerId(customer.cliente_id); setReturnCustomerSearch(customer.nome ?? customer.codigo ?? '') }} style={styles.returnCustomerOption}>
                  <Ionicons name="business-outline" size={18} color={COLORS.brandDark} />
                  <View style={styles.flex}>
                    <Text style={styles.cardTitle}>{customer.nome ?? 'Cliente sem nome'}</Text>
                    {!!customer.codigo && <Text style={styles.cardMeta}>{customer.codigo}</Text>}
                  </View>
                </Pressable>
              ))}
              {filteredReturnCustomers.length === 0 && <Text style={styles.cardMeta}>Nenhum cliente corresponde à busca.</Text>}
              {filteredReturnCustomers.length === 80 && <Text style={styles.cardMeta}>Refine a busca para ver outros clientes.</Text>}
            </View>
          )}
          <Text style={[styles.fieldLabel, styles.fieldGap]}>Quantidades</Text>
          {BOX_TYPES.map(({ id, label }) => (
            <View key={id} style={styles.quantityRow}>
              <Text style={styles.cardTitle}>{label}</Text>
              <TextInput
                accessibilityLabel={`Quantidade de ${label}`}
                value={returnBoxes[id]}
                onChangeText={(value) => setReturnBoxes((current) => ({ ...current, [id]: value.replace(/[^0-9]/g, '').slice(0, 6) }))}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="0"
                style={styles.quantityInput}
              />
            </View>
          ))}
          <Text style={[styles.fieldLabel, styles.fieldGap]}>Motivo de não coleta (se aplicável)</Text>
          <TextInput
            accessibilityLabel="Motivo de não coleta"
            value={returnNoPickupReason}
            onChangeText={setReturnNoPickupReason}
            placeholder="Informe o motivo quando não houver caixas"
            multiline
            style={[styles.input, styles.returnReasonInput]}
          />
          <ActionButton label="Registrar retorno" icon="checkmark-circle-outline" artwork={ICONS.boxes} busy={busy} disabled={busy || !returnCustomerId || packageIsExpired} onPress={() => void saveReturn()} />
          {packageIsExpired && <Text style={styles.cardMeta}>Atualize o turno antes de registrar um retorno.</Text>}
        </ModalFrame>
      </Modal>
    </SafeAreaView>
  )
}

function StatementInline({ statement, busy, demo, onReload }: { statement: Statement | null; busy: boolean; demo: boolean; onReload: () => void }) {
  return (
    <View style={{ marginTop: 4 }}>
      <SectionHeading title="Extrato" icon="bar-chart-outline" artwork={ICONS.chart} />
      <Card style={styles.listCard}>
        <View style={styles.cardTitleRow}>
          <View style={styles.smallIcon}><Ionicons name="time-outline" size={18} color={COLORS.brandDark} /></View>
          <View style={styles.flex}>
            <Text style={styles.cardTitle}>Coletados nas últimas 16 horas</Text>
            <Text style={styles.cardMeta}>{demo ? 'Dados locais de demonstração' : 'Valores retornados pelo servidor'}</Text>
          </View>
          <Pressable onPress={onReload} disabled={busy} style={styles.refreshButton}>
            <Ionicons name="refresh" size={17} color={COLORS.brandDark} />
          </Pressable>
        </View>
        <View style={styles.boxGrid}>
          {Object.entries(statement?.coletados_16h ?? {}).map(([name, value]) => <Metric key={name} label={name} value={value} />)}
        </View>
        {!Object.keys(statement?.coletados_16h ?? {}).length && <EmptyCard text="Atualize o extrato para consultar os coletados." />}
      </Card>
      <Text style={[styles.sectionTitle, { marginTop: 8, marginBottom: 8 }]}>Movimentos · 7 dias</Text>
      {!statement?.movimentos.length ? <EmptyCard text="Sem movimentos carregados." /> : statement.movimentos.map((item) => (
        <Card key={item.id} style={styles.listCard}>
          <Text style={styles.cardTitle}>{item.cliente ?? item.descricao ?? 'Movimento'}</Text>
          <Text style={styles.cardMeta}>{item.descricao ?? item.operacao ?? 'Operação'} · {formatDate(item.data)}</Text>
          <View style={styles.boxGrid}>{Object.entries(item.caixas).map(([name, value]) => <Metric key={name} label={name} value={value} compact />)}</View>
        </Card>
      ))}
    </View>
  )
}

function StatementScreen({ statement, busy, notice, demo, onReload }: { statement: Statement | null; busy: boolean; notice: string; demo: boolean; onReload: () => void }) {
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <SectionHeading title="Extrato" icon="bar-chart-outline" />
      <Card style={styles.listCard}>
        <View style={styles.cardTitleRow}><View style={styles.smallIcon}><Ionicons name="time-outline" size={18} color={COLORS.brandDark} /></View><View style={styles.flex}><Text style={styles.cardTitle}>Coletados nas últimas 16 horas</Text><Text style={styles.cardMeta}>{demo ? 'Dados locais de demonstração' : 'Valores retornados pelo servidor'}</Text></View></View>
        <View style={styles.boxGrid}>
          {Object.entries(statement?.coletados_16h ?? {}).map(([name, value]) => <Metric key={name} label={name} value={value} />)}
        </View>
      </Card>
      <View style={styles.sectionHeaderRow}><Text style={styles.sectionTitle}>Movimentos · 7 dias</Text><Pressable onPress={onReload} disabled={busy}><Ionicons name="refresh" size={20} color={COLORS.brandDark} /></Pressable></View>
      {!statement?.movimentos.length ? <EmptyCard text="Sem extrato carregado. Conecte-se e atualize para consultar." /> : statement.movimentos.map((item) => (
        <Card key={item.id} style={styles.listCard}>
          <View style={styles.cardTitleRow}><View style={styles.flex}><Text style={styles.cardTitle}>{item.cliente ?? item.descricao ?? 'Movimento'}</Text><Text style={styles.cardMeta}>{item.descricao ?? item.operacao ?? 'Operação'} · {formatDate(item.data)}</Text></View></View>
          <View style={styles.boxGrid}>{Object.entries(item.caixas).map(([name, value]) => <Metric key={name} label={name} value={value} compact />)}</View>
        </Card>
      ))}
      {!!notice && <Notice text={notice} />}
      <View style={{ height: 30 }} />
    </ScrollView>
  )
}

function CanhotoScanner({ photo, onPhoto, onScanned }: { photo: string | null; onPhoto: (uri: string) => void; onScanned: (data: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions()
  const [scanned, setScanned] = useState(false)

  const takePhoto = async () => {
    const cameraPermission = await ImagePicker.requestCameraPermissionsAsync()
    if (cameraPermission.status !== 'granted') {
      Alert.alert('Câmera', 'Autorize o uso da câmera para fotografar o canhoto.')
      return
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 })
    if (!result.canceled && result.assets[0]?.uri) onPhoto(result.assets[0].uri)
  }

  if (!permission) return <ActivityIndicator color={COLORS.brandDark} style={{ marginVertical: 20 }} />
  if (!permission.granted) {
    return (
      <Pressable onPress={() => void requestPermission()} style={styles.scannerRequest}>
        <Ionicons name="scan-outline" size={30} color={COLORS.brandDark} />
        <Text style={styles.scannerRequestText}>Ativar scanner da câmera</Text>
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
      <View style={styles.scannerFrame} />
      <View style={styles.scannerActions}>
        <Pressable onPress={() => setScanned(false)} style={styles.scannerButton}><Ionicons name="refresh" size={18} color="#fff" /><Text style={styles.scannerButtonText}>Ler novamente</Text></Pressable>
        <Pressable onPress={() => void takePhoto()} style={styles.scannerCapture}><Ionicons name="camera" size={22} color={COLORS.brandDark} /></Pressable>
      </View>
      {!!photo && <View style={styles.photoCaptured}><Ionicons name="checkmark-circle" size={16} color="#fff" /><Text style={styles.photoCapturedText}>Foto capturada</Text></View>}
    </View>
  )
}

function LoadingScreen({ label }: { label: string }) {
  return <SafeAreaView style={[styles.safe, styles.center]}><StatusBar style="dark" /><ActivityIndicator size="large" color={COLORS.brandDark} /><Text style={styles.cardMeta}>{label}</Text></SafeAreaView>
}

function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>
}

function BrandLogo({ size }: { size: number }) {
  const dashHeight = Math.max(2, size * 0.065)
  return (
    <View
      accessibilityLabel="Logo Comprove"
      style={[styles.brandLogo, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <View
        style={[styles.brandLogoShine, {
          left: size * 0.17,
          top: size * 0.12,
          width: size * 0.5,
          height: Math.max(2, size * 0.1),
          borderRadius: size,
        }]}
      />
      <View style={[styles.brandLogoDash, {
        left: size * 0.43,
        top: (size - dashHeight) / 2,
        width: size * 0.65,
        height: dashHeight,
        borderRadius: dashHeight / 2,
      }]} />
    </View>
  )
}

function Floating3DImage({ source, style }: { source: ImageSourcePropType; style: StyleProp<ImageStyle> }) {
  const float = useRef(new Animated.Value(0)).current
  const tilt = float.interpolate({ inputRange: [-4, 0], outputRange: ['-3deg', '3deg'] })
  useEffect(() => {
    const motion = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: -4, duration: 1100, useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 1100, useNativeDriver: true }),
    ]))
    motion.start()
    return () => motion.stop()
  }, [float])

  return (
    <Animated.Image
      source={source}
      resizeMode="contain"
      style={[style, { transform: [{ perspective: 700 }, { translateY: float }, { rotateY: tilt }] }]}
    />
  )
}

function ModalFrame({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <View style={styles.modalBackdrop}>
      <Pressable accessibilityLabel="Fechar janela" onPress={onClose} style={styles.modalDismissArea} />
      <View style={styles.modalCard}>
        <View style={styles.modalHeader}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onClose} style={styles.modalClose}>
            <Ionicons name="close" size={20} color={COLORS.ink} />
          </Pressable>
        </View>
        <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </View>
  )
}

function SectionHeading({ title, icon, artwork }: { title: string; icon: keyof typeof Ionicons.glyphMap; artwork?: ImageSourcePropType }) {
  return (
    <View style={styles.sectionHeaderRow}>
      <View style={styles.headingIcon}>
        {artwork ? <Floating3DImage source={artwork} style={styles.sectionArtwork} /> : <Ionicons name={icon} size={20} color={COLORS.brandDark} />}
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  )
}

function ActionButton({ label, icon, artwork, onPress, disabled, busy }: {
  label: string
  icon: keyof typeof Ionicons.glyphMap
  artwork?: ImageSourcePropType
  onPress: () => void
  disabled?: boolean
  busy?: boolean
}) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.actionButton, disabled && styles.actionDisabled, pressed && !disabled && styles.pressed]}>
      {busy ? <ActivityIndicator color={COLORS.ink} /> : artwork ? <Floating3DImage source={artwork} style={styles.buttonArtwork} /> : <Ionicons name={icon} size={19} color={COLORS.ink} />}
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  )
}

function QuickAction({ label, icon, artwork, badge, disabled, onPress }: {
  label: string
  icon: keyof typeof Ionicons.glyphMap
  artwork?: ImageSourcePropType
  badge?: string
  disabled: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.quickAction, disabled && styles.quickActionDisabled, pressed && !disabled && styles.pressed]}
    >
      {artwork ? <Floating3DImage source={artwork} style={styles.quickArtwork} /> : <Ionicons name={icon} size={24} color={disabled ? COLORS.muted : COLORS.brandDark} />}
      <Text style={[styles.quickText, disabled && { color: COLORS.muted }]}>{label}</Text>
      {!!badge && <Text style={[styles.pendingTag, !disabled && styles.readyTag]}>{badge}</Text>}
    </Pressable>
  )
}

function TabButton({ label, icon, active, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; active: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={onPress} style={[styles.tabButton, active && styles.tabButtonActive]}>
    <Ionicons name={icon} size={19} color={active ? COLORS.brandDark : COLORS.muted} /><Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{label}</Text>
  </Pressable>
}

function Metric({ label, value, compact }: { label: string; value: number; compact?: boolean }) {
  return <View style={[styles.metric, compact && styles.metricCompact]}><Text style={styles.metricLabel}>{label.replaceAll('_', ' ')}</Text><Text style={styles.metricValue}>{value}</Text></View>
}

function RoadTruckSideView() {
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

function EmptyCard({ text }: { text: string }) {
  return <View style={styles.emptyCard}><Ionicons name="file-tray-outline" size={24} color={COLORS.muted} /><Text style={styles.emptyText}>{text}</Text></View>
}

function Notice({ text }: { text: string }) {
  return <View style={styles.notice}><Ionicons name="information-circle-outline" size={18} color={COLORS.brandDark} /><Text style={styles.noticeText}>{text}</Text></View>
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

const COLORS = { brand: '#30d158', brandDark: '#1a7a3a', mint: '#eef7ea', chip: '#e4f3de', line: '#dcebd5', ink: '#0f1f12', muted: '#788a76', white: '#ffffff' }

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.mint },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  loginWrap: { flex: 1, justifyContent: 'center', padding: 22 },
  brandLogo: { backgroundColor: '#347c42', borderWidth: 1, borderColor: '#559864', alignSelf: 'center', marginBottom: 13, elevation: 4, shadowColor: '#173f21', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.24, shadowRadius: 4 },
  brandLogoShine: { position: 'absolute', backgroundColor: 'rgba(220, 255, 220, 0.12)' },
  brandLogoDash: { position: 'absolute', backgroundColor: '#f4f8ef' },
  brandTitle: { textAlign: 'center', fontSize: 28, fontWeight: '800', color: COLORS.ink, letterSpacing: -0.6 },
  brandSubtitle: { textAlign: 'center', fontSize: 13, color: COLORS.muted, marginTop: 3, marginBottom: 23 },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: COLORS.ink, flex: 1 },
  fieldLabel: { fontSize: 12, color: '#51654f', marginBottom: 7, fontWeight: '600' },
  fieldGap: { marginTop: 14 },
  input: { height: 48, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, backgroundColor: '#f7fbf5', paddingHorizontal: 14, color: COLORS.ink, fontSize: 15 },
  errorText: { color: '#b42318', marginTop: 10, fontSize: 13 },
  smallNote: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 15, textAlign: 'center' },
  header: { height: 58, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink, lineHeight: 21 },
  headerCaption: { fontSize: 11, color: COLORS.muted },
  iconButton: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4b91e5', borderWidth: 1, borderColor: '#77a9eb', elevation: 5, shadowColor: '#184d88', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.22, shadowRadius: 6 },
  statusBar: { marginHorizontal: 16, marginTop: 2, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10, borderRadius: 17, backgroundColor: '#edf7e9', borderWidth: 1, borderColor: '#d2e8cd' },
  welcomeIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#d4e8d0' },
  statusWelcome: { color: COLORS.brandDark, fontSize: 17, fontWeight: '900', lineHeight: 21 },
  statusSubtitle: { color: '#71866f', fontSize: 10, marginTop: 2, lineHeight: 13 },
  statusDot: { width: 8, height: 8, borderRadius: 4 }, dotOk: { backgroundColor: '#2fae52' }, dotWarning: { backgroundColor: '#d88b1d' },
  statusText: { flex: 1, color: COLORS.ink, fontSize: 11, fontWeight: '600' },
  refreshButton: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.chip },
  topBus: { height: 30, minWidth: 64, borderRadius: 15, backgroundColor: '#eef2ed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 7 },
  topBusText: { color: COLORS.muted, fontSize: 8, fontWeight: '800' },
  tabBar: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 5 },
  tabButton: { flex: 1, height: 42, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  tabButtonActive: { backgroundColor: COLORS.chip }, tabLabel: { fontSize: 12, fontWeight: '700', color: COLORS.muted }, tabLabelActive: { color: COLORS.brandDark },
  content: { paddingHorizontal: 16, paddingTop: 7, paddingBottom: 15 },
  hero: { minHeight: 137, paddingVertical: 17, paddingLeft: 18, paddingRight: 7, borderRadius: 26, backgroundColor: '#34c759', flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  heroTextWrap: { flex: 1, zIndex: 1 }, heroEyebrow: { color: '#1e5128', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  heroTitle: { color: '#0b2411', fontSize: 21, fontWeight: '900', lineHeight: 25, marginTop: 7 }, heroSubtitle: { color: '#1e5128', fontSize: 10, lineHeight: 14, marginTop: 5 },
  heroImage: { width: 104, height: 112, marginLeft: -5, borderRadius: 16 },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 11 },
  quickAction: { width: '21.5%', minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 20, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, paddingHorizontal: 5, paddingVertical: 8 },
  quickActionDisabled: { backgroundColor: '#f7f8f6', borderColor: '#e4e9e2' }, quickText: { color: COLORS.ink, textAlign: 'center', fontSize: 10, fontWeight: '700' }, pendingTag: { color: '#9b650e', backgroundColor: '#fff2d6', paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden', borderRadius: 7, fontSize: 8, fontWeight: '700' },
  quickArtwork: { width: 45, height: 45 },
  readyTag: { color: COLORS.brandDark, backgroundColor: COLORS.chip },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 23, marginBottom: 10 },
  headingIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  sectionArtwork: { width: 37, height: 37 },
  card: { backgroundColor: COLORS.white, borderRadius: 21, borderWidth: 1, borderColor: COLORS.line, padding: 15 },
  listCard: { marginBottom: 10 }, cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  smallIcon: { width: 35, height: 35, borderRadius: 12, backgroundColor: COLORS.chip, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '800' }, cardMeta: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 3 },
  flex: { flex: 1 },
  actionButton: { minHeight: 44, borderRadius: 15, backgroundColor: COLORS.brand, paddingHorizontal: 14, marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonArtwork: { width: 28, height: 28 },
  actionDisabled: { opacity: 0.52 }, actionText: { color: COLORS.ink, fontSize: 12, fontWeight: '800' }, pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
  emptyCard: { minHeight: 66, borderRadius: 18, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, padding: 13 },
  emptyText: { flexShrink: 1, color: COLORS.muted, textAlign: 'center', fontSize: 11, lineHeight: 16 },
  syncPanel: { marginTop: 12, padding: 13, borderRadius: 19, backgroundColor: COLORS.chip, flexDirection: 'row', alignItems: 'center', gap: 12 },
  syncTitle: { color: COLORS.ink, fontSize: 12, fontWeight: '800' }, syncCaption: { color: COLORS.muted, fontSize: 10, marginTop: 3 },
  syncIcon: { width: 40, height: 40, backgroundColor: COLORS.white, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  notice: { marginTop: 10, borderRadius: 14, backgroundColor: '#e3f3df', flexDirection: 'row', alignItems: 'flex-start', gap: 7, padding: 11 }, noticeText: { flex: 1, color: COLORS.brandDark, fontSize: 11, lineHeight: 16 },
  boxGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 8 },
  metric: { minWidth: 72, flexGrow: 1, backgroundColor: COLORS.chip, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 13 }, metricCompact: { minWidth: 60, paddingHorizontal: 8, paddingVertical: 6 },
  metricLabel: { color: COLORS.muted, fontSize: 9, textTransform: 'capitalize' }, metricValue: { color: COLORS.ink, fontSize: 17, fontWeight: '800', marginTop: 2 },
  modalBackdrop: { flex: 1, backgroundColor: '#07150db3', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 440, maxHeight: '90%', borderRadius: 24, backgroundColor: COLORS.mint, padding: 18, elevation: 8 },
  modalDismissArea: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  modalContent: { flexShrink: 1 },
  modalClose: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
  modalArtwork: { width: 92, height: 82, alignSelf: 'center', marginVertical: 4 },
  returnCustomerList: { maxHeight: 210, marginTop: 6, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, paddingHorizontal: 10 },
  returnCustomerOption: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: COLORS.line, paddingVertical: 7 },
  returnCustomerSelected: { marginTop: 7, paddingHorizontal: 10, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white },
  returnChange: { color: COLORS.brandDark, fontSize: 11, fontWeight: '800' },
  returnReasonInput: { height: 76, paddingTop: 12, textAlignVertical: 'top' },
  deliveryPhotoPlaceholder: { height: 132, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center', gap: 7 },
  deliveryPhotoPreview: { width: '100%', height: 190, borderRadius: 16, marginBottom: 4, backgroundColor: COLORS.white },
  quantityRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: COLORS.line },
  quantityInput: { minWidth: 72, height: 40, borderRadius: 12, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, color: COLORS.ink, textAlign: 'center', fontSize: 16 },
  headerLogo: { width: 46, height: 46, marginLeft: -4 },
  welcomeLabel: { color: COLORS.brandDark, fontSize: 11, fontWeight: '800' },
  loginSafe: { flex: 1, backgroundColor: '#f4f7ee' },
  loginScene: { flex: 1, paddingHorizontal: 18, overflow: 'hidden' },
  loginScrollContent: { flexGrow: 1, paddingBottom: 18, alignItems: 'center' },
  loginHero: { alignItems: 'center', justifyContent: 'center', marginHorizontal: -18, marginBottom: 14 },
  loginSceneFrame: { flex: 1, width: '100%', overflow: 'hidden', backgroundColor: '#f4f7ee' },
  loginWebView: { flex: 1, backgroundColor: 'transparent' },
  loginSceneError: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  loginSceneErrorText: { color: '#5b6d5e', fontSize: 13, textAlign: 'center' },
  loginScrollHint: { position: 'absolute', bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 22, backgroundColor: 'rgba(250,252,247,0.9)', borderWidth: 1, borderColor: 'rgba(34,72,40,0.12)' },
  loginScrollHintText: { color: '#3d5242', fontSize: 12, fontWeight: '700' },
  sheetBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15,32,20,0.42)' },
  sheetHost: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fafcf7', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 28, borderWidth: 1, borderBottomWidth: 0, borderColor: 'rgba(34,72,40,0.12)', elevation: 24, shadowColor: '#0b2614', shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.18, shadowRadius: 24 },
  sheetHandle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#cfdccf', marginBottom: 16 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  sheetLogo: { width: 46, height: 46 },
  sheetTitle: { color: '#162419', fontSize: 21, fontWeight: '800', letterSpacing: -0.4 },
  sheetSubtitle: { color: '#5b6d5e', fontSize: 13, lineHeight: 18, marginTop: 2 },
  loginTitle: { color: COLORS.ink, fontSize: 21, fontWeight: '900', textAlign: 'center' },
  loginSubtitle: { color: COLORS.muted, fontSize: 12, textAlign: 'center', marginTop: 3, marginBottom: 12 },
  routeOrb: { position: 'absolute', borderRadius: 999, borderWidth: 1, borderColor: '#63c67a55', backgroundColor: '#34c75910' },
  routeOrbOne: { width: 220, height: 220, top: 20, right: -110 },
  routeOrbTwo: { width: 150, height: 150, top: 95, left: -80 },
  loginBadge: { minHeight: 66, borderRadius: 18, backgroundColor: '#eef7ea', marginBottom: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  loginBadgeTitle: { color: COLORS.ink, fontSize: 15, fontWeight: '900' },
  loginBadgeSubtitle: { color: COLORS.muted, fontSize: 10, marginTop: 3 },
  roleTabs: { height: 44, borderRadius: 13, backgroundColor: '#edf4ea', borderWidth: 1, borderColor: '#dde8da', padding: 4, flexDirection: 'row', marginBottom: 12 },
  roleTab: { flex: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  roleTabActive: { backgroundColor: '#2f7a49', elevation: 3, shadowColor: '#1c542e', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.18, shadowRadius: 4 },
  roleText: { color: '#788a76', fontSize: 10, fontWeight: '800' },
  roleTextActive: { color: '#fff' },
  loginInputWrap: { height: 52, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  loginInputFocused: { borderColor: '#4f9a66', borderWidth: 2, backgroundColor: '#fbfdf9', shadowColor: '#4f9a66', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 5, elevation: 2 },
  loginInput: { flex: 1, height: 50, color: COLORS.ink, fontSize: 16 },
  loginButton: { height: 54, marginTop: 20, borderRadius: 27, backgroundColor: '#2f8d41', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, elevation: 5, shadowColor: '#17451f', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.24, shadowRadius: 7 },
  loginButtonLogo: { width: 26, height: 26, backgroundColor: '#fff', borderRadius: 13 },
  loginButtonText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  speedBackdrop: { flex: 1, backgroundColor: 'rgba(4,17,11,0.7)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  speedCard: { width: '100%', maxWidth: 390, minHeight: 430, borderRadius: 28, backgroundColor: '#f7faf6', padding: 14, elevation: 18, overflow: 'hidden', borderWidth: 1, borderColor: '#c9dccd', shadowColor: '#06160c', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.3, shadowRadius: 22 },
  speedHeader: { minHeight: 66, borderRadius: 20, backgroundColor: '#edf5ee', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, marginBottom: 8, borderWidth: 1, borderColor: '#d7e6d9' },
  speedTitle: { flex: 1, color: '#183b25', fontSize: 20, lineHeight: 25, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4 },
  speedTimer: { position: 'absolute', right: 9, top: 8, height: 23, minWidth: 38, borderRadius: 12, backgroundColor: '#d9eedc', alignItems: 'center', justifyContent: 'center' },
  speedTime: { color: '#21663a', fontSize: 10, fontWeight: '900' },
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
  speedContinueButton: { height: 44, marginTop: 10, borderRadius: 14, backgroundColor: '#218346', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 4, shadowColor: '#14552b', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 5 },
  speedContinueText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  frontTruck: { width: 106, height: 170, alignItems: 'center' },
  frontTruckShadow: { position: 'absolute', width: 82, height: 16, bottom: 2, borderRadius: 41, backgroundColor: 'rgba(0,0,0,0.38)', transform: [{ scaleX: 0.95 }] },
  frontTruckCab: { position: 'absolute', width: 82, height: 128, top: 8, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, backgroundColor: '#eef1ef', borderWidth: 2, borderColor: '#98a6a1', shadowColor: '#101c17', shadowOffset: { width: 7, height: 8 }, shadowOpacity: 0.38, shadowRadius: 8, elevation: 12, zIndex: 4 },
  frontTruckRoof: { position: 'absolute', left: 14, right: 14, top: -9, height: 18, borderRadius: 10, backgroundColor: '#dce3df', borderWidth: 1.5, borderColor: '#9ba9a4' },
  frontTruckWindshield: { position: 'absolute', left: 10, right: 10, top: 14, height: 43, borderRadius: 9, backgroundColor: '#84b0bb', borderWidth: 3, borderColor: '#263e45', overflow: 'hidden' },
  frontTruckWindshieldShine: { position: 'absolute', width: 12, height: 74, left: 9, top: -16, backgroundColor: 'rgba(255,255,255,0.62)', transform: [{ rotate: '18deg' }] },
  frontTruckHood: { position: 'absolute', left: 7, right: 7, top: 58, height: 30, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: '#e4e8e5', borderWidth: 1, borderColor: '#b4bfba' },
  frontTruckGrille: { position: 'absolute', left: 12, right: 12, bottom: 26, height: 24, borderRadius: 5, backgroundColor: '#46534f', borderWidth: 2, borderColor: '#1f2926', flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center' },
  frontTruckGrilleLine: { width: 3, height: 14, borderRadius: 2, backgroundColor: '#aab4af' },
  frontTruckPlate: { position: 'absolute', left: 20, right: 20, bottom: 8, height: 13, borderRadius: 3, backgroundColor: '#f8faf8', borderWidth: 1, borderColor: '#87928d', alignItems: 'center', justifyContent: 'center' },
  frontTruckPlateText: { color: '#263630', fontSize: 5.5, fontWeight: '900', letterSpacing: 0.5 },
  frontTruckHeadlightLeft: { position: 'absolute', left: 3, bottom: 20, width: 12, height: 8, borderRadius: 4, backgroundColor: '#fff5b7', borderWidth: 1, borderColor: '#d1bf71', zIndex: 6 },
  frontTruckHeadlightRight: { position: 'absolute', right: 3, bottom: 20, width: 12, height: 8, borderRadius: 4, backgroundColor: '#fff5b7', borderWidth: 1, borderColor: '#d1bf71', zIndex: 6 },
  frontTruckBumper: { position: 'absolute', left: 5, right: 5, bottom: -7, height: 12, borderRadius: 6, backgroundColor: '#68756f', borderWidth: 1.5, borderColor: '#3d4945', zIndex: 7 },
  frontTruckMirrorLeft: { position: 'absolute', left: 1, top: 48, width: 12, height: 19, borderRadius: 5, backgroundColor: '#263531', borderWidth: 1, borderColor: '#9aa69f', zIndex: 8 },
  frontTruckMirrorRight: { position: 'absolute', right: 1, top: 48, width: 12, height: 19, borderRadius: 5, backgroundColor: '#263531', borderWidth: 1, borderColor: '#9aa69f', zIndex: 8 },
  frontTruckWheel: { position: 'absolute', bottom: 20, width: 22, height: 22, borderRadius: 11, backgroundColor: '#151c19', borderWidth: 4, borderColor: '#69736f', zIndex: 9 },
  frontTruckWheelLeft: { left: 4 },
  frontTruckWheelRight: { right: 4 },
  frontTruckHub: { position: 'absolute', left: 5, top: 5, width: 4, height: 4, borderRadius: 2, backgroundColor: '#c0cbc6' },
  speedTree: { position: 'absolute', width: 46, height: 58, zIndex: 4 },
  speedTreeCrown: { position: 'absolute', top: 0, width: 46, height: 46, borderRadius: 23, backgroundColor: '#17683a', shadowColor: '#0a4022', shadowOffset: { width: 4, height: 5 }, shadowOpacity: 0.25, shadowRadius: 4 },
  speedTreeTrunk: { position: 'absolute', width: 8, height: 20, left: 19, bottom: 0, backgroundColor: '#7a4e2d', borderRadius: 4 },
  scanner: { height: 210, borderRadius: 18, overflow: 'hidden', backgroundColor: '#09251a', marginBottom: 12 },
  scannerFrame: { position: 'absolute', width: 180, height: 118, left: '50%', marginLeft: -90, top: 38, borderWidth: 2, borderColor: '#55e18a', borderRadius: 14 },
  scannerActions: { position: 'absolute', left: 10, right: 10, bottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scannerButton: { height: 38, borderRadius: 19, backgroundColor: 'rgba(4,30,17,0.82)', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  scannerButtonText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  scannerCapture: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#aee7be' },
  scannerRequest: { height: 150, borderRadius: 18, backgroundColor: COLORS.chip, alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 12 },
  scannerRequestText: { color: COLORS.brandDark, fontSize: 12, fontWeight: '800' },
  photoCaptured: { position: 'absolute', top: 8, right: 8, borderRadius: 12, backgroundColor: COLORS.brandDark, height: 28, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  photoCapturedText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  canhotoPreview: { width: '100%', height: 150, borderRadius: 16, marginBottom: 12 },
  photoSlot: { height: 92, borderRadius: 16, overflow: 'hidden', marginTop: 8, backgroundColor: '#edf3eb', borderWidth: 1, borderColor: COLORS.line },
  photoPlaceholder: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  photoLabel: { color: COLORS.ink, fontSize: 12, fontWeight: '800' },
  photoPreview: { width: '100%', height: '100%' },
  photoStatus: { position: 'absolute', right: 8, top: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: COLORS.brandDark, alignItems: 'center', justifyContent: 'center' },
  photoStatusDone: { backgroundColor: '#21a44a' },
})
