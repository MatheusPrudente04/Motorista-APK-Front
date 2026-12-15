import { useCallback, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { router, useFocusEffect } from 'expo-router'
import { useSQLiteContext } from 'expo-sqlite'
import { getInspectionEvents, getOpenCheckout, type OpenCheckout } from '../../db/database'
import { FormScreen } from '../../shared/ui/FormScreen'
import { makeStyles, useTheme } from '../../theme'
import { inspectionStatus } from './inspectionStatus'
import { VIEWS } from './views'

export function ChecklistScreen() {
  const db = useSQLiteContext()
  const styles = useStyles()
  const { colors } = useTheme()
  const [checkout, setCheckout] = useState<OpenCheckout | null>()
  const [status, setStatus] = useState<Record<string, string>>({})

  // Relê ao voltar de uma vista, para marcar o que acabou de ser registrado.
  useFocusEffect(useCallback(() => {
    Promise.all([getOpenCheckout(db), getInspectionEvents(db)])
      .then(([open, events]) => {
        setCheckout(open)
        setStatus(open ? inspectionStatus(events, open.bubble_id) : {})
      })
      .catch(() => setCheckout(null))
  }, [db]))

  if (checkout === undefined) return <FormScreen><Text style={styles.meta}>Carregando…</Text></FormScreen>
  if (!checkout) {
    return (
      <FormScreen>
        <Text style={styles.title}>Sem checklist a serem conferidos</Text>
        <Text style={styles.meta}>A vistoria aparece quando a logística libera o check-out do veículo. Atualize o turno arrastando a tela inicial para baixo.</Text>
      </FormScreen>
    )
  }
  const header = [
    ['Data de saída', checkout.data_de_saida ? new Date(checkout.data_de_saida).toLocaleDateString('pt-BR') : '—'],
    ['Placa', checkout.placa ?? '—'],
    ['Motorista', checkout.motorista ?? '—'],
    ['Ajudante', checkout.ajudante ?? '—'],
  ]
  return (
    <FormScreen>
      <View style={styles.card}>
        {header.map(([label, value]) => <Text key={label} style={styles.meta}><Text style={styles.label}>{label}: </Text>{value}</Text>)}
      </View>
      {VIEWS.map((view) => (
        <Pressable key={view.id} accessibilityRole="button" style={styles.row}
          onPress={() => router.navigate({ pathname: '/vistoria', params: { vista: view.id } })}>
          <Ionicons name={status[view.id] ? 'checkmark-circle' : 'car-outline'} size={22} color={colors.brandDark} />
          <View style={styles.texts}>
            <Text style={styles.title}>{view.label}</Text>
            <Text style={styles.meta}>{status[view.id] ?? 'Marcar avarias e registrar'}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      ))}
    </FormScreen>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  card: { padding: 14, gap: 4, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
  texts: { flex: 1 },
  title: { color: c.ink, fontSize: 15, fontWeight: '800' },
  label: { color: c.brandDark, fontWeight: '800' },
  meta: { color: c.muted, fontSize: 13, lineHeight: 18 },
}))
