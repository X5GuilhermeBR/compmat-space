export interface BaiaLayout {
  numero: number;
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface Planta {
  largura: number;
  altura: number;
  sala: { x: number; y: number; largura: number; altura: number };
  corredor: { x: number; y: number; largura: number; altura: number };
  entrada: { x: number; y: number; altura: number };
  impressora: { x: number; y: number; largura: number; altura: number };
  /** Divisórias entre fileiras de baias encostadas pelas costas. */
  divisorias: { x1: number; x2: number; y: number }[];
  baias: BaiaLayout[];
}

const L = 132;
const A = 78;

function fileira(numeros: number[], x0: number, y: number, passo = 150): BaiaLayout[] {
  return numeros.map((numero, i) => ({ numero, x: x0 + i * passo, y, largura: L, altura: A }));
}

/**
 * Transcrição do desenho à mão: corredor à esquerda, entrada no canto superior esquerdo,
 * impressora antes da baia 1, ilhas 3–5/6–8 e 9–12/13–16 costas com costas, e 17–21 na parede de baixo.
 */
export const PLANTA: Planta = {
  largura: 940,
  altura: 760,
  sala: { x: 110, y: 20, largura: 810, altura: 720 },
  corredor: { x: 20, y: 20, largura: 80, altura: 720 },
  entrada: { x: 110, y: 40, altura: 90 },
  impressora: { x: 200, y: 50, largura: 120, altura: 56 },
  divisorias: [
    { x1: 222, x2: 666, y: 296 },
    { x1: 182, x2: 776, y: 528 },
  ],
  baias: [
    ...fileira([1, 2], 400, 40, 190),
    ...fileira([3, 4, 5], 228, 214),
    ...fileira([6, 7, 8], 228, 300),
    ...fileira([9, 10, 11, 12], 188, 446),
    ...fileira([13, 14, 15, 16], 188, 532),
    ...fileira([17, 18, 19, 20, 21], 148, 652),
  ],
};

export const TOTAL_BAIAS = PLANTA.baias.length;
export const NUMEROS_BAIAS = PLANTA.baias.map((b) => b.numero).sort((a, b) => a - b);
