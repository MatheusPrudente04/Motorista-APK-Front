import { StyleSheet } from 'react-native'
import { COLORS } from '../../../theme'

export const formStyles = StyleSheet.create({
  label: { fontSize: 12, color: '#51654f', fontWeight: '600', marginTop: 4 },
  notes: { height: 92, paddingTop: 12, textAlignVertical: 'top' },
  error: { color: '#b42318', fontSize: 13 },
  preview: { width: '100%', height: 190, borderRadius: 16, backgroundColor: COLORS.white },
})
