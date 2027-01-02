import { DOCUMENTOS } from "../config/documentos";
import { EVENTOS_ACADEMICOS_INICIAIS } from "../domain/calendarioAcademico";
import type {
  Anexo,
  Aviso,
  EventoAcademico,
  ItemEstoque,
  Nivel,
  Regra,
  Reserva,
  Turno,
  Usuario,
} from "../domain/tipos";

/** Pessoas e reservas fictícias de 2027/1 para a demonstração. */

export const ORIENTADORES = [
  "Prof.ª Helena Duarte",
  "Prof. Ricardo Alves",
  "Prof.ª Marina Costa",
  "Prof. Paulo Mendes",
  "Prof. André Rocha",
  "Prof.ª Lúcia Ferraz",
];

const SEMESTRE_TODO = { inicio: "2027-03-01", fim: "2027-07-31" };

interface Semente {
  nome: string;
  email: string;
  nivel: Nivel;
  baia: number;
  turnos: Turno[];
  regra: Regra;
  excecoes?: string[];
  semOrientador?: boolean;
}

const SEMENTES: Semente[] = [
  {
    nome: "Ana Souza",
    email: "ana.souza@gmail.com",
    nivel: "mestrado",
    baia: 1,
    turnos: ["manha", "tarde"],
    regra: { modo: "semana", ...SEMESTRE_TODO, diasSemana: [1, 2, 4] },
  },
  {
    nome: "Bruno Lima",
    email: "bruno.lima@gmail.com",
    nivel: "doutorado",
    baia: 1,
    turnos: ["noite"],
    regra: { modo: "semana", ...SEMESTRE_TODO, diasSemana: [2, 4] },
  },
  {
    nome: "Carla Mendes",
    email: "carla.mendes@gmail.com",
    nivel: "doutorado",
    baia: 2,
    turnos: ["manha"],
    regra: { modo: "periodo", ...SEMESTRE_TODO },
  },
  {
    nome: "Diego Ferreira",
    email: "diego.ferreira@gmail.com",
    nivel: "mestrado",
    baia: 2,
    turnos: ["tarde"],
    regra: { modo: "intervalo", ...SEMESTRE_TODO, intervalo: 2 },
  },
  {
    nome: "Eduarda Nunes",
    email: "eduarda.nunes@gmail.com",
    nivel: "doutorado",
    baia: 3,
    turnos: ["manha", "tarde", "noite"],
    regra: { modo: "semana", ...SEMESTRE_TODO, diasSemana: [1, 3, 5] },
  },
  {
    nome: "Felipe Araújo",
    email: "felipe.araujo@gmail.com",
    nivel: "mestrado",
    baia: 3,
    turnos: ["manha", "tarde"],
    regra: { modo: "semana", ...SEMESTRE_TODO, diasSemana: [2, 4] },
  },
  {
    nome: "Gabriela Rocha",
    email: "gabriela.rocha@gmail.com",
    nivel: "mestrado",
    baia: 4,
    turnos: ["tarde"],
    regra: { modo: "periodo", ...SEMESTRE_TODO },
    semOrientador: true,
  },
  {
    nome: "Henrique Castro",
    email: "henrique.castro@gmail.com",
    nivel: "doutorado",
    baia: 5,
    turnos: ["manha"],
    regra: { modo: "periodo", inicio: "2027-03-01", fim: "2027-04-30" },
  },
  {
    nome: "Isabela Martins",
    email: "isabela.martins@gmail.com",
    nivel: "mestrado",
    baia: 5,
    turnos: ["manha"],
    regra: { modo: "periodo", inicio: "2027-05-03", fim: "2027-07-31" },
  },
  {
    nome: "João Pedro Silva",
    email: "joao.silva@gmail.com",
    nivel: "doutorado",
    baia: 6,
    turnos: ["manha", "tarde"],
    regra: { modo: "periodo", ...SEMESTRE_TODO },
  },
  {
    nome: "Larissa Gomes",
    email: "larissa.gomes@gmail.com",
    nivel: "mestrado",
    baia: 7,
    turnos: ["tarde", "noite"],
    regra: { modo: "semana", ...SEMESTRE_TODO, diasSemana: [1, 3] },
  },
  {
    nome: "Marcos Vieira",
    email: "marcos.vieira@gmail.com",
    nivel: "doutorado",
    baia: 8,
    turnos: ["manha"],
    regra: { modo: "intervalo", ...SEMESTRE_TODO, intervalo: 3 },
  },
  {
    nome: "Natália Barros",
    email: "natalia.barros@gmail.com",
    nivel: "doutorado",
    baia: 9,
    turnos: ["manha", "tarde"],
    regra: { modo: "periodo", ...SEMESTRE_TODO },
  },
  {
    nome: "Otávio Ribeiro",
    email: "otavio.ribeiro@gmail.com",
    nivel: "mestrado",
    baia: 10,
    turnos: ["tarde"],
    regra: {
      modo: "avulsas",
      datas: [
        "2027-03-02",
        "2027-03-09",
        "2027-03-16",
        "2027-03-17",
        "2027-04-06",
        "2027-05-11",
        "2027-06-15",
      ],
    },
  },
  {
    nome: "Paula Teixeira",
    email: "paula.teixeira@gmail.com",
    nivel: "mestrado",
    baia: 11,
    turnos: ["manha"],
    regra: { modo: "semana", ...SEMESTRE_TODO, diasSemana: [2, 3, 4] },
  },
  {
    nome: "Rafael Moreira",
    email: "rafael.moreira@gmail.com",
    nivel: "doutorado",
    baia: 12,
    turnos: ["manha", "tarde"],
    regra: { modo: "periodo", ...SEMESTRE_TODO },
    excecoes: ["2027-04-12", "2027-04-13", "2027-04-14", "2027-04-15", "2027-04-16"],
  },
  {
    nome: "Sofia Cardoso",
    email: "sofia.cardoso@gmail.com",
    nivel: "mestrado",
    baia: 14,
    turnos: ["tarde"],
    regra: { modo: "unico", data: "2027-03-03" },
    semOrientador: true,
  },
  {
    nome: "Tiago Fernandes",
    email: "tiago.fernandes@gmail.com",
    nivel: "doutorado",
    baia: 15,
    turnos: ["manha", "tarde"],
    regra: { modo: "semana", ...SEMESTRE_TODO, diasSemana: [1, 2, 3, 4] },
  },
  {
    nome: "Vitória Lopes",
    email: "vitoria.lopes@gmail.com",
    nivel: "mestrado",
    baia: 17,
    turnos: ["noite"],
    regra: { modo: "periodo", ...SEMESTRE_TODO },
  },
  {
    nome: "Lucas Almeida",
    email: "lucas.almeida@gmail.com",
    nivel: "doutorado",
    baia: 18,
    turnos: ["manha"],
    regra: { modo: "periodo", ...SEMESTRE_TODO },
  },
  {
    nome: "Beatriz Santos",
    email: "beatriz.santos@gmail.com",
    nivel: "mestrado",
    baia: 19,
    turnos: ["tarde"],
    regra: { modo: "intervalo", ...SEMESTRE_TODO, intervalo: 2 },
  },
  {
    nome: "Mateus Correia",
    email: "mateus.correia@gmail.com",
    nivel: "doutorado",
    baia: 20,
    turnos: ["manha", "tarde"],
    regra: { modo: "semana", ...SEMESTRE_TODO, diasSemana: [1, 5] },
  },
];

