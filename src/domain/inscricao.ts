export type VinculoTipo = "mestrado" | "doutorado";
export type BolsistaAgencia = "CAPES" | "FAPERJ";

export interface DisciplinaCatalogo {
  codigo: string;
  nome: string;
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
  return `${ano}.${semestre}`;
}

export function formatarTelefone(valor: string): string {
  const digitos = valor.replace(/\D/g, "").slice(0, 11);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 7) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}