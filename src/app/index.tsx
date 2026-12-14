import { useSession } from '../features/auth/SessionProvider'
import { WelcomeScreen } from '../features/auth/WelcomeScreen'
import { HomeScreen } from '../HomeScreen'

// Rota inicial: abertura com a cena 3D para quem não entrou, turno para quem já tem sessão.
export default function IndexRoute() {
  const { state, signOut } = useSession()
  if (state.status !== 'signedIn') return <WelcomeScreen />
  return <HomeScreen token={state.session.token} driverName={state.session.driverName} onLogout={signOut} />
}
