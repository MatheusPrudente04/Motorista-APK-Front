import { createContext, createElement, useContext, useMemo, useState, type ReactNode } from 'react'
import * as SecureStore from 'expo-secure-store'

const light = {
  brand: '#30d158', brandDark: '#1a7a3a', primary: '#1a7a3a', onPrimary: '#ffffff', onBrand: '#0f1f12',
  mint: '#eef7ea', surface: '#ffffff', chip: '#e4f3de', line: '#dcebd5', ink: '#0f1f12', muted: '#64775f', error: '#b42318',
}
export type Palette = typeof light

// brandDark é o verde de texto e ícone; primary, o de fundo de botão com texto branco.
const dark: Palette = {
  brand: '#30d158', brandDark: '#7ee29a', primary: '#238044', onPrimary: '#ffffff', onBrand: '#0f1f12',
  mint: '#0d1510', surface: '#17221a', chip: '#213527', line: '#2c4033', ink: '#e8f2e9', muted: '#9bb09e', error: '#ff8a80',
}

const STORAGE_KEY = 'motorista.theme.v1'
type Theme = { dark: boolean; colors: Palette; setDark: (value: boolean) => void }
const ThemeContext = createContext<Theme>({ dark: false, colors: light, setDark: () => {} })

export const useTheme = () => useContext(ThemeContext)

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Leitura síncrona: o app já abre no tema escolhido, sem piscar.
  const [isDark, setIsDark] = useState(() => SecureStore.getItem(STORAGE_KEY) === 'dark')
  const value = useMemo<Theme>(() => ({
    dark: isDark,
    colors: isDark ? dark : light,
    setDark: (next) => {
      setIsDark(next)
      SecureStore.setItem(STORAGE_KEY, next ? 'dark' : 'light')
    },
  }), [isDark])
  return createElement(ThemeContext.Provider, { value }, children)
}

// Folha de estilo por paleta, criada uma vez para cada tema. Uso: const styles = useStyles()
export function makeStyles<T>(factory: (colors: Palette) => T) {
  const cache = new Map<Palette, T>()
  return function useStyles() {
    const { colors } = useTheme()
    let styles = cache.get(colors)
    if (!styles) cache.set(colors, styles = factory(colors))
    return styles
  }
}
