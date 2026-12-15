import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { SignatureRow } from '../../../db/database'
import { COLORS } from '../../../theme'
import { text } from '../ui'

const MIN_QUERY = 3
const MAX_OPTIONS = 20

export function SignatureOptions({ signatures, code, selectedId, onSelect }: {
  signatures: SignatureRow[]
  code: string
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const query = code.trim().toUpperCase()
  if (query.length < MIN_QUERY) return null
  const matches = signatures.filter((item) => (item.codigo_cliente ?? '').toUpperCase().includes(query)).slice(0, MAX_OPTIONS)
  return matches.map((item) => (
    <Pressable key={item.bubble_id} onPress={() => onSelect(item.bubble_id)} style={[styles.option, selectedId === item.bubble_id && styles.selected]}>
      <Ionicons name={selectedId === item.bubble_id ? 'checkmark-circle' : 'document-text-outline'} size={18} color={COLORS.brandDark} />
      <View style={text.flex}>
        <Text style={text.title}>Nota {item.numero_do_documento ?? item.nota ?? '—'}</Text>
        <Text style={text.meta}>{item.cliente ?? 'Cliente'}</Text>
      </View>
    </Pressable>
  ))
}

const styles = StyleSheet.create({
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: COLORS.line, paddingVertical: 7 },
  selected: { paddingHorizontal: 10, borderRadius: 13, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white },
})
