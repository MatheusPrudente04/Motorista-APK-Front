import { StyleSheet } from 'react-native'
import { makeStyles } from '../../../theme'

export const useFormStyles = makeStyles((c) => StyleSheet.create({
  label: { fontSize: 12, color: c.muted, fontWeight: '600', marginTop: 4 },
  notes: { height: 92, paddingTop: 12, textAlignVertical: 'top' },
  error: { color: c.error, fontSize: 13 },
  preview: { width: '100%', height: 190, borderRadius: 16, backgroundColor: c.surface },
}))
