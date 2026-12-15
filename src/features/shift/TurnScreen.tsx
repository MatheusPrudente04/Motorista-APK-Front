import { useCallback, useState } from 'react'
import { StyleSheet } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { SignatureRow } from '../../db/database'
import { COLORS } from '../../theme'
import { AppHeader } from './AppHeader'
import { CanhotoPopup } from './popups/CanhotoPopup'
import { DeliveryPopup } from './popups/DeliveryPopup'
import { SettingsPopup } from './popups/SettingsPopup'
import { SpeedWarning } from './popups/SpeedWarning'
import { StoreReturnPopup, type StoreReturn } from './popups/StoreReturnPopup'
import type { DeliveryGroup } from './sections'
import { TurnList } from './TurnList'
import { useGpsTracking } from './useGpsTracking'

type OpenPopup =
  | { kind: 'settings' }
  | { kind: 'delivery'; group: DeliveryGroup }
  | { kind: 'canhoto'; signature?: SignatureRow }
  | { kind: 'storeReturn'; storeReturn: StoreReturn }
  | null

// Só decide qual popup está aberto; cada um guarda o próprio formulário.
export function TurnScreen({ token, driverName, onLogout }: { token: string; driverName: string; onLogout: () => Promise<void> }) {
  const gpsMode = useGpsTracking(token)
  const [open, setOpen] = useState<OpenPopup>(null)
  const close = useCallback(() => setOpen(null), [])

  // Estáveis: a lista do turno é memoizada.
  const openDelivery = useCallback((group: DeliveryGroup) => setOpen({ kind: 'delivery', group }), [])
  const openSignature = useCallback((signature: SignatureRow) => setOpen({ kind: 'canhoto', signature }), [])
  const openCanhotos = useCallback(() => setOpen({ kind: 'canhoto' }), [])
  const openStoreReturn = useCallback((storeReturn: StoreReturn) => setOpen({ kind: 'storeReturn', storeReturn }), [])

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <AppHeader driverName={driverName} onOpenSettings={() => setOpen({ kind: 'settings' })} />
      <TurnList gpsMode={gpsMode} onDeliver={openDelivery} onStoreReturn={openStoreReturn} onSignature={openSignature} onCanhotos={openCanhotos} />
      {open?.kind === 'settings' && <SettingsPopup onClose={close} onLogout={onLogout} />}
      <SpeedWarning />
      {open?.kind === 'delivery' && <DeliveryPopup opened={open.group} onClose={close} />}
      {open?.kind === 'canhoto' && <CanhotoPopup opened={open.signature} onClose={close} />}
      {open?.kind === 'storeReturn' && <StoreReturnPopup opened={open.storeReturn} onClose={close} />}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.mint },
})
