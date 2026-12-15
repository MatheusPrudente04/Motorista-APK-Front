import * as Crypto from 'expo-crypto'
import { Directory, File, Paths } from 'expo-file-system'
import type { QueuedFile } from '../../db/database'

const MAX_BYTES = 10 * 1024 * 1024

// Copia o arquivo para a pasta do app (sobrevive ao fechar) e guarda o hash para o envio conferir.
export async function persistFile(
  sourceUri: string, fileId: string, type: QueuedFile['type'], contentType: string, extension: string,
): Promise<QueuedFile> {
  const directory = new Directory(Paths.document, 'delivery-photos')
  directory.create({ idempotent: true, intermediates: true })
  const file = new File(directory, `${type}-${fileId}.${extension}`)
  try {
    await new File(sourceUri).copy(file)
    if (file.size > MAX_BYTES) throw new Error('O arquivo passa do limite de 10 MB. Grave ou fotografe de novo.')
    const digest = new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, await file.bytes()))
    const sha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
    return { id: fileId, type, contentType, localUri: file.uri, sha256 }
  } catch (error) {
    if (file.exists) file.delete()
    throw error
  }
}

export const persistPhoto = (sourceUri: string) => persistFile(sourceUri, Crypto.randomUUID(), 'foto', 'image/jpeg', 'jpg')

// Evento que não chegou a ser gravado: os anexos copiados não têm dono e saem do aparelho.
export function discardFiles(files: QueuedFile[]) {
  for (const { localUri } of files) {
    const file = new File(localUri)
    if (file.exists) file.delete()
  }
}
