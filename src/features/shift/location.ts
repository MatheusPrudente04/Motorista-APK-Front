import * as Location from 'expo-location'

// Posição obrigatória: sem permissão, lança com a mensagem do fluxo que pediu.
export async function requireCurrentPosition(deniedMessage: string) {
  const permission = await Location.requestForegroundPermissionsAsync()
  if (permission.status !== 'granted') throw new Error(deniedMessage)
  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })
  return { latitude: position.coords.latitude, longitude: position.coords.longitude }
}
