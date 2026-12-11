import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ActivityIndicator, Alert, Animated, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type ImageStyle, type StyleProp,
  type ImageSourcePropType,
  type ScrollViewInstance,
} from 'react-native'
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { Ionicons } from '@expo/vector-icons'
import * as Location from 'expo-location'
import * as Crypto from 'expo-crypto'
import { jwtDecode } from 'jwt-decode'
import { ICONS } from './assets3d'
import { api, DEMO_MODE, type Statement } from './services/api'
import { DEMO_PULL, DEMO_STATEMENT, DEMO_TOKEN } from './services/demo'
import { clearToken, getDeviceId, getSavedToken, saveToken } from './services/device'
import { flushEventQueue, flushGpsQueue } from './services/sync'
import { initializeDatabase, savePull, createLocalReturn, getAccounts, getActivePackage, getCachedStatement,
  getEventState, getPickups, getRouteEnd, getSignatures, addGpsPoint, saveStatement,
  enqueueEvent, hasPendingAction, applyLocalEvent, pendingEventCount } from './db/database'

type Account = Awaited<ReturnType<typeof getAccounts>>[number]
type Pickup = Awaited<ReturnType<typeof getPickups>>[number]
type Signature = Awaited<ReturnType<typeof getSignatures>>[number]
type Tab = 'turno' | 'extrato'
type BoxType = 'bandeja' | 'caixotao' | 'maloqueira' | 'pregados'

const BOX_TYPES: { id: BoxType; label: string }[] = [
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'caixotao', label: 'Caixotão' },
  { id: 'maloqueira', label: 'Maloqueira' },
  { id: 'pregados', label: 'Pregados' },
]

export default function App() {
  return (
    <SQLiteProvider databaseName="motorista.db" onInit={initializeDatabase}>
      <MotoristaApp />
    </SQLiteProvider>
  )
}

function MotoristaApp() {
  const db = useSQLiteContext()
  const [token, setToken] = useState<string | null>(null)
  const [deviceId, setDeviceId] = useState('')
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
      ? { token: DEMO_TOKEN, nome: 'Motorista de demonstração' }
      : await api.login(cpf, password, deviceId)
    if (!DEMO_MODE) await saveToken(result.token)
    setToken(result.token)
    return result.nome
  }
  const onLogout = async () => {
    await clearToken()
    setToken(null)
  }

  if (booting) return <LoadingScreen label="Preparando o armazenamento protegido…" />
  if (!token) return <LoginScreen onLogin={onLogin} />
  return <HomeScreen token={token} onLogout={onLogout} />
}

