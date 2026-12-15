import * as Location from 'expo-location'
import { readPosition } from '../../services/position'

const toCoordinates = ({ coords }: Location.LocationObject) => ({ latitude: coords.latitude, longitude: coords.longitude })

// Posição obrigatória: sem permissão ou sem GPS, lança com a mensagem para o motorista.
export async function requireCurrentPosition(deniedMessage: string) {
  const permission = await Location.requestForegroundPermissionsAsync()
  if (permission.status !== 'granted') throw new Error(deniedMessage)
  return toCoordinates(await readPosition())
}

// Posição opcional: sem permissão ou sem sinal de GPS, o evento segue sem ela. Não pede permissão.
export async function optionalPosition() {
  try {
    const permission = await Location.getForegroundPermissionsAsync()
    return permission.status === 'granted' ? toCoordinates(await readPosition()) : {}
  } catch { return {} }
}
