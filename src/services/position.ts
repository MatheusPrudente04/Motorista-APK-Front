import * as Location from 'expo-location'

const TIMEOUT_MS = 15_000
const LAST_KNOWN_MAX_AGE_MS = 2 * 60 * 1000

// GPS de alta precisão não depende da "Precisão de local" do Google. Com limite de tempo, para não prender a tela.
export async function readPosition(): Promise<Location.LocationObject> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), TIMEOUT_MS) })
  const current = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null)
  const position = await Promise.race([current, timeout]) ?? await Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS })
  clearTimeout(timer)
  if (!position) throw new Error('Não foi possível obter a localização. Confira se o GPS está ligado e tente a céu aberto.')
  return position
}
