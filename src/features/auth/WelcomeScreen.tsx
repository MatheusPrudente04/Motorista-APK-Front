import { StyleSheet, View } from 'react-native'
import { useIsFocused, useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView } from 'react-native-safe-area-context'
import { PrimaryButton } from '../../shared/ui/PrimaryButton'
import { LoginScene } from './scene/LoginScene'

const SCENE_BACKGROUND = '#f4f7ee'

// Abertura com a cena 3D. O formulário fica em outra tela: enquanto o motorista digita, a cena está pausada.
export function WelcomeScreen() {
  const router = useRouter()
  const focused = useIsFocused()
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <View style={styles.scene}>
        <LoginScene paused={!focused} />
      </View>
      <View style={styles.action}>
        <PrimaryButton label="Acessar com sua conta Comprove" onPress={() => router.push('/login')} />
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: SCENE_BACKGROUND },
  scene: { flex: 1, justifyContent: 'center' },
  action: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 },
})
