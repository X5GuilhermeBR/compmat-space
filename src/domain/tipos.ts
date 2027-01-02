export const TURNOS = ["manha", "tarde", "noite"] as const;
export type Turno = (typeof TURNOS)[number];

export const TURNO_INFO: Record<
  Turno,
  { rotulo: string; inicio: number; fim: number; horario: string }
> = {
  manha: { rotulo: "Manhã", inicio: 8 * 60, fim: 12 * 60, horario: "08h – 12h" },
  tarde: { rotulo: "Tarde", inicio: 12 * 60, fim: 18 * 60, horario: "12h – 18h" },
  noite: { rotulo: "Noite", inicio: 18 * 60, fim: 22 * 60, horario: "18h – 22h" },
};

export const NIVEIS = ["mestrado", "doutorado"] as const;
export type Nivel = (typeof NIVEIS)[number];

export const NIVEL_ROTULO: Record<Nivel, string> = {
  mestrado: "Mestrado",
  doutorado: "Doutorado",
};

/** 0 = domingo … 6 = sábado, igual a Date#getUTCDay. */
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const DIA_SEMANA_CURTO: Record<DiaSemana, string> = {
  0: "Dom",
  1: "Seg",
  2: "Ter",
  3: "Qua",
  4: "Qui",
  5: "Sex",
  6: "Sáb",
};

/** Datas sempre no formato YYYY-MM-DD, no fuso da sala. */
export type DataISO = string;

export type Regra =
  | { modo: "unico"; data: DataISO }
  | { modo: "avulsas"; datas: DataISO[] }
  | { modo: "periodo"; inicio: DataISO; fim: DataISO }
  | { modo: "semana"; inicio: DataISO; fim: DataISO; diasSemana: DiaSemana[] }
  | { modo: "intervalo"; inicio: DataISO; fim: DataISO; intervalo: number };

export type ModoRegra = Regra["modo"];

export const MODO_ROTULO: Record<ModoRegra, string> = {
  unico: "Dia único",
  avulsas: "Datas avulsas",
  periodo: "Período",
  semana: "Dias da semana",
  intervalo: "A cada N dias",
};

export interface Reserva {
  id: string;
  semestre: string;
  baia: number;
  nomeDiscente: string;
  nivel: Nivel;
  orientador?: string;
  /** Só vem preenchido para o próprio discente ou para admin. */
  emailDiscente?: string;
  /** Foto da conta Google do discente, quando houver. Não é gravada na reserva: vem do cadastro. */
  fotoDiscente?: string;
  criadoPor?: string;
  turnos: Turno[];
  regra: Regra;
  excecoes: DataISO[];
  status: "ativa" | "cancelada";
  criadoEm: string;
  atualizadoEm: string;
}

export interface Usuario {
  email: string;
  nome: string;
  habilitado: boolean;
  admin: boolean;
  /** Foto da conta Google (endereço https), quando houver. */
  foto?: string;
  /** Só na lista de gerenciar usuários (admin): quando se cadastrou e o último acesso, em ISO. */
  criadoEm?: string;
  ultimoAcesso?: string;
}

export interface Semestre {
  id: string;
  rotulo: string;
  inicio: DataISO;
  fim: DataISO;
  diasLetivos: DiaSemana[];
  feriados: { data: DataISO; descricao: string }[];
}

/** Aviso do mural da tela inicial (só texto). */
export interface Aviso {
  id: string;
  texto: string;
  /** Nome de quem publicou. */
  autor?: string;
  criadoEm: string;
}

/** Algo que a sala tem (galões de água, pacotes de café), contado pelo admin na planilha. */
export interface ItemEstoque {
  item: string;
  /** null quando a célula está vazia ou não é um número. */
  quantidade: number | null;
  observacao?: string;
  /** Preenchido quando um discente clica em "Avisar que acabou"; limpo quando o admin salva novas quantidades. */
  avisoFalta?: string;
}

/** O mural mostra no máximo 3 avisos, de até 280 caracteres. */
export const MAX_AVISOS = 3;
export const MAX_TEXTO_AVISO = 280;

/** Categorias pedagógicas do Calendário Acadêmico. */
export const TIPOS_EVENTO_ACADEMICO = ["prova", "entrega", "defesa", "prazo", "evento"] as const;
export type TipoEventoAcademico = (typeof TIPOS_EVENTO_ACADEMICO)[number];

export const TIPO_EVENTO_ROTULO: Record<TipoEventoAcademico, string> = {
  prova: "Prova / Avaliação",
  entrega: "Entrega de Trabalho",
  defesa: "Qualificação & Defesa",
  prazo: "Prazo Acadêmico",
  evento: "Seminário & Aula",
};

/** Marco pedagógico do semestre (prova, entrega de trabalho, qualificação/defesa, prazo ou seminário). */
export interface EventoAcademico {
  id: string;
  titulo: string;
  tipo: TipoEventoAcademico;
  data: DataISO;
  dataFim?: DataISO;
  disciplina?: string;
  descricao?: string;
  horario?: string;
  atualizadoEm?: string;
}

export interface DadosEventoAcademico {
  id?: string;
  titulo: string;
  tipo: TipoEventoAcademico;
  data: DataISO;
  dataFim?: DataISO;
  disciplina?: string;
  descricao?: string;
  horario?: string;
}

/** Anexo exibido em Menu do perfil → Anexos (PDF local, URL direta ou Google Drive). */
export interface Anexo {
  id: string;
  titulo: string;
  descricao?: string;
  url: string;
  categoria?: string;
  /** Data/hora ISO da última alteração (ou texto livre digitado na planilha). */
  atualizadoEm?: string;
}

/** Campos enviados pelo admin ao criar ou editar um anexo. */
export interface DadosAnexo {
  id?: string;
  titulo: string;
  descricao?: string;
  url: string;
  categoria?: string;
}
