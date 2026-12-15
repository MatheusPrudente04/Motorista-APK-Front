import { Alert, Platform, ToastAndroid } from 'react-native'

// Aviso curto de que a ação deu certo: toast no Android, alerta no iOS.
export function notify(message: string) {
  if (Platform.OS === 'android') ToastAndroid.show(message, ToastAndroid.SHORT)
  else Alert.alert(message)
}
