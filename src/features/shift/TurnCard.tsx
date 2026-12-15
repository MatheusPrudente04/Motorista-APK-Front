import { memo } from 'react'
import { Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { ICONS } from '../../assets3d'
import type { SignatureRow } from '../../db/database'
import { DEMO_MODE } from '../../services/api'
import { DELIVERY_BOX_TYPES, type DeliveryGroup, type TurnItem } from './sections'
import { ActionButton, Card, Metric, useText } from './ui'
import { useTheme } from '../../theme'

// Todas precisam ser estáveis (useCallback), senão o memo do cartão não vale.
export type TurnHandlers = {
  onDeliver: (group: DeliveryGroup) => void
  onConfirmWithoutBoxes: (clienteId: string, cliente: string | null) => void
  onPickup: (id: string) => void
  onStoreReturn: (storeReturn: { clienteId: string; cliente: string | null; caixas: string | null }) => void
  onSignature: (signature: SignatureRow) => void
}

type Props = { item: TurnItem; disabled: boolean; handlers: TurnHandlers }

function DeliveryCard({ group, done, disabled, onPress }: { group: DeliveryGroup; done: boolean; disabled: boolean; onPress: () => void }) {
  const text = useText()
  const { colors } = useTheme()
  return (
    <Card>
      <View style={text.row}>
        <View style={text.smallIcon}><Ionicons name="storefront-outline" size={18} color={colors.brandDark} /></View>
        <View style={text.flex}><Text style={text.title}>{group.cliente}</Text><Text style={text.meta}>Rota · {group.rota ?? 'não informada'}</Text></View>
      </View>
      <Text style={text.meta}>Contagem esperada das saídas pendentes:</Text>
      <View style={text.grid}>
        {DELIVERY_BOX_TYPES.filter(({ id }) => group.expected[id] > 0).map(({ id, label }) => <Metric key={id} label={label} value={group.expected[id]} compact />)}
      </View>
      {done && <Text style={text.meta}>{DEMO_MODE ? 'Entrega salva no aparelho · modo demonstração (não enviada).' : 'Entrega e foto aguardam sincronização.'}</Text>}
      <ActionButton label={done ? 'Entrega já registrada' : 'Conferir e confirmar entrega'} icon="checkmark-circle-outline" artwork={ICONS.boxes}
        disabled={disabled || done} onPress={onPress} />
    </Card>
  )
}

function SimpleCard({ title, meta, label, doneLabel, done, disabled, icon, artwork, onPress }: {
  title: string
  meta: string
  label: string
  doneLabel: string
  done: boolean
  disabled: boolean
  icon: keyof typeof Ionicons.glyphMap
  artwork?: number
  onPress: () => void
}) {
  const text = useText()
  return (
    <Card>
      <Text style={text.title}>{title}</Text>
      <Text style={text.meta}>{meta}</Text>
      <ActionButton label={done ? doneLabel : label} icon={icon} artwork={artwork} disabled={disabled || done} onPress={onPress} />
    </Card>
  )
}

export const TurnCard = memo(function TurnCard({ item, disabled, handlers }: Props) {
  const shared = { done: item.done, disabled }
  switch (item.kind) {
    case 'delivery':
      return <DeliveryCard {...shared} group={item.group} onPress={() => handlers.onDeliver(item.group)} />
    case 'noBoxes':
      return <SimpleCard {...shared} title={item.cliente ?? 'Cliente sem nome'} meta={`${item.notas} nota(s) do dia · sem saída de caixas`}
        label="Confirmar entrega" doneLabel="Entrega já registrada" icon="arrow-forward-circle-outline"
        onPress={() => handlers.onConfirmWithoutBoxes(item.clienteId, item.cliente)} />
    case 'pickup':
      return <SimpleCard {...shared} title={item.fornecedor ?? 'Fornecedor'} meta={`${item.objeto ?? 'Caixa'} · ${item.endereco ?? 'Endereço não informado'}`}
        label="Marcar recolhido" doneLabel="Recolhimento já registrado" icon="checkmark-outline" artwork={ICONS.cash as number}
        onPress={() => handlers.onPickup(item.id)} />
    case 'storeReturn':
      return <SimpleCard {...shared} title={item.cliente ?? 'Cliente sem nome'} meta="A loja lançou este retorno. Confira as caixas antes de levar."
        label="Conferir retorno" doneLabel="Retorno já conferido" icon="checkmark-circle-outline" artwork={ICONS.boxes as number}
        onPress={() => handlers.onStoreReturn(item)} />
    case 'signature': {
      const { signature } = item
      return <SimpleCard {...shared} title={`${signature.cliente ?? 'Cliente'} · Nota ${signature.numero_do_documento ?? signature.nota ?? '—'}`}
        meta={`Código do cliente ${signature.codigo_cliente ?? '—'}`} label="Fotografar canhoto" doneLabel="Canhoto já registrado"
        icon="camera-outline" artwork={ICONS.canhoto as number} onPress={() => handlers.onSignature(signature)} />
    }
  }
})
