import { useEffect, type ReactNode } from 'react'
import { BackHandler, StyleSheet, View } from 'react-native'

// Popup na mesma janela do app: o Modal do Android é outra janela, e o teclado não empurra nem recebe foco direito nela.
export function Overlay({ visible, onRequestClose, children }: {
  visible: boolean
  onRequestClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    if (!visible) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onRequestClose()
      return true
    })
    return () => subscription.remove()
  }, [visible, onRequestClose])

  if (!visible) return null
  return <View style={styles.layer} pointerEvents="box-none">{children}</View>
}

// zIndex e elevation: no Android, cartões com elevation passariam por cima de uma camada sem elevation.
const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 100, elevation: 100 },
})
