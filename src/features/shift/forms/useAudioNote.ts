import { useState } from 'react'
import { Alert } from 'react-native'
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio'

// Áudio da entrega: o motorista grava um recado curto, enviado junto com a foto.
export function useAudioNote(onError: (message: string) => void) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const [recording, setRecording] = useState(false)
  const [uri, setUri] = useState<string | null>(null)

  const toggle = async () => {
    try {
      if (recording) {
        await recorder.stop()
        setRecording(false)
        if (recorder.uri) setUri(recorder.uri)
        return
      }
      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) return Alert.alert('Microfone', 'Autorize o microfone para gravar o áudio da entrega.')
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })
      await recorder.prepareToRecordAsync()
      recorder.record()
      setUri(null)
      setRecording(true)
    } catch (cause) {
      setRecording(false)
      onError(cause instanceof Error ? cause.message : 'Não foi possível gravar o áudio.')
    }
  }

  return { recording, uri, toggle }
}
