import { useCallback } from 'react'
import { router, useNavigation } from 'expo-router'

// Fecha a tela atual. Se o motorista já voltou enquanto a ação gravava, não fecha a de baixo.
export function useCloseScreen() {
  const navigation = useNavigation()
  return useCallback(() => {
    if (navigation.isFocused()) router.back()
  }, [navigation])
}
