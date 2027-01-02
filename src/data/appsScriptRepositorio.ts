import { ErroRegra, type CodigoErro, type PedidoReserva } from "../domain/regras";
import type { Conflito } from "../domain/reservas";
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
import type { Repositorio, ResultadoReserva } from "./repositorio";

const CHAVE_TOKEN = "mapa-baias:token-google:v1";

/** Margem antes do `exp` do token para considerá-lo vencido e pedir um novo login. */
const MARGEM_EXPIRACAO_MS = 60_000;

const CODIGOS: CodigoErro[] = [
  "nao-habilitado",
  "sem-permissao",
  "discente-inexistente",
  "dados-invalidos",
  "sem-datas",
  "outra-baia",
  "limite-reservas",
  "limite-avisos",
  "conflito",
];

type RespostaApi<T> =
  | { ok: true; dados: T }
  | { ok: false; erro: { codigo: string; mensagem: string; conflitos?: Conflito[] } };

export interface OpcoesAppsScript {
  /** URL do App da Web (termina em /exec). */
  url: string;
  fetch?: typeof fetch;
  armazenamento?: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  agora?: () => number;
  /** Chamado quando o token vence ou o servidor o recusa no meio do uso. */
  aoExpirar?: () => void;
  /** Chamado no "Sair", para o Google não reconectar sozinho. */
  aoSair?: () => void;
}

/** Lê o `exp` (em ms) do payload do JWT, sem validar: quem valida é o Apps Script. */
export function expiracaoDoToken(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    const base64 = payload
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(payload.length / 4) * 4, "=");
    const { exp } = JSON.parse(atob(base64)) as { exp?: number };
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

class TokenRecusado extends Error {}

