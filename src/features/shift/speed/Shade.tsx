import { memo } from 'react'
import { StyleSheet, View } from 'react-native'

const BANDS = 14

// Degradê em faixas, para o texto ler sobre a pista sem trazer uma biblioteca de gradiente.
export const Shade = memo(function Shade({ edge, size }: { edge: 'top' | 'bottom'; size: number }) {
  return (
    <View pointerEvents="none" style={[styles.shade, edge === 'top' ? { top: 0 } : { bottom: 0 }, { height: size, flexDirection: edge === 'top' ? 'column' : 'column-reverse' }]}>
      {Array.from({ length: BANDS }, (_, i) => (
        <View key={i} style={{ flex: 1, backgroundColor: `rgba(16,18,21,${Math.min(0.94, 1.5 * (1 - i / BANDS)).toFixed(3)})` }} />
      ))}
    </View>
  )
})

const styles = StyleSheet.create({
  shade: { position: 'absolute', left: 0, right: 0 },
})
