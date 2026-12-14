import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Modal, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View, useWindowDimensions, type ScrollViewInstance,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { Ionicons } from '@expo/vector-icons'
import { ICONS } from '../assets3d'
import { LoginScene } from '../components/LoginScene'
import { DEMO_MODE } from '../services/api'
import { COLORS, sharedStyles } from '../theme'

export type LoginResult = { token: string; nome?: string | null }

// CPF (11 dígitos) ou CNPJ (14), com a máscara de cada um.
function formatDocument(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 14)
  if (d.length <= 11) {
    if (d.length <= 3) return d
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
  }
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
}

export function LoginScreen({ onLogin, onAuthenticated }: {
  onLogin: (document: string, password: string) => Promise<LoginResult>
  onAuthenticated: (result: LoginResult) => void
}) {
  const { height: windowHeight } = useWindowDimensions()
  const [authResult, setAuthResult] = useState<LoginResult | null>(null)
  const [documentText, setDocumentText] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [focusedField, setFocusedField] = useState<'user' | 'password' | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const sheetY = useRef(new Animated.Value(windowHeight)).current
  const backdrop = useRef(new Animated.Value(0)).current
  const scroll = useRef<ScrollViewInstance>(null)

  // Troca de tela só depois do Modal fechado: desmontar um Modal visível deixa a janela presa sobre o app no Android.
  useEffect(() => {
    if (authResult && !sheetOpen) onAuthenticated(authResult)
  }, [authResult, sheetOpen, onAuthenticated])

  const openSheet = () => {
    if (sheetOpen) return
    setSheetOpen(true)
    Animated.parallel([
      Animated.spring(sheetY, { toValue: 0, useNativeDriver: true, damping: 22, stiffness: 190, mass: 0.9 }),
      Animated.timing(backdrop, { toValue: 1, duration: 260, useNativeDriver: true }),
    ]).start()
  }

  const closeSheet = () => {
    if (busy) return
    Animated.parallel([
      Animated.timing(sheetY, { toValue: windowHeight, duration: 240, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      Animated.timing(backdrop, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => {
      setSheetOpen(false)
      scroll.current?.scrollTo({ y: 0, animated: true })
    })
  }

  const digits = documentText.replace(/\D/g, '')
  const submit = async () => {
    setError('')
    if (digits.length !== 11 && digits.length !== 14) return setError('Informe um CPF (11 dígitos) ou CNPJ (14 dígitos).')
    if (!password) return setError('Informe sua senha do Comprove.')
    setBusy(true)
    try {
      const result = await onLogin(digits, password)
      setBusy(false)
      setSheetOpen(false)
      setAuthResult(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível entrar.')
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.loginSafe}>
      <StatusBar style="dark" />
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={styles.loginScrollContent}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={(event) => {
          // rolar para baixo abre o login
          if (event.nativeEvent.contentOffset.y > 40) openSheet()
        }}
        bounces
      >
        {/* A cena (orbit-delivery-scene.html) traz marca, chamada e o planeta; ocupa a primeira tela inteira. */}
        <View style={[styles.loginHero, { height: Math.max(windowHeight - 24, 600) }]}>
          <View style={styles.loginSceneFrame}>
            <LoginScene />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Acessar com sua conta Comprove" onPress={openSheet} style={styles.loginScrollHint}>
            <Ionicons name="chevron-up" size={18} color="#2f8d41" />
            <Text style={styles.loginScrollHintText}>Deslize para acessar</Text>
          </Pressable>
        </View>
        {/* espaço para o gesto de rolar existir */}
        <View style={{ height: 120 }} />
      </ScrollView>

      <Modal visible={sheetOpen} transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={closeSheet}>
        <Animated.View style={[styles.sheetBackdrop, { opacity: backdrop }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeSheet} accessibilityLabel="Fechar" />
        </Animated.View>
        <KeyboardAvoidingView style={styles.sheetHost} behavior="padding" pointerEvents="box-none">
          <Animated.View style={[styles.sheet, { transform: [{ translateY: sheetY }] }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Image source={ICONS.logo} resizeMode="contain" style={styles.sheetLogo} />
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Entrar no Comprove</Text>
                <Text style={styles.sheetSubtitle}>Use o mesmo CPF ou CNPJ e senha do seu cadastro no Comprove.</Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>CPF ou CNPJ</Text>
            <View style={[styles.loginInputWrap, focusedField === 'user' && styles.loginInputFocused]}>
              <Ionicons name="person-outline" size={18} color={COLORS.brandDark} />
              <TextInput
                value={documentText}
                onChangeText={(value) => setDocumentText(formatDocument(value))}
                onFocus={() => setFocusedField('user')}
                onBlur={() => setFocusedField(null)}
                placeholder="000.000.000-00"
                placeholderTextColor="#9aab9c"
                keyboardType="number-pad"
                autoCapitalize="none"
                autoComplete="username"
                textContentType="username"
                returnKeyType="next"
                style={styles.loginInput}
              />
            </View>

            <Text style={[styles.fieldLabel, styles.fieldGap]}>Senha</Text>
            <View style={[styles.loginInputWrap, focusedField === 'password' && styles.loginInputFocused]}>
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.brandDark} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
                placeholder="Sua senha do Comprove"
                placeholderTextColor="#9aab9c"
                secureTextEntry={!passwordVisible}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                style={styles.loginInput}
                onSubmitEditing={() => void submit()}
              />
              <Pressable hitSlop={10} onPress={() => setPasswordVisible((v) => !v)} accessibilityLabel={passwordVisible ? 'Ocultar senha' : 'Mostrar senha'}>
                <Ionicons name={passwordVisible ? 'eye-off-outline' : 'eye-outline'} size={19} color="#6e8573" />
              </Pressable>
            </View>

            {!!error && <Text style={styles.errorText}>{error}</Text>}

            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void submit()}
              style={({ pressed }) => [styles.loginButton, busy && styles.actionDisabled, pressed && styles.pressed]}
            >
              {busy ? <ActivityIndicator color="#fff" /> : <Image source={ICONS.logo} resizeMode="contain" style={styles.loginButtonLogo} />}
              <Text style={styles.loginButtonText}>{busy ? 'Sincronizando…' : 'Sincronizar com Comprove'}</Text>
            </Pressable>
            <Text style={styles.smallNote}>
              {DEMO_MODE ? 'Ambiente de demonstração' : 'Somente cadastros de Motorista ou Ajudante têm acesso.'}
            </Text>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  ...sharedStyles,
  errorText: { color: '#b42318', marginTop: 10, fontSize: 13 },
  smallNote: { color: COLORS.muted, fontSize: 11, lineHeight: 16, marginTop: 15, textAlign: 'center' },
  loginSafe: { flex: 1, backgroundColor: '#f4f7ee' },
  loginScrollContent: { flexGrow: 1, paddingBottom: 18, alignItems: 'center' },
  // alignSelf stretch: sem largura própria o hero encolhia para 0 no ScrollView centralizado e a WebView ficava 0x0.
  loginHero: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  loginSceneFrame: { flex: 1, width: '100%', overflow: 'hidden', backgroundColor: '#f4f7ee' },
  loginScrollHint: { position: 'absolute', bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 22, backgroundColor: 'rgba(250,252,247,0.9)', borderWidth: 1, borderColor: 'rgba(34,72,40,0.12)' },
  loginScrollHintText: { color: '#3d5242', fontSize: 12, fontWeight: '700' },
  sheetBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(15,32,20,0.42)' },
  sheetHost: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fafcf7', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 28, borderWidth: 1, borderBottomWidth: 0, borderColor: 'rgba(34,72,40,0.12)', elevation: 24, shadowColor: '#0b2614', shadowOffset: { width: 0, height: -8 }, shadowOpacity: 0.18, shadowRadius: 24 },
  sheetHandle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#cfdccf', marginBottom: 16 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  sheetLogo: { width: 46, height: 46 },
  sheetTitle: { color: '#162419', fontSize: 21, fontWeight: '800', letterSpacing: -0.4 },
  sheetSubtitle: { color: '#5b6d5e', fontSize: 13, lineHeight: 18, marginTop: 2 },
  loginInputWrap: { height: 52, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 },
  loginInputFocused: { borderColor: '#4f9a66', borderWidth: 2, backgroundColor: '#fbfdf9', shadowColor: '#4f9a66', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.12, shadowRadius: 5, elevation: 2 },
  loginInput: { flex: 1, height: 50, color: COLORS.ink, fontSize: 16 },
  loginButton: { height: 54, marginTop: 20, borderRadius: 27, backgroundColor: '#2f8d41', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, elevation: 5, shadowColor: '#17451f', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.24, shadowRadius: 7 },
  loginButtonLogo: { width: 26, height: 26, backgroundColor: '#fff', borderRadius: 13 },
  loginButtonText: { color: '#fff', fontSize: 15, fontWeight: '800' },
})
