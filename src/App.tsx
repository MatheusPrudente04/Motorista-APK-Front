import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View,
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
import { initializeDatabase, savePull, getAccounts, getActivePackage, getCachedStatement,
  getEventState, getPickups, getRouteEnd, getSignatures, addGpsPoint, saveStatement,
  enqueueEvent, hasPendingAction, applyLocalEvent, pendingEventCount } from './db/database'

type Account = Awaited<ReturnType<typeof getAccounts>>[number]
type Pickup = Awaited<ReturnType<typeof getPickups>>[number]
type Signature = Awaited<ReturnType<typeof getSignatures>>[number]
type Tab = 'turno' | 'extrato'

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
        <View style={styles.brandMark}><Ionicons name="navigate" size={29} color="#eaf7e8" /></View>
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
      await reload()
      setNotice('Modo demonstração: a sincronização com o servidor está desativada.')
      setBusy(false)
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

  const packageIsExpired = useMemo(() => !packageExpiry || new Date(packageExpiry) <= new Date(), [packageExpiry])

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <View style={styles.logoSmall}><Ionicons name="navigate" size={20} color="#eff8ec" /></View>
          <View><Text style={styles.headerTitle}>Comprover</Text><Text style={styles.headerCaption}>{DEMO_MODE ? 'Demonstração · sem API' : 'Motorista'}</Text></View>
        </View>
        <Pressable accessibilityRole="button" onPress={() => Alert.alert('Sessão', 'Deseja sair do aplicativo?', [
          { text: 'Cancelar', style: 'cancel' }, { text: 'Sair', style: 'destructive', onPress: () => { void onLogout() } },
        ])} style={styles.iconButton}>
          <Ionicons name="log-out-outline" size={22} color={COLORS.ink} />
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
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => setNotice('A criação de um novo movimento E ainda depende da conclusão da regra B1 no backend.')} style={styles.hero}>
            <View style={styles.heroTextWrap}>
              <Text style={styles.heroEyebrow}>ROTINA DO MOTORISTA</Text>
              <Text style={styles.heroTitle}>Registrar retorno de caixas</Text>
              <Text style={styles.heroSubtitle}>A criação de novos movimentos está pendente no backend.</Text>
            </View>
            <Image source={ICONS.hero} resizeMode="contain" style={styles.heroImage} />
          </Pressable>

          <View style={styles.quickRow}>
            <QuickAction label="Check-in / saída" icon="location-outline" disabled onPress={() => setNotice('Check-in e check-out ainda não têm evento correspondente na API (B5).')} />
            <QuickAction label="Canhotos" icon="document-text-outline" disabled onPress={() => setNotice('A captura do canhoto e seus anexos ainda dependem do mapeamento B7.')} />
            <QuickAction label="Fim de rota" icon="flag-outline" disabled={!routeEndId} onPress={() => routeEndId && void submitEvent('rota_encerrada', { fim_de_rota_id: routeEndId, encerrada_em: new Date().toISOString() }, 'Fim de rota')} />
          </View>

          <SectionHeading title="Entregas do turno" icon="cube-outline" />
          {accounts.filter((item) => !item.confirmacao_do_motorista).length === 0 ? <EmptyCard text="Nenhuma entrega pendente foi encontrada no pacote do turno." /> :
            accounts.filter((item) => !item.confirmacao_do_motorista).map((account) => (
              <Card key={account.bubble_id} style={styles.listCard}>
                <View style={styles.cardTitleRow}>
                  <View style={styles.smallIcon}><Ionicons name="storefront-outline" size={18} color={COLORS.brandDark} /></View>
                  <View style={styles.flex}><Text style={styles.cardTitle}>{account.cliente ?? 'Cliente sem nome'}</Text><Text style={styles.cardMeta}>Rota · {account.rota ?? 'não informada'}</Text></View>
                </View>
                <Text style={styles.cardMeta}>Movimento {account.bubble_id}</Text>
                <ActionButton label="Confirmar entrega" icon="checkmark-circle-outline" disabled={busy || packageIsExpired} onPress={() => {
                  let boxes: Record<string, number> = {}
                  try { boxes = account.caixas ? JSON.parse(account.caixas) as Record<string, number> : {} } catch { /* empty box set */ }
                  void submitEvent('entrega_confirmada', { conta_corrente_id: account.bubble_id, caixas: boxes }, 'Entrega')
                }} />
              </Card>
            ))}

          <SectionHeading title="Recolhimentos" icon="archive-outline" />
          {pickups.length === 0 ? <EmptyCard text="Nenhum recolhimento pendente no pacote." /> : pickups.map((pickup) => (
            <Card key={pickup.bubble_id} style={styles.listCard}>
              <Text style={styles.cardTitle}>{pickup.fornecedor ?? 'Fornecedor'}</Text>
              <Text style={styles.cardMeta}>{pickup.objeto ?? 'Caixa'} · {pickup.endereco_texto ?? 'Endereço não informado'}</Text>
              <ActionButton label="Marcar recolhido" icon="checkmark-outline" disabled={busy || packageIsExpired} onPress={() => void submitEvent('recolhimento_feito', { recolhimento_id: pickup.bubble_id, recolhido: true }, 'Recolhimento')} />
            </Card>
          ))}

          <SectionHeading title="Retornos já lançados" icon="return-down-back-outline" />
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

          <SectionHeading title="Canhotos pendentes" icon="receipt-outline" />
          {signatures.length === 0 ? <EmptyCard text="Nenhum canhoto pendente no pacote." /> : signatures.map((item) => (
            <Card key={item.bubble_id} style={styles.listCard}>
              <Text style={styles.cardTitle}>{item.cliente ?? 'Cliente'} · Nota {item.numero_do_documento ?? item.nota ?? '—'}</Text>
              <Text style={styles.cardMeta}>A confirmação simples está disponível. Foto e fluxo de leitor continuam pendentes (B7).</Text>
              <ActionButton label="Marcar entregue" icon="checkmark-done-outline" disabled={busy || packageIsExpired} onPress={() => void submitEvent('canhoto_entregue', { controle_assinatura_id: item.bubble_id }, 'Canhoto')} />
            </Card>
          ))}

          <SectionHeading title="Localização" icon="navigate-outline" />
          <Card style={styles.listCard}>
            <Text style={styles.cardMeta}>Um ponto será guardado no SQLite e enviado como lote. O registro de placa ainda não está incluído na API (B6).</Text>
            <ActionButton label="Registrar ponto GPS" icon="locate-outline" disabled={busy || packageIsExpired} busy={busy} onPress={() => void captureLocation()} />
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

