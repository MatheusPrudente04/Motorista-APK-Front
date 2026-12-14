import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import type { getReturnCustomers } from '../../db/database'
import { TextField } from '../../shared/ui/TextField'
import { COLORS } from '../../theme'

export type ReturnCustomer = Awaited<ReturnType<typeof getReturnCustomers>>[number]
const MAX_OPTIONS = 80

function matches(customer: ReturnCustomer, search: string) {
  const query = search.trim().toLocaleLowerCase('pt-BR')
  return !query || `${customer.nome ?? ''} ${customer.codigo ?? ''}`.toLocaleLowerCase('pt-BR').includes(query)
}

function Option({ customer, selected, onPress }: { customer: ReturnCustomer; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.option, selected && styles.selected]}>
      <Ionicons name={selected ? 'checkmark-circle' : 'business-outline'} size={18} color={COLORS.brandDark} />
      <View style={styles.texts}>
        <Text style={styles.name}>{customer.nome ?? 'Cliente sem nome'}</Text>
        {!!customer.codigo && <Text style={styles.meta}>{customer.codigo}</Text>}
      </View>
      {selected && <Text style={styles.change}>Alterar</Text>}
    </Pressable>
  )
}

// A busca é estado do próprio seletor: digitar aqui não re-renderiza o resto do formulário.
export function CustomerPicker({ customers, selectedId, onSelect }: {
  customers: ReturnCustomer[]
  selectedId: string
  onSelect: (customerId: string) => void
}) {
  const [search, setSearch] = useState('')
  const selected = customers.find((customer) => customer.cliente_id === selectedId)
  if (selected) return <Option customer={selected} selected onPress={() => onSelect('')} />
  if (!customers.length) return <Text style={styles.meta}>Nenhum cliente de retorno no pacote. Atualize o turno quando estiver conectado.</Text>

  const options = customers.filter((customer) => matches(customer, search)).slice(0, MAX_OPTIONS)
  return (
    <View style={styles.list}>
      <TextField label="Cliente" value={search} onChangeText={setSearch} placeholder="Buscar por nome ou código" />
      {options.map((customer) => (
        <Option key={customer.cliente_id} customer={customer} selected={false} onPress={() => onSelect(customer.cliente_id)} />
      ))}
      {!options.length && <Text style={styles.meta}>Nenhum cliente corresponde à busca.</Text>}
      {options.length === MAX_OPTIONS && <Text style={styles.meta}>Refine a busca para ver outros clientes.</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.white },
  selected: { borderColor: COLORS.brandDark, backgroundColor: COLORS.chip },
  texts: { flex: 1 },
  name: { color: COLORS.ink, fontSize: 15, fontWeight: '700' },
  meta: { color: COLORS.muted, fontSize: 12 },
  change: { color: COLORS.brandDark, fontSize: 12, fontWeight: '700' },
})
