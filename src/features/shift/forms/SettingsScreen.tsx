import { Switch, Text, View, StyleSheet } from 'react-native'
import { DEMO_MODE } from '../../../services/api'
import { FormScreen } from '../../../shared/ui/FormScreen'
import { makeStyles, useTheme } from '../../../theme'
import { confirmLogout } from '../../auth/confirmLogout'
import { useSession } from '../../auth/SessionProvider'
import { ActionButton, useText } from '../ui'

export function SettingsScreen() {
  const { signOut } = useSession()
  const { dark, colors, setDark } = useTheme()
  const styles = useStyles()
  const text = useText()
  return (
    <FormScreen>
      <Text style={text.meta}>{DEMO_MODE ? 'Modo de demonstração · dados fictícios e locais' : 'Sessão do motorista'}</Text>
      <View style={styles.row}>
        <Text style={text.title}>Modo escuro</Text>
        <Switch accessibilityLabel="Modo escuro" value={dark} onValueChange={setDark} trackColor={{ true: colors.primary }} />
      </View>
      <ActionButton label="Sair do aplicativo" icon="log-out-outline" onPress={() => confirmLogout(() => void signOut())} />
    </FormScreen>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 14, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface },
}))