function SectionHeading({ title, icon }: { title: string; icon: keyof typeof Ionicons.glyphMap }) {
  return <View style={styles.sectionHeaderRow}><View style={styles.headingIcon}><Ionicons name={icon} size={20} color={COLORS.brandDark} /></View><Text style={styles.sectionTitle}>{title}</Text></View>
}

function ActionButton({ label, icon, onPress, disabled, busy }: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.actionButton, disabled && styles.actionDisabled, pressed && !disabled && styles.pressed]}>
    {busy ? <ActivityIndicator color={COLORS.ink} /> : <Ionicons name={icon} size={19} color={COLORS.ink} />}
    <Text style={styles.actionText}>{label}</Text>
  </Pressable>
}

function QuickAction({ label, icon, disabled, onPress }: { label: string; icon: keyof typeof Ionicons.glyphMap; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.quickAction, disabled && styles.quickActionDisabled]}>
    <Ionicons name={icon} size={24} color={disabled ? COLORS.muted : COLORS.brandDark} />
    <Text style={[styles.quickText, disabled && { color: COLORS.muted }]}>{label}</Text>
    {disabled && <Text style={styles.pendingTag}>Pendente</Text>}
  </Pressable>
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
  brandMark: { width: 62, height: 62, borderRadius: 31, backgroundColor: COLORS.brandDark, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 13 },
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
  logoSmall: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.brandDark, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: COLORS.ink, lineHeight: 21 },
  headerCaption: { fontSize: 11, color: COLORS.muted },
  iconButton: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.line },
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
  heroImage: { width: 104, height: 112, marginLeft: -5 },
  quickRow: { flexDirection: 'row', gap: 9, marginTop: 11 },
  quickAction: { flex: 1, minHeight: 86, alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 20, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white, paddingHorizontal: 5 },
  quickActionDisabled: { backgroundColor: '#f7f8f6', borderColor: '#e4e9e2' }, quickText: { color: COLORS.ink, textAlign: 'center', fontSize: 10, fontWeight: '700' }, pendingTag: { color: '#9b650e', backgroundColor: '#fff2d6', paddingHorizontal: 6, paddingVertical: 2, overflow: 'hidden', borderRadius: 7, fontSize: 8, fontWeight: '700' },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 23, marginBottom: 10 },
  headingIcon: { width: 32, height: 32, borderRadius: 12, backgroundColor: COLORS.chip, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: COLORS.white, borderRadius: 21, borderWidth: 1, borderColor: COLORS.line, padding: 15 },
  listCard: { marginBottom: 10 }, cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  smallIcon: { width: 35, height: 35, borderRadius: 12, backgroundColor: COLORS.chip, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: COLORS.ink, fontSize: 14, fontWeight: '800' }, cardMeta: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 3 },
  flex: { flex: 1 },
  actionButton: { minHeight: 44, borderRadius: 15, backgroundColor: COLORS.brand, paddingHorizontal: 14, marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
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
})
