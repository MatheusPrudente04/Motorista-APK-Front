import { memo, useCallback, useMemo } from 'react'
import { RefreshControl, SectionList, StyleSheet, type ImageSourcePropType } from 'react-native'
import { router } from 'expo-router'
import { ICONS } from '../../assets3d'
import type { SignatureRow } from '../../db/database'
import type { GpsMode } from '../../services/gpsTracker'
import { optionalPosition } from './location'
import { buildSections, pendingKey, pendingKeys, type DeliveryGroup, type SectionKey, type TurnItem, type TurnSection } from './sections'
import { useShiftActions, useShiftData } from './ShiftProvider'
import { TurnCard, type TurnHandlers } from './TurnCard'
import { TurnFooter } from './TurnFooter'
import { TurnHeader } from './TurnHeader'
import { EmptyCard, SectionHeading, type IconName } from './ui'
import { makeStyles } from '../../theme'

const HEADINGS: Record<SectionKey, { icon: IconName; artwork: ImageSourcePropType }> = {
  deliveries: { icon: 'cube-outline', artwork: ICONS.boxes },
  noBoxes: { icon: 'arrow-forward-circle-outline', artwork: ICONS.canhoto },
  pickups: { icon: 'archive-outline', artwork: ICONS.cash },
  storeReturns: { icon: 'return-down-back-outline', artwork: ICONS.boxes },
  signatures: { icon: 'receipt-outline', artwork: ICONS.checklist },
}

const keyExtractor = (item: TurnItem) => item.key

// Fora do componente: não mudam entre renders, e o memo dos cartões continua valendo.
const openDelivery = (group: DeliveryGroup) => router.navigate({ pathname: '/entrega', params: { cliente: group.clienteId } })
const openStoreReturn: TurnHandlers['onStoreReturn'] = ({ clienteId }) => router.navigate({ pathname: '/retorno-loja', params: { cliente: clienteId } })
const openSignature = (signature: SignatureRow) => router.navigate({ pathname: '/canhoto', params: { id: signature.bubble_id } })
const openCanhotos = () => router.navigate('/canhoto')

export const TurnList = memo(function TurnList({ gpsMode }: { gpsMode: GpsMode | null }) {
  const styles = useStyles()
  const { accounts, deliveriesWithoutBoxes, pickups, storeReturns, signatures, pendingActions, routeEndId,
    packageExpiry, busy } = useShiftData()
  const { submit, pullNow, setNotice } = useShiftActions()

  const sections = useMemo(
    () => buildSections({ accounts, deliveriesWithoutBoxes, pickups, storeReturns, signatures, pendingActions }),
    [accounts, deliveriesWithoutBoxes, pickups, storeReturns, signatures, pendingActions],
  )
  const queued = useMemo(() => pendingKeys(pendingActions), [pendingActions])
  const expired = !packageExpiry || new Date(packageExpiry) <= new Date()
  const disabled = busy || expired

  // Seta da lista: cliente com canhoto do dia e sem saída de caixas. Sem foto, como na página.
  const onConfirmWithoutBoxes = useCallback(async (clienteId: string, cliente: string | null) => {
    const position = await optionalPosition()
    if (!('latitude' in position)) return setNotice('Ative a localização para confirmar a entrega.')
    await submit({ type: 'entrega_confirmada', label: `Entrega ${cliente ?? ''}`.trim(), payload: { cliente_id: clienteId, conferido: {}, observacoes: '', ...position } })
  }, [setNotice, submit])

  const onPickup = useCallback((id: string) => {
    void submit({ type: 'recolhimento_feito', label: 'Recolhimento', payload: { recolhimento_id: id, recolhido: true } })
  }, [submit])

  const closeRoute = async () => {
    if (!routeEndId) return
    await submit({ type: 'rota_encerrada', label: 'Fim de rota', payload: { fim_de_rota_id: routeEndId, encerrada_em: new Date().toISOString(), ...await optionalPosition() } })
  }

  const handlers = useMemo<TurnHandlers>(
    () => ({ onDeliver: openDelivery, onStoreReturn: openStoreReturn, onSignature: openSignature, onPickup, onConfirmWithoutBoxes: (id, name) => void onConfirmWithoutBoxes(id, name) }),
    [onPickup, onConfirmWithoutBoxes],
  )
  const renderItem = useCallback(({ item }: { item: TurnItem }) => <TurnCard item={item} disabled={disabled} handlers={handlers} />, [disabled, handlers])

  return (
    <SectionList<TurnItem, TurnSection>
      sections={sections}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      renderSectionHeader={({ section }) => <SectionHeading title={section.title} {...HEADINGS[section.key]} />}
      renderSectionFooter={({ section }) => (section.data.length ? null : <EmptyCard text={section.empty} />)}
      ListHeaderComponent={
        <TurnHeader signatureCount={signatures.length} routeEndId={routeEndId}
          routeQueued={!!routeEndId && queued.has(pendingKey('rota_encerrada', routeEndId))}
          onCanhotos={openCanhotos} onCloseRoute={() => void closeRoute()} />
      }
      ListFooterComponent={<TurnFooter gpsMode={gpsMode} disabled={disabled} />}
      // Puxar a tela para baixo atualiza o turno, no lugar do antigo atalho.
      refreshControl={<RefreshControl refreshing={busy} onRefresh={() => void pullNow()} />}
      stickySectionHeadersEnabled={false}
      keyboardShouldPersistTaps="handled"
      // Cartões têm cerca de 150 px: 6 cobrem a primeira tela.
      initialNumToRender={6}
      maxToRenderPerBatch={8}
      windowSize={7}
      contentContainerStyle={styles.content}
    />
  )
})

const useStyles = makeStyles((c) => StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 7, paddingBottom: 45 },
}))
