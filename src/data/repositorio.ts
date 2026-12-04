import type { PedidoReserva } from "../domain/regras";
import type { DataISO, Reserva, Usuario } from "../domain/tipos";

export interface ResultadoReserva {
  reserva: Reserva;
  /** Datas que ficaram de fora por já estarem ocupadas. */
  ocupadas: DataISO[];
}

/**
 * O contrato entre a página e a fonte de dados: o MockRepositorio (navegador) ou o
 * AppsScriptRepositorio (planilha), escolhido por VITE_MODO_DADOS, sem mudar as telas.
 */
export interface Repositorio {
  sessaoAtual(): Promise<Usuario | null>;
  /** No modo apps-script recebe o ID token do "Entrar com Google"; no mock, o e-mail escolhido. */
  entrar(credencial: string, nome?: string): Promise<Usuario>;
  sair(): Promise<void>;
  ocupacao(): Promise<Reserva[]>;
  /** Usuários liberados, para o admin escolher em "Reservar para". */
  usuariosHabilitados(): Promise<Usuario[]>;
  /** Todos os cadastrados, pendentes primeiro. Só admin. */
  todosUsuarios(): Promise<Usuario[]>;
  /** Libera ou bloqueia o acesso de alguém. Só admin, e nunca a própria conta. */
  definirHabilitado(email: string, habilitado: boolean): Promise<Usuario>;
  /** Lista fechada de orientadores. Vazia quando a coordenação ainda não cadastrou nenhum (campo livre). */
  orientadores(): Promise<string[]>;
  reservar(pedido: PedidoReserva): Promise<ResultadoReserva>;
  cancelar(id: string, datas?: DataISO[]): Promise<Reserva>;
}

/** Disparado em `window` quando o login do Google expira no meio do uso; a página volta ao login. */
export const EVENTO_SESSAO_EXPIRADA = "mapa-baias:sessao-expirada";
