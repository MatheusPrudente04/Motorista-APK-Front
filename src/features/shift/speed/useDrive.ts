import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing } from 'react-native'
import { DURATION_MS, STEPS, timeAt } from './route'

// Quadro parado para quem desliga animações no aparelho.
const STILL_PROGRESS = 0.25

// Um valor só conduz a cena; o passo do texto e o fechamento seguem o mesmo relógio.
export function useDrive(running: boolean, onFinish: () => void) {
  const progress = useRef(new Animated.Value(0)).current
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (!running) return
    let active = true
    let motion: Animated.CompositeAnimation | undefined
    const timers = [setTimeout(onFinish, DURATION_MS)]
    progress.setValue(0)
    setStep(0)
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!active) return
      if (still) return progress.setValue(STILL_PROGRESS)
      motion = Animated.timing(progress, { toValue: 1, duration: DURATION_MS, easing: Easing.linear, useNativeDriver: true })
      motion.start()
      STEPS.forEach((item, index) => { if (index) timers.push(setTimeout(() => setStep(index), timeAt(item.at))) })
    }).catch(() => undefined)
    return () => {
      active = false
      motion?.stop()
      timers.forEach(clearTimeout)
    }
  }, [running, onFinish, progress])

  return { progress, step: STEPS[step] }
}
