import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { SignatureRow } from '../../../db/database'
import { useText } from '../ui'
import { makeStyles, useTheme } from '../../../theme'

const MIN_QUERY = 3
const MAX_OPTIONS = 20

export function SignatureOptions({ signatures, code, selectedId, onSelect }: {
  signatures: SignatureRow[]
  code: string
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const styles = useStyles()
  const text = useText()
  const { colors } = useTheme()
  const query = code.trim().toUpperCase()
  if (query.length < MIN_QUERY) return null
  const matches = signatures.filter((item) => (item.codigo_cliente ?? '').toUpperCase().includes(query)).slice(0, MAX_OPTIONS)
  return matches.map((item) => (
    <Pressable key={item.bubble_id} onPress={() => onSelect(item.bubble_id)} style={[styles.option, selectedId === item.bubble_id && styles.selected]}>
      <Ionicons name={selectedId === item.bubble_id ? 'checkmark-circle' : 'document-text-outline'} size={18} color={colors.brandDark} />
      <View style={text.flex}>
        <Text style={text.title}>Nota {item.numero_do_documento ?? item.nota ?? '—'}</Text>
        <Text style={text.meta}>{item.cliente ?? 'Cliente'}</Text>
      </View>
    </Pressable>
  ))
}

const useStyles = makeStyles((c) => StyleSheet.create({
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: c.line, paddingVertical: 7 },
  selected: { paddingHorizontal: 10, borderRadius: 13, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
}))
