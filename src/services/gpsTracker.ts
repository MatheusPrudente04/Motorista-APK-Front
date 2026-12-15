import * as Location from 'expo-location'
import * as TaskManager from 'expo-task-manager'
import { addGpsPoint, getActivePackage, openKeyedDatabase } from '../db/database'
import { DEMO_MODE } from './api'
import { getSavedToken } from './device'
import { flushGpsQueue } from './sync'

// Mesmo intervalo do GPS da página motorista.
export const GPS_INTERVAL_MS = 5 * 60 * 1000
const GPS_TASK = 'comprove-gps-rota'

export type GpsMode = 'sempre' | 'em_uso' | 'negado'

// Precisa ser registrado no carregamento do app (import em index.ts): o Android chama a tarefa sem abrir a tela.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(GPS_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return
  try {
    const token = await getSavedToken()
    if (!token) return
    const db = await openKeyedDatabase()
    const active = await getActivePackage(db)
    if (!active || new Date(active.expires_at) <= new Date()) return
    for (const location of data.locations) await savePoint(db, active.id, location)
    if (!DEMO_MODE) await flushGpsQueue(db, token)
  } catch {
    // Sem sinal ou banco ocupado: os pontos ficam na fila e saem na próxima sincronização.
  }
})

async function savePoint(db: Awaited<ReturnType<typeof openKeyedDatabase>>, packageId: string, location: Location.LocationObject) {
  await addGpsPoint(db, packageId, {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    speed: location.coords.speed,
    recordedAt: new Date(location.timestamp).toISOString(),
  })
}

// "Sempre": coleta em segundo plano. "Só durante o uso" ou "Perguntar sempre": coleta enquanto o app está aberto.
export async function startGpsTracking(): Promise<GpsMode> {
  const foreground = await Location.requestForegroundPermissionsAsync()
  if (foreground.status !== 'granted') return 'negado'

  const background = await Location.requestBackgroundPermissionsAsync()
  if (background.status !== 'granted') return 'em_uso'

  if (!(await Location.hasStartedLocationUpdatesAsync(GPS_TASK))) {
    await Location.startLocationUpdatesAsync(GPS_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: GPS_INTERVAL_MS,
      deferredUpdatesInterval: GPS_INTERVAL_MS,
      distanceInterval: 0,
      pausesUpdatesAutomatically: false,
      foregroundService: {
        notificationTitle: 'Comprove',
        notificationBody: 'Registrando a rota a cada 5 minutos.',
        notificationColor: '#2f8d41',
      },
    })
  }
  return 'sempre'
}

export async function stopGpsTracking() {
  if (await Location.hasStartedLocationUpdatesAsync(GPS_TASK)) await Location.stopLocationUpdatesAsync(GPS_TASK)
}

// Um ponto agora, com o app aberto (usado quando não há permissão "Sempre").
export async function captureGpsNow() {
  const db = await openKeyedDatabase()
  const active = await getActivePackage(db)
  if (!active || new Date(active.expires_at) <= new Date()) return false
  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
  await savePoint(db, active.id, position)
  return true
}
