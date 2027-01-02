import type { PedidoReserva } from "../domain/regras";
import type {
  Anexo,
  Aviso,
  DadosAnexo,
  DadosEventoAcademico,
  DataISO,
  EventoAcademico,
  ItemEstoque,
  Reserva,
  Usuario,
} from "../domain/tipos";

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
  /** Avisos do mural, do mais novo para o mais antigo (no máximo 3). */
  avisos(): Promise<Aviso[]>;
  /** Publica no mural. Só admin, e só se houver menos de 3. */
  publicarAviso(texto: string): Promise<Aviso>;
  /** Tira do mural e devolve o que sobrou. Só admin. */
  apagarAviso(id: string): Promise<Aviso[]>;
  /** O que tem na sala agora (água, café...). O admin atualiza na planilha. */
  estoque(): Promise<ItemEstoque[]>;
  /** Troca a lista inteira e devolve como ficou. Só admin. */
  salvarEstoque(itens: ItemEstoque[]): Promise<ItemEstoque[]>;
  /** Sinaliza rapidamente que um item (ex.: água ou café) acabou na sala. Qualquer usuário habilitado. */
  avisarEstoque(item: string): Promise<ItemEstoque[]>;
  /** Marcos pedagógicos do semestre (provas, entregas, qualificações/defesas, prazos e seminários). */
  eventosAcademicos(): Promise<EventoAcademico[]>;
  /** Cria ou edita um item do calendário acadêmico. Só admin. */
  salvarEventoAcademico(evento: DadosEventoAcademico): Promise<EventoAcademico>;
  /** Remove um item do calendário acadêmico e devolve os restantes. Só admin. */
  apagarEventoAcademico(id: string): Promise<EventoAcademico[]>;
  /** Anexos (PDFs e links) guardados na aba `anexos` da planilha. */
  anexos(): Promise<Anexo[]>;
  /** Cria (sem `id`) ou edita (com `id`) um anexo. Só admin. */
  salvarAnexo(anexo: DadosAnexo): Promise<Anexo>;
  /** Remove um anexo pelo `id` e devolve os que sobraram. Só admin. */
  apagarAnexo(id: string): Promise<Anexo[]>;
  /** Lista fechada de orientadores. Vazia quando a coordenação ainda não cadastrou nenhum (campo livre). */
  orientadores(): Promise<string[]>;
  reservar(pedido: PedidoReserva): Promise<ResultadoReserva>;
  cancelar(id: string, datas?: DataISO[]): Promise<Reserva>;
}

/** Disparado em `window` quando o login do Google expira no meio do uso; a página volta ao login. */
export const EVENTO_SESSAO_EXPIRADA = "compmat:sessao-expirada";
