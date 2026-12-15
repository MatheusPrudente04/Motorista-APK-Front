import { Alert, Text } from 'react-native'
import { DEMO_MODE } from '../../../services/api'
import { ActionButton, text } from '../ui'
import { ModalFrame } from './ModalFrame'

export function SettingsPopup({ onClose, onLogout }: { onClose: () => void; onLogout: () => Promise<void> }) {
  const confirmLogout = () => Alert.alert('Sessão', 'Deseja sair do aplicativo?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: () => void onLogout() },
  ])
  return (
    <ModalFrame title="Configurações" onClose={onClose}>
      <Text style={text.meta}>{DEMO_MODE ? 'Modo de demonstração · dados fictícios e locais' : 'Sessão do motorista'}</Text>
      <ActionButton label="Fechar" icon="close-outline" onPress={onClose} />
      <ActionButton label="Sair do aplicativo" icon="log-out-outline" onPress={confirmLogout} />
    </ModalFrame>
  )
}
