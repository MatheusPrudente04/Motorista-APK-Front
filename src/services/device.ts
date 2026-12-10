import * as Crypto from 'expo-crypto'
import * as SecureStore from 'expo-secure-store'

const TOKEN_KEY = 'motorista.api.token.v1'
const DEVICE_KEY = 'motorista.device.id.v1'

export async function getDeviceId() {
  let id = await SecureStore.getItemAsync(DEVICE_KEY)
  if (!id) {
    id = Crypto.randomUUID()
    await SecureStore.setItemAsync(DEVICE_KEY, id, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY })
  }
  return id
}

export const getSavedToken = () => SecureStore.getItemAsync(TOKEN_KEY)

export const saveToken = (token: string) =>
  SecureStore.setItemAsync(TOKEN_KEY, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY })

export const clearToken = () => SecureStore.deleteItemAsync(TOKEN_KEY)
