import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { ICONS } from '../../assets3d'
import { DEMO_MODE, type Statement } from '../../services/api'
import type { GpsMode } from '../../services/gpsTracker'
import { useShiftActions, useShiftData } from './ShiftProvider'
import { ActionButton, Card, EmptyCard, formatDate, Metric, Notice, SectionHeading, useText } from './ui'
import { makeStyles, useTheme } from '../../theme'

const GPS_TEXT: Record<GpsMode, string> = {
  sempre: 'Rota registrada a cada 5 minutos, mesmo com o app fechado.',
  em_uso: 'Rota registrada a cada 5 minutos enquanto o app está aberto. Para registrar com o app fechado, permita a localização "o tempo todo".',
  negado: 'Localização desativada: a rota não está sendo registrada.',
}

function StatementSection({ statement, busy, onReload }: { statement: Statement | null; busy: boolean; onReload: () => void }) {
  const styles = useStyles()
  const text = useText()
  const { colors } = useTheme()
  const collected = Object.entries(statement?.coletados_16h ?? {})
  return (
    <View style={styles.statement}>
      <SectionHeading title="Extrato" icon="bar-chart-outline" artwork={ICONS.chart} />
      <Card>
        <View style={text.row}>
          <View style={text.smallIcon}><Ionicons name="time-outline" size={18} color={colors.brandDark} /></View>
          <View style={text.flex}>
            <Text style={text.title}>Coletados nas últimas 16 horas</Text>
            <Text style={text.meta}>{DEMO_MODE ? 'Dados locais de demonstração' : 'Valores retornados pelo servidor'}</Text>
          </View>
          <Pressable onPress={onReload} disabled={busy} style={styles.refresh}>
            <Ionicons name="refresh" size={17} color={colors.brandDark} />
          </Pressable>
        </View>
        <View style={text.grid}>{collected.map(([name, value]) => <Metric key={name} label={name} value={value} />)}</View>
        {!collected.length && <EmptyCard text="Atualize o extrato para consultar os coletados." />}
      </Card>
      <Text style={styles.subheading}>Movimentos · 7 dias</Text>
      {!statement?.movimentos.length ? <EmptyCard text="Sem movimentos carregados." /> : statement.movimentos.map((item) => (
        <Card key={item.id}>
          <Text style={text.title}>{item.cliente ?? item.descricao ?? 'Movimento'}</Text>
          <Text style={text.meta}>{item.descricao ?? item.operacao ?? 'Operação'} · {formatDate(item.data)}</Text>
          <View style={text.grid}>{Object.entries(item.caixas).map(([name, value]) => <Metric key={name} label={name} value={value} compact />)}</View>
        </Card>
      ))}
    </View>
  )
}

export function TurnFooter({ gpsMode, disabled }: { gpsMode: GpsMode | null; disabled: boolean }) {
  const styles = useStyles()
  const text = useText()
  const { colors } = useTheme()
  const { statement, busy, notice, pending, updatedAt } = useShiftData()
  const { registerPoint, refreshStatement, syncNow } = useShiftActions()
  return (
    <View>
      <SectionHeading title="Localização" icon="navigate-outline" artwork={ICONS.pin} />
      <Card>
        <Text style={text.meta}>{gpsMode ? GPS_TEXT[gpsMode] : 'Ativando a localização…'}</Text>
        <ActionButton label="Registrar ponto GPS" icon="locate-outline" artwork={ICONS.pin} disabled={disabled} busy={busy} onPress={() => void registerPoint()} />
      </Card>

      <StatementSection statement={statement} busy={busy} onReload={() => void refreshStatement()} />

      <View style={styles.sync}>
        <View style={text.flex}>
          <Text style={styles.syncTitle}>{DEMO_MODE ? `${pending} registro(s) salvo(s) localmente` : `${pending} evento(s) aguardando envio`}</Text>
          <Text style={styles.syncCaption}>{DEMO_MODE ? 'Modo demonstração · sem sincronização' : updatedAt ? `Pacote salvo ${formatDate(updatedAt)}` : 'Baixe o turno para iniciar'}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => void syncNow()} disabled={busy} style={styles.syncIcon}>
          {busy ? <ActivityIndicator color={colors.brandDark} /> : <Ionicons name="sync-outline" size={22} color={colors.brandDark} />}
        </Pressable>
      </View>
      {!!notice && <Notice text={notice} />}
    </View>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  statement: { marginTop: 4 },
  refresh: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: c.chip },
  subheading: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: c.ink, marginTop: 8, marginBottom: 8 },
  sync: { marginTop: 12, padding: 13, borderRadius: 19, backgroundColor: c.chip, flexDirection: 'row', alignItems: 'center', gap: 12 },
  syncTitle: { color: c.ink, fontSize: 12, fontWeight: '800' },
  syncCaption: { color: c.muted, fontSize: 10, marginTop: 3 },
  syncIcon: { width: 40, height: 40, backgroundColor: c.surface, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
}))
