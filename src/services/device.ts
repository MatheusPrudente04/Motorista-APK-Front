import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'

const TOKEN_KEY = 'motorista.api.token.v1'
const DRIVER_NAME_KEY = 'motorista.driver.name.v1'
const DEVICE_KEY = 'motorista.device.id.v1'

export async function getDeviceId() {
  let id = await SecureStore.getItemAsync(DEVICE_KEY)
  if (!id) {
    id = Crypto.randomUUID()
    await SecureStore.setItemAsync(DEVICE_KEY, id, SECURE)
  }
  return id
}

const SECURE = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }

export const getSavedToken = () => SecureStore.getItemAsync(TOKEN_KEY)
export const getSavedDriverName = () => SecureStore.getItemAsync(DRIVER_NAME_KEY)

// O nome vai junto do token: sem ele, ao reabrir o app a tela não saberia quem está logado.
export async function saveSession(token: string, driverName: string) {
  await SecureStore.setItemAsync(TOKEN_KEY, token, SECURE)
  await SecureStore.setItemAsync(DRIVER_NAME_KEY, driverName, SECURE)
}

export async function clearSession() {
  await SecureStore.deleteItemAsync(TOKEN_KEY)
  await SecureStore.deleteItemAsync(DRIVER_NAME_KEY)
}
