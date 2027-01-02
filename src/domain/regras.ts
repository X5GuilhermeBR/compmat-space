import { NUMEROS_BAIAS } from "../config/planta";
import {
  conflitos as buscarConflitos,
  baiaDoDiscente,
  datasDaReserva,
  datasFuturas,
  expandirRegra,
  reservasAtivasDe,
  type Conflito,
} from "./reservas";
import {
  NIVEIS,
  type DataISO,
  type Nivel,
  type Regra,
  type Reserva,
  type Semestre,
  type Turno,
  type Usuario,
} from "./tipos";

export interface PedidoReserva {
  emailDiscente: string;
  nomeDiscente: string;
  nivel: Nivel;
  orientador?: string;
  baia: number;
  turnos: Turno[];
  regra: Regra;
  /** Grava só as datas livres quando parte delas está ocupada. */
  aceitarParcial: boolean;
}

export type CodigoErro =
  | "nao-habilitado"
  | "sem-permissao"
  | "discente-inexistente"
  | "dados-invalidos"
  | "sem-datas"
  | "outra-baia"
  | "limite-reservas"
  | "limite-avisos"
  | "conflito";

/** Quantas reservas com dias pela frente cada discente pode ter ao mesmo tempo. Administradores não têm limite. */
export const MAX_RESERVAS_ATIVAS = 2;

export const MENSAGEM_LIMITE = `Você já tem ${MAX_RESERVAS_ATIVAS} reservas ativas, o máximo por pessoa. Cancele uma em Minhas reservas para fazer outra.`;

export class ErroRegra extends Error {
  constructor(
    public codigo: CodigoErro,
    mensagem: string,
    public conflitos: Conflito[] = [],
  ) {
    super(mensagem);
  }
}

interface Contexto {
  autor: Usuario;
  usuarios: Usuario[];
  reservas: Reserva[];
  semestre: Semestre;
  hoje: DataISO;
}

export interface PlanoReserva {
  /** Datas que a reserva vai ocupar. */
  datas: DataISO[];
  /** Datas da regra que ficaram de fora por estarem ocupadas. */
  ocupadas: DataISO[];
  conflitos: Conflito[];
  /** Tudo da regra que não será ocupado (passado ou conflito), gravado como exceção. */
  excecoes: DataISO[];
}

/**
 * As regras de negócio da reserva, as mesmas que o Apps Script aplica na Fase 2.
 * Lança ErroRegra quando o pedido não pode ser gravado.
 */
export function planejarReserva(pedido: PedidoReserva, ctx: Contexto): PlanoReserva {
  const { autor, usuarios, reservas, semestre, hoje } = ctx;

  if (!autor.habilitado) throw new ErroRegra("nao-habilitado", "Seu acesso ainda não foi liberado.");
  if (pedido.emailDiscente !== autor.email && !autor.admin) {
    throw new ErroRegra("sem-permissao", "Só administradores reservam para outra pessoa.");
  }
  const discente = usuarios.find((u) => u.email === pedido.emailDiscente);
  if (!discente?.habilitado) {
    throw new ErroRegra(
      "discente-inexistente",
      "Só é possível reservar para usuários cadastrados e liberados.",
    );
  }
  if (!pedido.nomeDiscente.trim()) throw new ErroRegra("dados-invalidos", "Informe o nome do discente.");
  if (!NIVEIS.includes(pedido.nivel))
    throw new ErroRegra("dados-invalidos", "Informe se é mestrado ou doutorado.");
  if (!NUMEROS_BAIAS.includes(pedido.baia)) throw new ErroRegra("dados-invalidos", "Mesa inexistente.");
  if (!pedido.turnos.length) throw new ErroRegra("dados-invalidos", "Escolha pelo menos um turno.");

  const daRegra = expandirRegra(pedido.regra, semestre);
  const futuras = daRegra.filter((d) => d >= hoje);
  if (!futuras.length)
    throw new ErroRegra("sem-datas", "Essa regra não tem nenhum dia letivo a partir de hoje.");

  if (
    !autor.admin &&
    reservasAtivasDe(reservas, pedido.emailDiscente, semestre, hoje).length >= MAX_RESERVAS_ATIVAS
  ) {
    throw new ErroRegra("limite-reservas", MENSAGEM_LIMITE);
  }

  const baiaAtual = baiaDoDiscente(reservas, pedido.emailDiscente, semestre, hoje);
  if (baiaAtual !== null && baiaAtual !== pedido.baia) {
    const quem = pedido.emailDiscente === autor.email ? "Você já usa" : `${discente.nome} já usa`;
    throw new ErroRegra(
      "outra-baia",
      `${quem} a mesa ${baiaAtual} neste semestre. Cada discente usa uma única mesa.`,
    );
  }

  const lista = buscarConflitos(
    { baia: pedido.baia, turnos: pedido.turnos, datas: futuras },
    reservas,
    semestre,
  );
  const ocupadasSet = new Set(lista.map((c) => c.data));
  const datas = futuras.filter((d) => !ocupadasSet.has(d));
  const ocupadas = [...ocupadasSet].sort();

  if (!datas.length)
    throw new ErroRegra("conflito", "Todas as datas escolhidas já estão ocupadas nessa mesa.", lista);
  if (ocupadas.length && !pedido.aceitarParcial) {
    throw new ErroRegra(
      "conflito",
      `${ocupadas.length} ${ocupadas.length === 1 ? "data já está ocupada" : "datas já estão ocupadas"}.`,
      lista,
    );
  }

  const livres = new Set(datas);
  return { datas, ocupadas, conflitos: lista, excecoes: daRegra.filter((d) => !livres.has(d)) };
}

export function podeGerenciar(autor: Usuario, reserva: Reserva): boolean {
  return autor.habilitado && (autor.admin || reserva.emailDiscente === autor.email);
}

/**
 * Cancela a reserva inteira (sem `datas`) ou só os dias informados. Dias passados nunca saem.
 * Devolve a reserva atualizada.
 */
export function cancelarReserva(
  reserva: Reserva,
  autor: Usuario,
  semestre: Semestre,
  hoje: DataISO,
  datas?: DataISO[],
): Reserva {
  if (!podeGerenciar(autor, reserva))
    throw new ErroRegra("sem-permissao", "Você só pode cancelar as suas reservas.");

  const futuras = datasFuturas(reserva, semestre, hoje);
  const alvo = datas ? datas.filter((d) => futuras.includes(d)) : futuras;
  if (!alvo.length) throw new ErroRegra("sem-datas", "Não há dias futuros para cancelar.");

  const atualizada: Reserva = {
    ...reserva,
    excecoes: [...new Set([...reserva.excecoes, ...alvo])].sort(),
    atualizadoEm: new Date().toISOString(),
  };
  if (!datasDaReserva(atualizada, semestre).length) atualizada.status = "cancelada";
  return atualizada;
}

/** O que cada perfil pode ver: e-mail só o próprio, ou tudo para admin. */
export function filtrarPrivacidade(reservas: Reserva[], leitor: Usuario): Reserva[] {
  if (leitor.admin) return reservas;
  return reservas.map((r) =>
    r.emailDiscente === leitor.email ? r : { ...r, emailDiscente: undefined, criadoPor: undefined },
  );
}
