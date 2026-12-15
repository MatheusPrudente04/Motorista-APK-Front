import { useEffect, useState } from 'react'
import { Image, Pressable, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { ICONS } from '../../assets3d'
import { confirmLogout } from '../auth/confirmLogout'
import { makeStyles, useTheme } from '../../theme'

// Componente próprio: o relógio redesenha só este texto a cada segundo.
function Clock() {
  const styles = useStyles()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <Text style={styles.headerCaption}>
      {now.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' })} · {now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
    </Text>
  )
}

export function AppHeader({ driverName, onOpenSettings, onLogout }: { driverName: string; onOpenSettings: () => void; onLogout: () => void }) {
  const styles = useStyles()
  const { colors } = useTheme()
  return (
    <View>
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <Image source={ICONS.logo} resizeMode="contain" style={styles.headerLogo} />
          <View>
            <Text style={styles.headerTitle}>{driverName}</Text>
            <Clock />
          </View>
        </View>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Sair do aplicativo" onPress={() => confirmLogout(onLogout)} style={styles.logout}>
            <Ionicons name="log-out-outline" size={22} color={colors.error} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Abrir configurações" onPress={onOpenSettings} style={styles.iconButton}>
            <Ionicons name="settings-outline" size={22} color={colors.ink} />
          </Pressable>
        </View>
      </View>

      <View style={styles.statusBar}>
        <View style={styles.welcomeIcon}>
          <Ionicons name="sunny-outline" size={17} color={colors.brandDark} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.statusWelcome}>Bem-vindo, {driverName}</Text>
          <Text style={styles.statusSubtitle}>Que sua rota seja segura e produtiva</Text>
        </View>
        <View style={styles.topBus}>
          <Ionicons name="bus-outline" size={20} color={colors.brandDark} />
          <Text style={styles.topBusText}>Em breve</Text>
        </View>
      </View>
    </View>
  )
}

const useStyles = makeStyles((c) => StyleSheet.create({
  header: { height: 58, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerBrand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: c.ink, lineHeight: 21 },
  headerCaption: { fontSize: 11, color: c.muted },
  iconButton: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4b91e5', borderWidth: 1, borderColor: '#77a9eb', elevation: 5, shadowColor: '#184d88', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.22, shadowRadius: 6 },
  statusBar: { marginHorizontal: 16, marginTop: 2, minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 10, borderRadius: 17, backgroundColor: c.chip, borderWidth: 1, borderColor: c.line },
  welcomeIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line },
  statusWelcome: { color: c.brandDark, fontSize: 17, fontWeight: '900', lineHeight: 21 },
  statusSubtitle: { color: c.muted, fontSize: 10, marginTop: 2, lineHeight: 13 },
  statusDot: { width: 8, height: 8, borderRadius: 4 }, dotOk: { backgroundColor: '#2fae52' }, dotWarning: { backgroundColor: '#d88b1d' },
  statusText: { flex: 1, color: c.ink, fontSize: 11, fontWeight: '600' },
  topBus: { height: 30, minWidth: 64, borderRadius: 15, backgroundColor: c.chip, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 7 },
  topBusText: { color: c.muted, fontSize: 8, fontWeight: '800' },
  flex: { flex: 1 },
  actions: { flexDirection: 'row', gap: 8 },
  logout: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, borderWidth: 1, borderColor: c.line },
  headerLogo: { width: 46, height: 46, marginLeft: -4 },
}))
