// As quatro vistas da página, na mesma ordem. Lá a "lateral1" usa a foto lateral2 e vice-versa.
export const VIEWS = [
  { id: 'frente', label: 'Frente', photo: require('../../assets/truck-frente.jpg') as number },
  { id: 'lateral1', label: 'Lateral 1 (esquerda / motorista)', photo: require('../../assets/truck-lateral2.jpg') as number },
  { id: 'traseira', label: 'Traseira', photo: require('../../assets/truck-traseira.jpg') as number },
  { id: 'lateral2', label: 'Lateral 2 (direita)', photo: require('../../assets/truck-lateral1.jpg') as number },
] as const

export type ViewId = (typeof VIEWS)[number]['id']
