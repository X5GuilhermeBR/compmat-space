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
  /** Slots opcionais no formato `<dia>-<tempo>`; quando omitido, derivado de `diasHorarioCodigo`. */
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

const ORDEM_TEMPOS_UERJ = [
  "M1",
  "M2",
  "M3",
  "M4",
  "M5",
  "M6",
  "T1",
  "T2",
  "T3",
  "T4",
  "T5",
  "T6",
  "N1",
  "N2",
  "N3",
  "N4",
  "N5",
  "N6",
] as const;

/**
 * Converte códigos de horário UERJ (ex.: `"2ª e 4ª T3-T4"`, `"5ª T5-N2"`)
 * na lista individual de slots `<dia>-<tempo>` para verificação de choques.
 */
export function extrairTemposUerj(diasHorarioCodigo?: string): string[] {
  if (!diasHorarioCodigo) return [];
  const dias = Array.from(diasHorarioCodigo.matchAll(/([2-7])ª/g), (m) => m[1]);
  const intervalo = diasHorarioCodigo.match(/\b([MTN][1-6])(?:\s*-\s*([MTN][1-6]))?\b/i);
  if (dias.length === 0 || !intervalo) return [];

  const inicio = intervalo[1].toUpperCase() as (typeof ORDEM_TEMPOS_UERJ)[number];
  const fim = (intervalo[2] ?? intervalo[1]).toUpperCase() as (typeof ORDEM_TEMPOS_UERJ)[number];
  const idxIni = ORDEM_TEMPOS_UERJ.indexOf(inicio);
  const idxFim = ORDEM_TEMPOS_UERJ.indexOf(fim);
  if (idxIni < 0 || idxFim < idxIni) return [];

  const tempos = ORDEM_TEMPOS_UERJ.slice(idxIni, idxFim + 1);
  const slots: string[] = [];
  for (const dia of dias) {
    for (const tempo of tempos) {
      slots.push(`${dia}-${tempo}`);
    }
  }
  return slots;
}

export function formatarDataHoje(data: Date): string {
  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const ano = data.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

export function calcularPeriodoAtual(data: Date): string {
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

function slotsDisciplina(disc: DisciplinaCatalogo): string[] {
  return disc.temposUerj ?? extrairTemposUerj(disc.diasHorarioCodigo);
}

/**
 * Detecta choques de horário entre disciplinas selecionadas (ignorando aquelas marcadas
 * como aproveitamento de estudos, já cursadas anteriormente).
 */
export function detectarConflitosHorario(selecionadas: DisciplinaSelecionada[]): Map<string, string[]> {
  const conflitos = new Map<string, string[]>();
  const ativas = selecionadas
    .filter((d) => !d.aproveitamento)
    .map((d) => ({ disc: d, slots: slotsDisciplina(d) }))
    .filter((item) => item.slots.length > 0);

  for (let i = 0; i < ativas.length; i++) {
    for (let j = i + 1; j < ativas.length; j++) {
      const a = ativas[i];
      const b = ativas[j];
      const sobrepoe = a.slots.some((slot) => b.slots.includes(slot));
      if (sobrepoe) {
        conflitos.set(a.disc.codigo, [...(conflitos.get(a.disc.codigo) ?? []), b.disc.nome]);
        conflitos.set(b.disc.codigo, [...(conflitos.get(b.disc.codigo) ?? []), a.disc.nome]);
      }
    }
  }
  return conflitos;
}
