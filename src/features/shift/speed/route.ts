// Geometria da rota vista de cima. "s" é a distância percorrida no chão, crescendo para o alto da tela.
export const DURATION_MS = 7000
export const TRAVEL = 900 // quanto o caminhão anda nos 7 s

export const SIGNS = [
  { limit: '80', s: 250, side: 1 },
  { limit: '50', s: 560, side: -1 },
] as const

export const STEPS = [
  { at: 0, label: '01   LIMITE', text: 'Limite de 80 km/h.' },
  { at: 330, label: '02   LIMITE', text: 'Limite de 50 km/h.' },
  { at: 640, label: '03   SEGURANÇA', text: 'Vamos com segurança.' },
]

const smooth = (from: number, to: number, value: number) => {
  const u = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return u * u * (3 - 2 * u)
}

// Desvio lateral da linha em relação ao centro: sai reta, abre uma curva para a esquerda, outra para a direita e volta.
export function bend(s: number) {
  return -36 * smooth(60, 260, s) + 72 * smooth(330, 570, s) - 36 * smooth(660, 850, s)
}

// Inclinação do caminhão em graus, pela linha um pouco à frente e um pouco atrás. Positivo vira para a direita.
export function heading(s: number) {
  return (Math.atan2(bend(s + 40) - bend(s - 40), 80) * 180) / Math.PI
}

// Amostras para o Animated interpolar na thread nativa: o mesmo progresso move o chão, o caminhão e a curva.
export function samples(count = 40) {
  const progress = Array.from({ length: count + 1 }, (_, i) => i / count)
  return {
    progress,
    x: progress.map((p) => bend(p * TRAVEL)),
    angle: progress.map((p) => `${heading(p * TRAVEL).toFixed(2)}deg`),
  }
}

// Instante em que o caminhão chega a um ponto da rota (velocidade constante).
export const timeAt = (s: number) => (s / TRAVEL) * DURATION_MS