function LoginScreen({ onLogin }: { onLogin: (cpf: string, password: string) => Promise<string> }) {
  const [cpf, setCpf] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    setError('')
    if (!cpf.trim() || !password) return setError('Informe CPF e senha.')
    setBusy(true)
    try { await onLogin(cpf, password) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível entrar.') }
    finally { setBusy(false) }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.loginWrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <BrandLogo size={62} />
        <Text style={styles.brandTitle}>Comprover</Text>
        <Text style={styles.brandSubtitle}>{DEMO_MODE ? 'Motorista · modo demonstração' : 'Motorista · acesso operacional'}</Text>
        <Card style={styles.loginCard}>
          <Text style={styles.sectionTitle}>Entrar</Text>
          <Text style={styles.fieldLabel}>CPF</Text>
          <TextInput
            value={cpf}
            onChangeText={setCpf}
            placeholder="000.000.000-00"
            keyboardType="numeric"
            autoComplete="username"
            style={styles.input}
          />
          <Text style={[styles.fieldLabel, styles.fieldGap]}>Senha</Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Sua senha"
            secureTextEntry
            autoComplete="current-password"
            style={styles.input}
            onSubmitEditing={() => void submit()}
          />
          {!!error && <Text style={styles.errorText}>{error}</Text>}
          <ActionButton label="Entrar" icon="log-in-outline" busy={busy} onPress={() => void submit()} />
          <Text style={styles.smallNote}>
            {DEMO_MODE
              ? 'Modo de teste sem API: informe qualquer CPF e senha para entrar.'
              : 'Depois do login, baixe os dados do turno. O pacote offline vale por até 48 horas.'}
          </Text>
        </Card>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function HomeScreen({ token, onLogout }: { token: string; onLogout: () => Promise<void> }) {
  const db = useSQLiteContext()
  const [tab, setTab] = useState<Tab>('turno')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [pickups, setPickups] = useState<Pickup[]>([])
  const [signatures, setSignatures] = useState<Signature[]>([])
  const [routeEndId, setRouteEndId] = useState<string | null>(null)
  const [statement, setStatement] = useState<Statement | null>(null)
  const [packageExpiry, setPackageExpiry] = useState<string | null>(null)
  const [pending, setPending] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [settingsVisible, setSettingsVisible] = useState(false)
  const [checkInVisible, setCheckInVisible] = useState(false)
  const [returnVisible, setReturnVisible] = useState(false)
  const [checkInDone, setCheckInDone] = useState(false)
  const [checkOutDone, setCheckOutDone] = useState(false)
  const [returnBoxes, setReturnBoxes] = useState<Record<BoxType, string>>({
    bandeja: '', caixotao: '', maloqueira: '', pregados: '',
  })
  const turnScroll = useRef<ScrollViewInstance | null>(null)
  const canhotoSectionY = useRef(0)

  const reload = useCallback(async () => {
    const [packageRow, accountRows, pickupRows, signatureRows, routeEnd, cached, pendingCount, stamp] = await Promise.all([
      getActivePackage(db), getAccounts(db), getPickups(db), getSignatures(db), getRouteEnd(db), getCachedStatement(db),
      pendingEventCount(db), db.getFirstAsync<{ atualizado_em: string }>('SELECT atualizado_em FROM sync_estado WHERE id = 1'),
    ])
    setAccounts(accountRows)
    setPickups(pickupRows)
    setSignatures(signatureRows)
    setRouteEndId(routeEnd?.bubble_id ?? null)
    setPackageExpiry(packageRow?.expires_at ?? null)
    setPending(pendingCount)
    setStatement(cached)
    setUpdatedAt(stamp?.atualizado_em ?? null)
  }, [db])

  const pullNow = useCallback(async () => {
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

  const submitEvent = async (type: string, payload: Record<string, unknown>, confirmation: string) => {
    const targetId = Object.values(payload).find((value): value is string => typeof value === 'string')
    if (targetId && await hasPendingAction(db, type, targetId)) {
      setNotice('Esta ação já está na fila de sincronização.')
      return
    }
    setBusy(true)
    setNotice('Salvando no aparelho…')
    const id = Crypto.randomUUID()
    try {
      await enqueueEvent(db, { id, type, occurredAt: new Date().toISOString(), payload })
      if (DEMO_MODE) {
        await applyLocalEvent(db, type, payload)
        if (type === 'check_in') setCheckInDone(true)
        if (type === 'check_out') setCheckOutDone(true)
        setNotice(`${confirmation} salvo localmente · modo demonstração (não enviado).`)
        await reload()
        return
      }
      await flushEventQueue(db, token)
      const state = await getEventState(db, id)
      if (state?.status === 'aceito' || state?.status === 'repetido') {
        await applyLocalEvent(db, type, payload)
        setNotice(`${confirmation} · confirmado pelo servidor`)
      } else if (state?.status === 'recusado') {
        setNotice(`O servidor recusou: ${state.motivo ?? 'motivo não informado'}`)
      } else {
        setNotice(`${confirmation} · salvo no aparelho, aguardando sincronização`)
      }
      await reload()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível registrar a ação.')
      await reload()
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

  const showStatement = async () => {
    setTab('extrato')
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

  const saveDemoReturn = async () => {
    const quantities = Object.fromEntries(
      BOX_TYPES.map(({ id }) => [id, Number.parseInt(returnBoxes[id], 10) || 0]),
    ) as Record<BoxType, number>
    const boxes = Object.fromEntries(Object.entries(quantities).filter(([, quantity]) => quantity > 0))
    if (!Object.keys(boxes).length) {
      Alert.alert('Retorno de caixas', 'Informe pelo menos uma quantidade maior que zero.')
      return
    }

    setBusy(true)
    try {
      const id = await createLocalReturn(db, boxes)
      setReturnVisible(false)
      setReturnBoxes({ bandeja: '', caixotao: '', maloqueira: '', pregados: '' })
      await reload()
      setNotice(`Retorno ${id} salvo somente no aparelho · modo demonstração.`)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Não foi possível salvar o retorno local.')
    } finally {
      setBusy(false)
    }
  }

  const packageIsExpired = useMemo(() => !packageExpiry || new Date(packageExpiry) <= new Date(), [packageExpiry])

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <BrandLogo size={42} />
          <View><Text style={styles.headerTitle}>Comprover</Text><Text style={styles.headerCaption}>{DEMO_MODE ? 'Demonstração · sem API' : 'Motorista'}</Text></View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Abrir configurações" onPress={() => setSettingsVisible(true)} style={styles.iconButton}>
          <Ionicons name="settings-outline" size={22} color={COLORS.ink} />
        </Pressable>
      </View>

      <View style={styles.statusBar}>
        <View style={[styles.statusDot, packageIsExpired ? styles.dotWarning : styles.dotOk]} />
        <Text style={styles.statusText}>{packageIsExpired ? 'Turno sem pacote válido' : `Pacote válido até ${formatDate(packageExpiry!)}`}</Text>
        <Pressable onPress={() => void pullNow()} disabled={busy} accessibilityRole="button" style={styles.refreshButton}>
          <Ionicons name="refresh" size={17} color={COLORS.brandDark} />
        </Pressable>
      </View>

      <View style={styles.tabBar}>
        <TabButton label="Meu turno" icon="map-outline" active={tab === 'turno'} onPress={() => setTab('turno')} />
        <TabButton label="Extrato" icon="bar-chart-outline" active={tab === 'extrato'} onPress={() => void showStatement()} />
      </View>

      {tab === 'turno' ? (
        <ScrollView ref={turnScroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={() => DEMO_MODE
              ? setReturnVisible(true)
              : setNotice('A criação de um novo movimento E depende da conclusão da regra B1 no backend.')}
            style={({ pressed }) => [styles.hero, pressed && styles.pressed]}
          >
            <View style={styles.heroTextWrap}>
              <Text style={styles.heroEyebrow}>ROTINA DO MOTORISTA</Text>
              <Text style={styles.heroTitle}>Registrar retorno de caixas</Text>
              <Text style={styles.heroSubtitle}>{DEMO_MODE ? 'Toque para lançar um retorno neste aparelho.' : 'A criação de novos movimentos está pendente no backend.'}</Text>
            </View>
            <Floating3DImage source={ICONS.hero} style={styles.heroImage} />
          </Pressable>

          <View style={styles.quickRow}>
            <QuickAction
              label="Check-in / saída"
              icon="location-outline"
              artwork={ICONS.pin}
              badge={DEMO_MODE ? checkInDone && checkOutDone ? 'Concluído' : checkInDone || checkOutDone ? 'Ação parcial' : 'Abrir ações' : 'API pendente'}
              disabled={false}
              onPress={() => DEMO_MODE
                ? setCheckInVisible(true)
                : setNotice('Check-in e check-out ainda aguardam o evento B5 da API.')}
            />
            <QuickAction
              label="Canhotos"
              icon="document-text-outline"
              artwork={ICONS.checklist}
              badge={DEMO_MODE ? 'Ver pendentes' : 'API pendente'}
              disabled={false}
              onPress={() => {
                if (DEMO_MODE) turnScroll.current?.scrollTo({ y: canhotoSectionY.current, animated: true })
                else setNotice('O fluxo de captura de canhotos ainda depende do mapeamento B7.')
              }}
            />
            <QuickAction
              label="Fim de rota"
              icon="flag-outline"
              artwork={ICONS.truck}
              badge={routeEndId ? undefined : 'Concluído'}
              disabled={!routeEndId}
              onPress={() => routeEndId && void submitEvent('rota_encerrada', { fim_de_rota_id: routeEndId, encerrada_em: new Date().toISOString() }, 'Fim de rota')}
            />
          </View>

          <SectionHeading title="Entregas do turno" icon="cube-outline" artwork={ICONS.boxes} />
          {accounts.filter((item) => !item.confirmacao_do_motorista).length === 0 ? <EmptyCard text="Nenhuma entrega pendente foi encontrada no pacote do turno." /> :
            accounts.filter((item) => !item.confirmacao_do_motorista).map((account) => (
              <Card key={account.bubble_id} style={styles.listCard}>
                <View style={styles.cardTitleRow}>
                  <View style={styles.smallIcon}><Ionicons name="storefront-outline" size={18} color={COLORS.brandDark} /></View>
                  <View style={styles.flex}><Text style={styles.cardTitle}>{account.cliente ?? 'Cliente sem nome'}</Text><Text style={styles.cardMeta}>Rota · {account.rota ?? 'não informada'}</Text></View>
                </View>
                <Text style={styles.cardMeta}>Movimento {account.bubble_id}</Text>
                <ActionButton label="Confirmar entrega" icon="checkmark-circle-outline" artwork={ICONS.boxes} disabled={busy || packageIsExpired} onPress={() => {
                  let boxes: Record<string, number> = {}
                  try { boxes = account.caixas ? JSON.parse(account.caixas) as Record<string, number> : {} } catch { /* empty box set */ }
                  void submitEvent('entrega_confirmada', { conta_corrente_id: account.bubble_id, caixas: boxes }, 'Entrega')
                }} />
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

          <SectionHeading title="Retornos já lançados" icon="return-down-back-outline" artwork={ICONS.boxes} />
          {accounts.filter((item) => item.confirmacao_do_motorista && !item.confirmacao_de_retorno).length === 0
            ? <EmptyCard text="Não há movimentos existentes aguardando confirmação de retorno." />
            : accounts.filter((item) => item.confirmacao_do_motorista && !item.confirmacao_de_retorno).map((account) => (
              <Card key={`retorno-${account.bubble_id}`} style={styles.listCard}>
                <Text style={styles.cardTitle}>{account.cliente ?? 'Cliente sem nome'}</Text>
                <Text style={styles.cardMeta}>Confirma o retorno em um movimento existente. A criação de novo movimento E permanece pendente (B1).</Text>
                <ActionButton label="Confirmar retorno existente" icon="checkmark-circle-outline" disabled={busy || packageIsExpired} onPress={() => {
                  let boxes: Record<string, number> = {}
                  try { boxes = account.caixas ? JSON.parse(account.caixas) as Record<string, number> : {} } catch { /* empty box set */ }
                  void submitEvent('retorno_caixa', { conta_corrente_id: account.bubble_id, caixas: boxes }, 'Retorno')
                }} />
              </Card>
            ))}

          <View onLayout={(event) => { canhotoSectionY.current = event.nativeEvent.layout.y }}>
            <SectionHeading title="Canhotos pendentes" icon="receipt-outline" artwork={ICONS.checklist} />
          </View>
          {signatures.length === 0 ? <EmptyCard text="Nenhum canhoto pendente no pacote." /> : signatures.map((item) => (
            <Card key={item.bubble_id} style={styles.listCard}>
              <Text style={styles.cardTitle}>{item.cliente ?? 'Cliente'} · Nota {item.numero_do_documento ?? item.nota ?? '—'}</Text>
              <Text style={styles.cardMeta}>A confirmação simples está disponível. Foto e fluxo de leitor continuam pendentes (B7).</Text>
              <ActionButton label="Marcar entregue" icon="checkmark-done-outline" artwork={ICONS.canhoto} disabled={busy || packageIsExpired} onPress={() => void submitEvent('canhoto_entregue', { controle_assinatura_id: item.bubble_id }, 'Canhoto')} />
            </Card>
          ))}

          <SectionHeading title="Localização" icon="navigate-outline" artwork={ICONS.pin} />
          <Card style={styles.listCard}>
            <Text style={styles.cardMeta}>Um ponto será guardado no SQLite e enviado como lote. O registro de placa ainda não está incluído na API (B6).</Text>
            <ActionButton label="Registrar ponto GPS" icon="locate-outline" artwork={ICONS.pin} disabled={busy || packageIsExpired} busy={busy} onPress={() => void captureLocation()} />
          </Card>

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

      <Modal visible={checkInVisible} transparent animationType="fade" onRequestClose={() => setCheckInVisible(false)}>
        <ModalFrame title="Check-in / saída" onClose={() => setCheckInVisible(false)}>
          <Floating3DImage source={ICONS.truck} style={styles.modalArtwork} />
          <Text style={styles.cardMeta}>As ações de demonstração são salvas apenas neste aparelho.</Text>
          <ActionButton
            label={checkInDone ? 'Check-in registrado' : 'Registrar check-in'}
            icon="log-in-outline"
            artwork={ICONS.pin}
            disabled={busy || checkInDone}
            onPress={() => {
              setCheckInVisible(false)
              void submitEvent('check_in', { fim_de_rota_id: routeEndId, ocorrido_em: new Date().toISOString() }, 'Check-in')
            }}
          />
          <ActionButton
            label={checkOutDone ? 'Saída registrada' : 'Registrar saída'}
            icon="log-out-outline"
            artwork={ICONS.truck}
            disabled={busy || checkOutDone}
            onPress={() => {
              setCheckInVisible(false)
              void submitEvent('check_out', { fim_de_rota_id: routeEndId, ocorrido_em: new Date().toISOString() }, 'Saída')
            }}
          />
        </ModalFrame>
      </Modal>

      <Modal visible={returnVisible} transparent animationType="fade" onRequestClose={() => setReturnVisible(false)}>
        <ModalFrame title="Registrar retorno de caixas" onClose={() => setReturnVisible(false)}>
          <Floating3DImage source={ICONS.boxes} style={styles.modalArtwork} />
          <Text style={styles.cardMeta}>Informe as quantidades. O lançamento ficará somente no banco local de demonstração.</Text>
          {BOX_TYPES.map(({ id, label }) => (
            <View key={id} style={styles.quantityRow}>
              <Text style={styles.cardTitle}>{label}</Text>
              <TextInput
                accessibilityLabel={`Quantidade de ${label}`}
                value={returnBoxes[id]}
                onChangeText={(value) => setReturnBoxes((current) => ({ ...current, [id]: value.replace(/[^0-9]/g, '') }))}
                keyboardType="number-pad"
                placeholder="0"
                style={styles.quantityInput}
              />
            </View>
          ))}
          <ActionButton label="Salvar retorno local" icon="checkmark-circle-outline" artwork={ICONS.boxes} busy={busy} disabled={busy} onPress={() => void saveDemoReturn()} />
        </ModalFrame>
      </Modal>
    </SafeAreaView>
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
      accessibilityLabel="Logo Comprover"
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
  loginCard: { padding: 20 },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: COLORS.ink, flex: 1 },
  fieldLabel: { fontSize: 12, color: '#51654f', marginBottom: 7, fontWeight: '600' },
  fieldGap: { marginTop: 14 },
  input: { height: 48, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, backgroundColor: '#f7fbf5', paddingHorizontal: 14, color: COLORS.ink, fontSize: 15 },
  errorText: { color: '#b42318', marginTop: 10, fontSize: 13 },
  smallNote: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 15, textAlign: 'center' },
  header: { height: 62, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink, lineHeight: 21 },
  headerCaption: { fontSize: 11, color: COLORS.muted },
  iconButton: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4b91e5', borderWidth: 1, borderColor: '#77a9eb', elevation: 5, shadowColor: '#184d88', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.22, shadowRadius: 6 },
  statusBar: { marginHorizontal: 16, marginTop: 2, minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, borderRadius: 14, backgroundColor: COLORS.white },
  statusDot: { width: 8, height: 8, borderRadius: 4 }, dotOk: { backgroundColor: '#2fae52' }, dotWarning: { backgroundColor: '#d88b1d' },
  statusText: { flex: 1, color: COLORS.ink, fontSize: 11, fontWeight: '600' },
  refreshButton: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.chip },
  tabBar: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 5 },
  tabButton: { flex: 1, height: 42, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', borderRadius: 15 },
  tabButtonActive: { backgroundColor: COLORS.chip }, tabLabel: { fontSize: 12, fontWeight: '700', color: COLORS.muted }, tabLabelActive: { color: COLORS.brandDark },
  content: { paddingHorizontal: 16, paddingTop: 7, paddingBottom: 15 },
  hero: { minHeight: 137, paddingVertical: 17, paddingLeft: 18, paddingRight: 7, borderRadius: 26, backgroundColor: '#34c759', flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  heroTextWrap: { flex: 1, zIndex: 1 }, heroEyebrow: { color: '#1e5128', fontSize: 9, fontWeight: '800', letterSpacing: 1.1 },
  heroTitle: { color: '#0b2411', fontSize: 21, fontWeight: '900', lineHeight: 25, marginTop: 7 }, heroSubtitle: { color: '#1e5128', fontSize: 10, lineHeight: 14, marginTop: 5 },
  heroImage: { width: 104, height: 112, marginLeft: -5, borderRadius: 16 },
  quickRow: { flexDirection: 'row', gap: 9, marginTop: 11 },
  quickAction: { flex: 1, minHeight: 100, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 20, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, paddingHorizontal: 5, paddingVertical: 8 },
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
  quantityRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: COLORS.line },
  quantityInput: { minWidth: 72, height: 40, borderRadius: 12, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, color: COLORS.ink, textAlign: 'center', fontSize: 16 },
})
