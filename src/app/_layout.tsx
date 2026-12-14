import { Stack } from 'expo-router'
import { SQLiteProvider } from 'expo-sqlite'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { DATABASE_NAME, initializeDatabase } from '../db/database'
import { SessionProvider, useSession } from '../features/auth/SessionProvider'
import { LoadingScreen } from '../shared/ui/LoadingScreen'

function Routes() {
  const { state } = useSession()
  if (state.status === 'loading') return <LoadingScreen label="Preparando o armazenamento protegido…" />
  const signedIn = state.status === 'signedIn'
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      {/* Com o login aceito a guarda derruba esta tela e a pilha volta para o início, já no turno. */}
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" options={{ headerShown: true, title: 'Entrar no Comprove', headerBackTitle: 'Voltar' }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="retorno" options={{ headerShown: true, title: 'Registrar retorno', headerBackTitle: 'Voltar' }} />
      </Stack.Protected>
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
            <SessionProvider>
              <Routes />
            </SessionProvider>
          </SQLiteProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
