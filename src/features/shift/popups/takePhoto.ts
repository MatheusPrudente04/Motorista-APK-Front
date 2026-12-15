import { Alert } from 'react-native'
import * as ImagePicker from 'expo-image-picker'

// Abre a câmera traseira; devolve null se o motorista negar ou cancelar.
export async function takePhoto(deniedMessage: string, quality: number) {
  const permission = await ImagePicker.requestCameraPermissionsAsync()
  if (permission.status !== 'granted') {
    Alert.alert('Câmera', deniedMessage)
    return null
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality, cameraType: ImagePicker.CameraType.back })
  return result.canceled ? null : result.assets[0]?.uri ?? null
}
