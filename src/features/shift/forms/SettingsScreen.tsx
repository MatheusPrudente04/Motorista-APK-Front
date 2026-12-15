import { Alert, Text } from 'react-native'
import { DEMO_MODE } from '../../../services/api'
import { FormScreen } from '../../../shared/ui/FormScreen'
import { useSession } from '../../auth/SessionProvider'
import { ActionButton, text } from '../ui'

export function SettingsScreen() {
  const { signOut } = useSession()
  const confirmLogout = () => Alert.alert('Sessão', 'Deseja sair do aplicativo?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: () => void signOut() },
  ])
  return (
    <FormScreen>
      <Text style={text.meta}>{DEMO_MODE ? 'Modo de demonstração · dados fictícios e locais' : 'Sessão do motorista'}</Text>
      <ActionButton label="Sair do aplicativo" icon="log-out-outline" onPress={confirmLogout} />
    </FormScreen>
  )
}