export const ADMINS_DEMO: Usuario[] = [
  { email: "coordenacao.ppg@gmail.com", nome: "Coordenação do PPG", habilitado: true, admin: true },
  { email: "secretaria.ppg@gmail.com", nome: "Secretaria do PPG", habilitado: true, admin: true },
];

export const PENDENTES_DEMO: Usuario[] = [
  { email: "novo.discente@gmail.com", nome: "Novo Discente", habilitado: false, admin: false },
  { email: "renata.prado@gmail.com", nome: "Renata Prado", habilitado: false, admin: false },
  { email: "caio.batista@gmail.com", nome: "Caio Batista", habilitado: false, admin: false },
];

/** Discentes liberados sem reserva, para testar a primeira reserva. */
const SEM_RESERVA: Usuario[] = [
  { email: "julia.campos@gmail.com", nome: "Júlia Campos", habilitado: true, admin: false },
  { email: "pedro.henrique@gmail.com", nome: "Pedro Henrique", habilitado: true, admin: false },
];

export function dadosIniciais(): {
  usuarios: Usuario[];
  reservas: Reserva[];
  avisos: Aviso[];
  estoque: ItemEstoque[];
  anexos: Anexo[];
  calendario: EventoAcademico[];
} {
  const criadoEm = "2027-02-20T12:00:00.000Z";
  const reservas: Reserva[] = SEMENTES.map((s, i) => ({
    id: `r_demo_${String(i + 1).padStart(2, "0")}`,
    semestre: "2027-1",
    baia: s.baia,
    nomeDiscente: s.nome,
    nivel: s.nivel,
    orientador: s.semOrientador ? undefined : ORIENTADORES[i % ORIENTADORES.length],
    emailDiscente: s.email,
    criadoPor: s.email,
    turnos: s.turnos,
    regra: s.regra,
    excecoes: s.excecoes ?? [],
    status: "ativa",
    criadoEm,
    atualizadoEm: criadoEm,
  }));
  const discentes: Usuario[] = SEMENTES.map((s) => ({
    email: s.email,
    nome: s.nome,
    habilitado: true,
    admin: false,
  }));
  const avisos: Aviso[] = [
    {
      id: "a_demo_1",
      texto:
        "Bem-vindos ao COMPMAT Space! Reserve sua mesa para o semestre e, se desistir de algum dia, cancele para liberar o lugar.",
      autor: "Coordenação do PPG",
      criadoEm,
    },
    {
      id: "a_demo_2",
      texto: "A sala 6145 fica fechada para limpeza na sexta, 19/03, das 8h às 10h.",
      autor: "Secretaria do PPG",
      criadoEm: "2027-02-21T12:00:00.000Z",
    },
  ];
  return {
    usuarios: [...ADMINS_DEMO, ...discentes, ...SEM_RESERVA, ...PENDENTES_DEMO],
    reservas,
    avisos,
    estoque: estoqueInicial(),
    anexos: anexosIniciais(),
    calendario: eventosAcademicosIniciais(),
  };
}

