import { Stack } from 'expo-router'
import { SQLiteProvider } from 'expo-sqlite'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { DATABASE_NAME, initializeDatabase } from '../db/database'
import { SessionProvider, useSession } from '../features/auth/SessionProvider'
import { ShiftProvider } from '../features/shift/ShiftProvider'
import { ThemeProvider, useTheme } from '../theme'
import { LoadingScreen } from '../shared/ui/LoadingScreen'

const SIGNED_IN_SCREENS = [
  ['retorno', 'Registrar retorno'],
  ['checklist', 'Check-list do veículo'],
  ['vistoria', 'Vistoria'],
  ['entrega', 'Confirmar entrega'],
  ['canhoto', 'Canhoto'],
  ['canhoto-leitor', 'Ler nota'],
  ['retorno-loja', 'Confirme o retorno'],
  ['configuracoes', 'Configurações'],
]

function Routes() {
  const { state } = useSession()
  const { colors } = useTheme()
  if (state.status === 'loading') return <LoadingScreen label="Preparando o armazenamento protegido…" />
  const signedIn = state.status === 'signedIn'
  return (
    // Acima das rotas, para o turno e os formulários dividirem os mesmos dados.
    <ShiftProvider token={state.status === 'signedIn' ? state.session.token : ''}>
      <Stack screenOptions={{
        headerShown: false, headerBackTitle: 'Voltar', headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.ink, contentStyle: { backgroundColor: colors.mint },
      }}>
        <Stack.Screen name="index" />
        {/* Com o login aceito a guarda derruba esta tela e a pilha volta para o início, já no turno. */}
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ headerShown: true, title: 'Entrar no Comprove', headerBackTitle: 'Voltar' }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          {SIGNED_IN_SCREENS.map(([name, title]) => <Stack.Screen key={name} name={name} options={{ headerShown: true, title }} />)}
        </Stack.Protected>
      </Stack>
    </ShiftProvider>
  )
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider>
          <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
            <SessionProvider>
              <Routes />
            </SessionProvider>
          </SQLiteProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
