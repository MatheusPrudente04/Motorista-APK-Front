import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { getReturnCustomers } from '../../db/database'
import { TextField } from '../../shared/ui/TextField'
import { makeStyles, useTheme } from '../../theme'
import { buildCustomerIndex, MAX_RESULTS, searchCustomers } from './customerSearch'

export type ReturnCustomer = Awaited<ReturnType<typeof getReturnCustomers>>[number]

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

// Memo: digitar na busca só redesenha as linhas que entraram ou saíram da lista.
const CustomerRow = memo(function CustomerRow({ customer, onSelect }: { customer: ReturnCustomer; onSelect: (customerId: string) => void }) {
  return <CustomerOption customer={customer} onPress={() => onSelect(customer.cliente_id)} />
})

// Primeiro passo do retorno: lista virtual, com busca adiada e no máximo MAX_RESULTS linhas desenhadas.
export function CustomerPicker({ customers, loading, error, onSelect }: {
  customers: ReturnCustomer[]
  loading: boolean
  error: string
  onSelect: (customerId: string) => void
}) {
  const styles = useStyles()
  const { colors } = useTheme()
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search)
  const index = useMemo(() => buildCustomerIndex(customers), [customers])
  const { items, total } = useMemo(() => searchCustomers(index, deferredSearch), [index, deferredSearch])
  const renderItem = useCallback(({ item }: { item: ReturnCustomer }) => <CustomerRow customer={item} onSelect={onSelect} />, [onSelect])
  const empty = error || (customers.length ? 'Nenhum cliente corresponde à busca.' : 'Nenhum cliente de retorno no pacote. Atualize o turno quando estiver conectado.')
  return (
    <SafeAreaView edges={['bottom']} style={styles.safe}>
      <FlatList
        data={items}
        keyExtractor={(customer) => customer.cliente_id}
        renderItem={renderItem}
        renderScrollComponent={(props) => <KeyboardAwareScrollView {...props} />}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        windowSize={5}
        maxToRenderPerBatch={10}
        contentContainerStyle={styles.content}
        ListHeaderComponent={<TextField label="Cliente" value={search} onChangeText={setSearch} placeholder="Buscar por nome ou código" />}
        ListEmptyComponent={loading
          ? <ActivityIndicator color={colors.brandDark} style={styles.loading} />
          : <Text style={error ? styles.error : styles.meta}>{empty}</Text>}
        ListFooterComponent={total > MAX_RESULTS ? <Text style={styles.meta}>Mostrando {MAX_RESULTS} de {total} clientes. Refine a busca para ver outros.</Text> : undefined}
      />
    </SafeAreaView>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.mint },
  content: { padding: 20, gap: 8 },
  loading: { marginVertical: 24 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
  selected: { borderColor: c.brandDark, backgroundColor: c.chip },
  texts: { flex: 1 },
  name: { color: c.ink, fontSize: 15, fontWeight: '700' },
  meta: { color: c.muted, fontSize: 12 },
  error: { color: c.error, fontSize: 13 },
  change: { color: c.brandDark, fontSize: 12, fontWeight: '700' },
}))
