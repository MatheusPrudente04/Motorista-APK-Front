import { useMemo, useState } from 'react'
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { getReturnCustomers } from '../../db/database'
import { TextField } from '../../shared/ui/TextField'
import { makeStyles, useTheme } from '../../theme'

export type ReturnCustomer = Awaited<ReturnType<typeof getReturnCustomers>>[number]

function matches(customer: ReturnCustomer, search: string) {
  const query = search.trim().toLocaleLowerCase('pt-BR')
  return !query || `${customer.nome ?? ''} ${customer.codigo ?? ''}`.toLocaleLowerCase('pt-BR').includes(query)
}

export function CustomerOption({ customer, selected, onPress }: { customer: ReturnCustomer; selected?: boolean; onPress: () => void }) {
  const styles = useStyles()
  const { colors } = useTheme()
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.option, selected && styles.selected]}>
      <Ionicons name={selected ? 'checkmark-circle' : 'business-outline'} size={18} color={colors.brandDark} />
      <View style={styles.texts}>
        <Text style={styles.name}>{customer.nome ?? 'Cliente sem nome'}</Text>
        {!!customer.codigo && <Text style={styles.meta}>{customer.codigo}</Text>}
      </View>
      {selected && <Text style={styles.change}>Alterar</Text>}
    </Pressable>
  )
}

// Primeiro passo do retorno: ocupa a tela, em lista virtual, para carteiras grandes de clientes.
export function CustomerPicker({ customers, error, onSelect }: {
  customers: ReturnCustomer[]
  error: string
  onSelect: (customerId: string) => void
}) {
  const styles = useStyles()
  const [search, setSearch] = useState('')
  const options = useMemo(() => customers.filter((customer) => matches(customer, search)), [customers, search])
  return (
    <SafeAreaView edges={['bottom']} style={styles.safe}>
      <FlatList
        data={options}
        keyExtractor={(customer) => customer.cliente_id}
        renderItem={({ item }) => <CustomerOption customer={item} onPress={() => onSelect(item.cliente_id)} />}
        renderScrollComponent={(props) => <KeyboardAwareScrollView {...props} />}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        ListHeaderComponent={<TextField label="Cliente" value={search} onChangeText={setSearch} placeholder="Buscar por nome ou código" />}
        ListEmptyComponent={
          <Text style={error ? styles.error : styles.meta}>
            {error || (customers.length ? 'Nenhum cliente corresponde à busca.' : 'Nenhum cliente de retorno no pacote. Atualize o turno quando estiver conectado.')}
          </Text>
        }
      />
    </SafeAreaView>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.mint },
  content: { padding: 20, gap: 8 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
  selected: { borderColor: c.brandDark, backgroundColor: c.chip },
  texts: { flex: 1 },
  name: { color: c.ink, fontSize: 15, fontWeight: '700' },
  meta: { color: c.muted, fontSize: 12 },
  error: { color: c.error, fontSize: 13 },
  change: { color: c.brandDark, fontSize: 12, fontWeight: '700' },
}))
