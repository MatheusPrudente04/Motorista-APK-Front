import { registerRootComponent } from 'expo'
import App from './src/App'
// Registra a tarefa de GPS em segundo plano antes de qualquer tela (o Android pode chamá-la com o app fechado).
import './src/services/gpsTracker'

registerRootComponent(App)
