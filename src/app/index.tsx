import { useSession } from '../features/auth/SessionProvider'
import { WelcomeScreen } from '../features/auth/WelcomeScreen'
import { ShiftProvider } from '../features/shift/ShiftProvider'
import { TurnScreen } from '../features/shift/TurnScreen'

// Rota inicial: abertura com a cena 3D para quem não entrou, turno para quem já tem sessão.
export default function IndexRoute() {
  const { state, signOut } = useSession()
  if (state.status !== 'signedIn') return <WelcomeScreen />
  return (
    <ShiftProvider token={state.session.token}>
      <TurnScreen token={state.session.token} driverName={state.session.driverName} onLogout={signOut} />
    </ShiftProvider>
  )
}