function memoria(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

/**
 * Fala com o Apps Script (apps-script/Code.gs). Cada chamada é um POST `text/plain` com JSON,
 * para não disparar o preflight de CORS, e leva o ID token do "Entrar com Google".
 */
export class AppsScriptRepositorio implements Repositorio {
  private readonly fetch: typeof fetch;
  private readonly armazenamento: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  private readonly agora: () => number;

  constructor(private readonly opcoes: OpcoesAppsScript) {
    this.fetch = opcoes.fetch ?? ((...args) => globalThis.fetch(...args));
    this.armazenamento =
      opcoes.armazenamento ?? (typeof localStorage === "undefined" ? memoria() : localStorage);
    this.agora = opcoes.agora ?? Date.now;
  }

  private lerToken(): string | null {
    try {
      return this.armazenamento.getItem(CHAVE_TOKEN);
    } catch {
      return null;
    }
  }

  private gravarToken(token: string | null) {
    try {
      if (token) this.armazenamento.setItem(CHAVE_TOKEN, token);
      else this.armazenamento.removeItem(CHAVE_TOKEN);
    } catch {
      /* sem storage: a sessão dura só até recarregar a página */
    }
  }

  private tokenValido(): string | null {
    const token = this.lerToken();
    if (!token) return null;
    const exp = expiracaoDoToken(token);
    if (exp === null || exp - MARGEM_EXPIRACAO_MS <= this.agora()) {
      this.gravarToken(null);
      return null;
    }
    return token;
  }

  /** Token vencido ou recusado pelo servidor: limpa a sessão e avisa a página. */
  private expirou(mensagem = "Sua sessão expirou. Entre novamente."): never {
    this.gravarToken(null);
    this.opcoes.aoExpirar?.();
    throw new ErroRegra("nao-habilitado", mensagem);
  }

  /** Chama a API com o token salvo; se ele vencer ou for recusado, a sessão expira. */
  private async chamar<T>(acao: string, dados: Record<string, unknown> = {}): Promise<T> {
    const token = this.tokenValido();
    if (!token) this.expirou();
    try {
      return await this.enviar<T>(acao, token, dados);
    } catch (e) {
      if (e instanceof TokenRecusado) this.expirou();
      throw e;
    }
  }

  private async enviar<T>(acao: string, token: string, dados: Record<string, unknown> = {}): Promise<T> {
    if (!this.opcoes.url)
      throw new Error("O endereço do Apps Script (VITE_APPS_SCRIPT_URL) não foi configurado.");

    let resposta: Response;
    try {
      resposta = await this.fetch(this.opcoes.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ acao, token, ...dados }),
        redirect: "follow",
      });
    } catch {
      throw new Error("Não foi possível falar com o servidor. Verifique sua conexão.");
    }
    if (!resposta.ok)
      throw new Error(
        `O servidor respondeu com erro (HTTP ${resposta.status}). Tente de novo em instantes.`,
      );

    let corpo: RespostaApi<T>;
    try {
      corpo = (await resposta.json()) as RespostaApi<T>;
    } catch {
      throw new Error(
        "Resposta inesperada do servidor. Confira se a URL do Apps Script termina em /exec.",
      );
    }
    if (corpo.ok) return corpo.dados;

    const { codigo, mensagem, conflitos } = corpo.erro;
    if (codigo === "nao-autenticado") throw new TokenRecusado(mensagem);
    if ((CODIGOS as string[]).includes(codigo))
      throw new ErroRegra(codigo as CodigoErro, mensagem, conflitos ?? []);
    throw new Error(mensagem || "Erro inesperado no servidor.");
  }

  async sessaoAtual(): Promise<Usuario | null> {
    if (!this.tokenValido()) return null;
    try {
      return await this.chamar<Usuario>("eu");
    } catch (e) {
      if (!this.lerToken()) return null;
      throw e;
    }
  }

  async entrar(credencial: string): Promise<Usuario> {
    this.gravarToken(null);
    try {
      const usuario = await this.enviar<Usuario>("eu", credencial);
      this.gravarToken(credencial);
      return usuario;
    } catch (e) {
      if (e instanceof TokenRecusado)
        throw new ErroRegra(
          "sem-permissao",
          e.message || "Não foi possível confirmar seu login com o Google.",
        );
      throw e;
    }
  }

  async sair(): Promise<void> {
    this.gravarToken(null);
    this.opcoes.aoSair?.();
  }

  ocupacao(): Promise<Reserva[]> {
    return this.chamar<Reserva[]>("ocupacao");
  }

  usuariosHabilitados(): Promise<Usuario[]> {
    return this.chamar<Usuario[]>("usuarios");
  }

  todosUsuarios(): Promise<Usuario[]> {
    return this.chamar<Usuario[]>("todosUsuarios");
  }

  definirHabilitado(email: string, habilitado: boolean): Promise<Usuario> {
    return this.chamar<Usuario>("habilitar", { email, habilitado });
  }

  avisos(): Promise<Aviso[]> {
    return this.chamar<Aviso[]>("avisos");
  }

  publicarAviso(texto: string): Promise<Aviso> {
    return this.chamar<Aviso>("publicarAviso", { texto });
  }

  apagarAviso(id: string): Promise<Aviso[]> {
    return this.chamar<Aviso[]>("apagarAviso", { id });
  }

  estoque(): Promise<ItemEstoque[]> {
    return this.chamar<ItemEstoque[]>("estoque");
  }

  salvarEstoque(itens: ItemEstoque[]): Promise<ItemEstoque[]> {
    return this.chamar<ItemEstoque[]>("salvarEstoque", { itens });
  }

  avisarEstoque(item: string): Promise<ItemEstoque[]> {
    return this.chamar<ItemEstoque[]>("avisarEstoque", { item });
  }

  eventosAcademicos(): Promise<EventoAcademico[]> {
    return this.chamar<EventoAcademico[]>("calendario");
  }

  salvarEventoAcademico(evento: DadosEventoAcademico): Promise<EventoAcademico> {
    return this.chamar<EventoAcademico>("salvarEventoCalendario", { evento });
  }

  apagarEventoAcademico(id: string): Promise<EventoAcademico[]> {
    return this.chamar<EventoAcademico[]>("apagarEventoCalendario", { id });
  }

  anexos(): Promise<Anexo[]> {
    return this.chamar<Anexo[]>("anexos");
  }

  salvarAnexo(anexo: DadosAnexo): Promise<Anexo> {
    return this.chamar<Anexo>("salvarAnexo", { anexo });
  }

  apagarAnexo(id: string): Promise<Anexo[]> {
    return this.chamar<Anexo[]>("apagarAnexo", { id });
  }

  orientadores(): Promise<string[]> {
    return this.chamar<string[]>("orientadores");
  }

  reservar(pedido: PedidoReserva): Promise<ResultadoReserva> {
    return this.chamar<ResultadoReserva>("reservar", { pedido });
  }

  cancelar(id: string, datas?: DataISO[]): Promise<Reserva> {
    return this.chamar<Reserva>("cancelar", datas ? { id, datas } : { id });
  }
}
