export const COMPETENCIAS_INSCRICAO = ["2026/2", "2027/1", "2027/2"] as const;
export type CompetenciaInscricao = (typeof COMPETENCIAS_INSCRICAO)[number];
export const COMPETENCIA_PADRAO: CompetenciaInscricao = "2026/2";

export type VinculoTipo = "mestrado" | "doutorado";
export type BolsistaAgencia = "CAPES" | "FAPERJ";
export type NaturezaDisciplina = "obrigatoria" | "eletiva" | "atividade";
export type TurnoDisciplina = "Manhã" | "Tarde" | "Tarde / Noite" | "Noite" | "Flexível";

export type FiltroNivelDisciplina = "todos" | VinculoTipo;
export type FiltroNaturezaDisciplina = "todas" | NaturezaDisciplina;
export type FiltroTurnoDisciplina = "todos" | "Manhã" | "Tarde" | "Noite";

export interface DisciplinaCatalogo {
  codigo: string;
  nome: string;
  competencia: CompetenciaInscricao;
  tipoSigla: string;
  grupo?: string;
  mestrado: NaturezaDisciplina | null;
  doutorado: NaturezaDisciplina | null;
  docente: string;
  turno: TurnoDisciplina;
  horario: string;
  diasHorarioCodigo?: string;
  sala: string;
  observacao?: string;
  /** Slots no formato `<dia>-<tempo>` (ex.: `2-T3`) para alerta de choque de horário. */
  temposUerj?: string[];
}

export interface DisciplinaSelecionada extends DisciplinaCatalogo {
  aproveitamento: boolean;
}

export interface FormularioInscricaoData {
  nomeCompleto: string;
  vinculo: VinculoTipo;
  matricula: string;
  telefone: string;
  bolsista: boolean;
  agencia?: BolsistaAgencia;
  email: string;
  orientadores: string;
  disciplinas: DisciplinaSelecionada[];
  dataDocumento: string;
  periodo: string;
}

export const MAX_DISCIPLINAS = 7;

export function formatarDataHoje(data = new Date()): string {
  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const ano = data.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

export function calcularPeriodoAtual(data = new Date()): string {
  const ano = data.getFullYear();
  const semestre = data.getMonth() < 6 ? 1 : 2;
  return `${ano}/${semestre}`;
}

export function formatarTelefone(valor: string): string {
  const digitos = valor.replace(/\D/g, "").slice(0, 11);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 7) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

export function rotuloNatureza(natureza: NaturezaDisciplina): string {
  switch (natureza) {
    case "obrigatoria":
      return "Obrigatória";
    case "eletiva":
      return "Eletiva";
    case "atividade":
      return "Atividade";
  }
}

export function atendeFiltroNivelNatureza(
  disc: DisciplinaCatalogo,
  nivel: FiltroNivelDisciplina,
  natureza: FiltroNaturezaDisciplina,
): boolean {
  if (nivel === "mestrado") {
    if (disc.mestrado === null) return false;
    return natureza === "todas" || disc.mestrado === natureza;
  }
  if (nivel === "doutorado") {
    if (disc.doutorado === null) return false;
    return natureza === "todas" || disc.doutorado === natureza;
  }
  // nivel === "todos"
  if (natureza === "todas") return true;
  return disc.mestrado === natureza || disc.doutorado === natureza;
}

export function atendeFiltroTurno(disc: DisciplinaCatalogo, turno: FiltroTurnoDisciplina): boolean {
  if (turno === "todos") return true;
  if (turno === "Manhã") return disc.turno === "Manhã";
  if (turno === "Tarde") return disc.turno === "Tarde" || disc.turno === "Tarde / Noite";
  return disc.turno === "Noite" || disc.turno === "Tarde / Noite";
}

export interface FiltrosCatalogoDisciplinas {
  competencia: CompetenciaInscricao;
  nivel?: FiltroNivelDisciplina;
  natureza?: FiltroNaturezaDisciplina;
  turno?: FiltroTurnoDisciplina;
  busca?: string;
}

export function filtrarDisciplinasCatalogo(
  catalogo: DisciplinaCatalogo[],
  filtros: FiltrosCatalogoDisciplinas,
): DisciplinaCatalogo[] {
  const nivel = filtros.nivel ?? "todos";
  const natureza = filtros.natureza ?? "todas";
  const turno = filtros.turno ?? "todos";
  const termo = (filtros.busca ?? "").trim().toLowerCase();

  return catalogo.filter((disc) => {
    if (disc.competencia !== filtros.competencia) return false;
    if (!atendeFiltroNivelNatureza(disc, nivel, natureza)) return false;
    if (!atendeFiltroTurno(disc, turno)) return false;
    if (!termo) return true;
    return (
      disc.nome.toLowerCase().includes(termo) ||
      disc.codigo.toLowerCase().includes(termo) ||
      disc.docente.toLowerCase().includes(termo) ||
      disc.sala.toLowerCase().includes(termo) ||
      (disc.diasHorarioCodigo?.toLowerCase().includes(termo) ?? false)
    );
  });
}

/**
 * Detecta choques de horário entre disciplinas selecionadas (ignorando aquelas marcadas
 * como aproveitamento de estudos, já cursadas anteriormente).
 */
export function detectarConflitosHorario(
  selecionadas: DisciplinaSelecionada[],
): Map<string, string[]> {
  const conflitos = new Map<string, string[]>();
  const ativas = selecionadas.filter((d) => !d.aproveitamento && d.temposUerj && d.temposUerj.length > 0);

  for (let i = 0; i < ativas.length; i++) {
    for (let j = i + 1; j < ativas.length; j++) {
      const a = ativas[i];
      const b = ativas[j];
      const sobrepoe = a.temposUerj!.some((slot) => b.temposUerj!.includes(slot));
      if (sobrepoe) {
        conflitos.set(a.codigo, [...(conflitos.get(a.codigo) ?? []), b.nome]);
        conflitos.set(b.codigo, [...(conflitos.get(b.codigo) ?? []), a.nome]);
      }
    }
  }
  return conflitos;
}
