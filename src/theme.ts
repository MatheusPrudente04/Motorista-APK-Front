import { StyleSheet } from 'react-native'

export const COLORS = { brand: '#30d158', brandDark: '#1a7a3a', mint: '#eef7ea', chip: '#e4f3de', line: '#dcebd5', ink: '#0f1f12', muted: '#788a76', white: '#ffffff' }

// Estilos usados tanto no login quanto no restante do app.
export const sharedStyles = StyleSheet.create({
  fieldLabel: { fontSize: 12, color: '#51654f', marginBottom: 7, fontWeight: '600' },
  fieldGap: { marginTop: 14 },
  actionDisabled: { opacity: 0.52 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },
})
