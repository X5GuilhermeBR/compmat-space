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
  /** Onde fica escrito "Corredor", dentro da sala, junto à parede da esquerda. */
  rotuloCorredor: { x: number; y: number };
  entrada: { x: number; y: number; altura: number };
  impressora: { x: number; y: number; largura: number; altura: number };
  /** Mesa de uso comum (almoço), só para sinalizar na planta. Não é reservável. */
  mesaCentral: { x: number; y: number; largura: number; altura: number; lugares: number };
  /** Divisórias entre fileiras de baias encostadas pelas costas. */
  divisorias: { x1: number; x2: number; y: number }[];
  baias: BaiaLayout[];
}

const L = 132;
const A = 70;

/**
 * Espaço padrão da planta, o mesmo em todo lugar: entre as baias e as quatro paredes, entre uma baia e a
 * vizinha na mesma fileira e entre a baia e a divisória das fileiras costas com costas.
 */
const MARGEM = 10;
/** Espessura da divisória entre fileiras costas com costas. */
export const ESPESSURA_DIVISORIA = 2;
/** Distância de uma baia para a seguinte na mesma fileira. */
const PASSO = L + MARGEM;
/** A fileira de baixo (17–21) é a mais longa: ela define a largura da sala. */
const MAIOR_FILEIRA = 5;

/** Vão entre duas fileiras costas com costas: a margem, a divisória e a margem de novo. */
const COSTAS = MARGEM + ESPESSURA_DIVISORIA + MARGEM;
/** Posição vertical de cada fileira, a partir do topo interno da sala. */
const ILHA1 = 210;
const ILHA2 = ILHA1 + 2 * A + COSTAS + 68;
const LINHA = {
  topo: 0,
  ilha1: ILHA1,
  ilha1Costas: ILHA1 + A + COSTAS,
  ilha2: ILHA2,
  ilha2Costas: ILHA2 + A + COSTAS,
  fundo: ILHA2 + 2 * A + COSTAS + 42,
};
const ALTURA_MESA = 70;

const SALA_X = 88;
const SALA_Y = 20;
const SALA = {
  x: SALA_X,
  y: SALA_Y,
  largura: MARGEM + (MAIOR_FILEIRA - 1) * PASSO + L + MARGEM,
  altura: MARGEM + LINHA.fundo + A + MARGEM,
};
/** Borda direita de todas as fileiras: as baias ficam alinhadas à parede da direita. */
const DIREITA = SALA.x + SALA.largura - MARGEM;
const topo = (linha: number) => SALA.y + MARGEM + linha;

function inicioDaFileira(quantidade: number) {
  return DIREITA - ((quantidade - 1) * PASSO + L);
}

/** `vagasAntes`: posições ocupadas por algo fixo antes da primeira baia (a impressora, na fileira 1–2). */
function fileira(numeros: number[], linha: number, vagasAntes = 0): BaiaLayout[] {
  const x0 = inicioDaFileira(numeros.length + vagasAntes) + vagasAntes * PASSO;
  return numeros.map((numero, i) => ({ numero, x: x0 + i * PASSO, y: topo(linha), largura: L, altura: A }));
}

/** Divisória entre duas fileiras costas com costas, no meio do vão entre elas. */
function divisoria(quantidade: number, linhaDeCima: number) {
  return { x1: inicioDaFileira(quantidade) - 6, x2: DIREITA + 6, y: topo(linhaDeCima) + A + COSTAS / 2 };
}

/**
 * Transcrição do desenho à mão: entrada no canto superior esquerdo, vinda do corredor,
 * impressora ocupando a vaga logo antes da baia 1, ilhas 3–5/6–8 e 9–12/13–16 costas com costas,
 * e 17–21 na parede de baixo, com a 17 junto à parede da esquerda.
 * Todas as fileiras terminam alinhadas à parede da direita.
 */
export const PLANTA: Planta = {
  largura: SALA.x + SALA.largura + 20,
  altura: SALA.y + SALA.altura + 20,
  sala: SALA,
  rotuloCorredor: { x: SALA.x + 30, y: SALA.y + SALA.altura / 2 + 20 },
  entrada: { x: SALA.x, y: SALA.y + 20, altura: 90 },
  impressora: { x: inicioDaFileira(3), y: topo(LINHA.topo), largura: L, altura: A },
  // Entre a fileira de cima e a ilha 3–5, na largura das colunas da impressora e da baia 1 (ou das baias 3 e 4).
  mesaCentral: {
    x: inicioDaFileira(3),
    y: topo((LINHA.topo + A + LINHA.ilha1 - ALTURA_MESA) / 2),
    largura: PASSO + L,
    altura: ALTURA_MESA,
    lugares: 6,
  },
  divisorias: [divisoria(3, LINHA.ilha1), divisoria(4, LINHA.ilha2)],
  baias: [
    ...fileira([1, 2], LINHA.topo, 1),
    ...fileira([3, 4, 5], LINHA.ilha1),
    ...fileira([6, 7, 8], LINHA.ilha1Costas),
    ...fileira([9, 10, 11, 12], LINHA.ilha2),
    ...fileira([13, 14, 15, 16], LINHA.ilha2Costas),
    ...fileira([17, 18, 19, 20, 21], LINHA.fundo),
  ],
};

export const TOTAL_BAIAS = PLANTA.baias.length;
export const NUMEROS_BAIAS = PLANTA.baias.map((b) => b.numero).sort((a, b) => a - b);
