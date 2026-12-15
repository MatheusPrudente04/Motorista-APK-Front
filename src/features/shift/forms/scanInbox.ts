let scannedKey: string | null = null

// A tela do leitor deixa a chave aqui e volta; o formulário do canhoto a retira ao recuperar o foco.
export const putScannedKey = (key: string) => { scannedKey = key }

export function takeScannedKey() {
  const key = scannedKey
  scannedKey = null
  return key
}
