export const CURVA_SUAVE = [0.22, 1, 0.36, 1] as const;

export const TRANSICAO_SECAO = {
  duration: 0.22,
  ease: CURVA_SUAVE,
} as const;