/** Marcos pedagógicos iniciais de 2027/1. */
export function eventosAcademicosIniciais(): EventoAcademico[] {
  return EVENTOS_ACADEMICOS_INICIAIS.map((e) => ({ ...e, atualizadoEm: "2027-02-20T12:00:00.000Z" }));
}

/** Mesma linha com que a aba `anexos` nasce na planilha. */
export function anexosIniciais(): Anexo[] {
  return DOCUMENTOS.map((d) => ({ ...d, atualizadoEm: "2026-12-25T00:00:00.000Z" }));
}

/** Mesmas linhas com que a aba `estoque` nasce na planilha, com números de demonstração. */
export function estoqueInicial(): ItemEstoque[] {
  return [
    { item: "Galões de água", quantidade: 3 },
    { item: "Pacotes de café", quantidade: 1, observacao: "Mais café chega na segunda." },
  ];
}

/** Contas sugeridas na tela de login simulada. */
export const CONTAS_DEMO = [
  { email: "ana.souza@gmail.com", papel: "Discente com reserva" },
  { email: "julia.campos@gmail.com", papel: "Discente sem reserva" },
  { email: "coordenacao.ppg@gmail.com", papel: "Administrador" },
  { email: "novo.discente@gmail.com", papel: "Acesso pendente" },
];
