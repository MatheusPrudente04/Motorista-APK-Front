import { Alert } from 'react-native'

// Sair apaga a sessão do aparelho; a fila de envio fica guardada para o próximo login do mesmo motorista.
export function confirmLogout(onConfirm: () => void) {
  Alert.alert('Sessão', 'Deseja sair do aplicativo?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Sair', style: 'destructive', onPress: onConfirm },
  ])
}
