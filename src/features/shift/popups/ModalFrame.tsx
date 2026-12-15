import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Overlay } from '../../../components/Overlay'
import { COLORS } from '../../../theme'

export function ModalFrame({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Overlay visible onRequestClose={onClose}>
      {/* Edge-to-edge (Android 15+): o teclado não redimensiona a janela, então o popup recua sozinho. */}
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <Pressable accessibilityLabel="Fechar janela" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={styles.card}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar" onPress={onClose} style={styles.close}>
              <Ionicons name="close" size={20} color={COLORS.ink} />
            </Pressable>
          </View>
          <ScrollView style={styles.content} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Overlay>
  )
}

export const popup = StyleSheet.create({
  label: { fontSize: 12, color: '#51654f', fontWeight: '600', marginTop: 8 },
  notes: { height: 76, paddingTop: 12, textAlignVertical: 'top' },
  error: { color: '#b42318', fontSize: 13 },
  preview: { width: '100%', height: 170, borderRadius: 16, backgroundColor: COLORS.white },
})

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#07150db3', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 440, maxHeight: '90%', borderRadius: 24, backgroundColor: COLORS.mint, padding: 18, elevation: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: COLORS.ink, flex: 1 },
  content: { flexShrink: 1 },
  body: { gap: 8 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.white, alignItems: 'center', justifyContent: 'center' },
})
