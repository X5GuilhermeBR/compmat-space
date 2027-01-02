import { ErroRegra, type PedidoReserva } from "../domain/regras";
import type { Reserva, Usuario } from "../domain/tipos";
import { AppsScriptRepositorio, expiracaoDoToken } from "./appsScriptRepositorio";

const URL = "https://script.google.com/macros/s/abc/exec";
const AGORA = Date.UTC(2027, 2, 16, 17, 0);

function base64url(obj: object) {
  return btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function tokenFalso(expEmMs: number, email = "ana.souza@gmail.com") {
  return `${base64url({ alg: "RS256" })}.${base64url({ email, exp: Math.floor(expEmMs / 1000) })}.assinatura`;
}

const ana: Usuario = { email: "ana.souza@gmail.com", nome: "Ana Souza", habilitado: true, admin: false };

const reserva: Reserva = {
  id: "r_1",
  semestre: "2027-1",
  baia: 1,
  nomeDiscente: "Ana Souza",
  nivel: "mestrado",
  emailDiscente: ana.email,
  criadoPor: ana.email,
  turnos: ["manha"],
  regra: { modo: "unico", data: "2027-03-17" },
  excecoes: [],
  status: "ativa",
  criadoEm: "2027-03-16T17:00:00.000Z",
  atualizadoEm: "2027-03-16T17:00:00.000Z",
};

function respostaJson(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function montar(respostas: (Response | Error)[] = []) {
  const fila = [...respostas];
  const fetch = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const proxima = fila.shift();
    if (!proxima) throw new Error("fetch inesperado");
    if (proxima instanceof Error) throw proxima;
    return proxima;
  });
  const dados = new Map<string, string>();
  const armazenamento = {
    getItem: (k: string) => dados.get(k) ?? null,
    setItem: (k: string, v: string) => void dados.set(k, v),
    removeItem: (k: string) => void dados.delete(k),
  };
  const aoExpirar = vi.fn();
  const aoSair = vi.fn();
  const repo = new AppsScriptRepositorio({
    url: URL,
    fetch: fetch as unknown as typeof globalThis.fetch,
    armazenamento,
    agora: () => AGORA,
    aoExpirar,
    aoSair,
  });
  const corpoEnviado = (i = 0) => JSON.parse(String(fetch.mock.calls[i][1]?.body));
  return { repo, fetch, dados, aoExpirar, aoSair, corpoEnviado };
}

describe("expiracaoDoToken", () => {
  it("reads exp from the JWT payload in milliseconds", () => {
    expect(expiracaoDoToken(tokenFalso(AGORA + 3_600_000))).toBe(
      Math.floor((AGORA + 3_600_000) / 1000) * 1000,
    );
  });

  it("returns null for garbage", () => {
    expect(expiracaoDoToken("nao-e-um-jwt")).toBeNull();
  });
});

describe("AppsScriptRepositorio", () => {
  const valido = tokenFalso(AGORA + 3_600_000);

  it("has no session without a stored token and does not call the server", async () => {
    const { repo, fetch } = montar();
    expect(await repo.sessaoAtual()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("logs in with the Google credential through a text/plain POST", async () => {
    const { repo, fetch, corpoEnviado } = montar([respostaJson({ ok: true, dados: ana })]);
    expect(await repo.entrar(valido)).toEqual(ana);

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(URL);
    expect(init?.method).toBe("POST");
    expect(((init?.headers ?? {}) as Record<string, string>)["Content-Type"]).toMatch(/^text\/plain/);
    expect(corpoEnviado()).toEqual({ acao: "eu", token: valido });
  });

  it("keeps the token so the next page load restores the session", async () => {
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: ana }),
    ]);
    await repo.entrar(valido);
    expect(await repo.sessaoAtual()).toEqual(ana);
    expect(corpoEnviado(1)).toEqual({ acao: "eu", token: valido });
  });

  it("returns the pending profile for a first login", async () => {
    const pendente = { email: "novo@gmail.com", nome: "Novo", habilitado: false, admin: false };
    const { repo } = montar([respostaJson({ ok: true, dados: pendente })]);
    expect(await repo.entrar(valido)).toEqual(pendente);
  });

  it("rejects a domain the server refuses and does not keep the token", async () => {
    const { repo, dados } = montar([
      respostaJson({
        ok: false,
        erro: { codigo: "sem-permissao", mensagem: "Use uma conta @gmail.com." },
      }),
    ]);
    await expect(repo.entrar(valido)).rejects.toMatchObject({
      codigo: "sem-permissao",
      message: "Use uma conta @gmail.com.",
    });
    expect(dados.size).toBe(0);
  });

  it("turns a refused token at login into a readable error without firing the expiry event", async () => {
    const { repo, aoExpirar } = montar([
      respostaJson({
        ok: false,
        erro: { codigo: "nao-autenticado", mensagem: "Token emitido para outro aplicativo." },
      }),
    ]);
    await expect(repo.entrar(valido)).rejects.toMatchObject({
      codigo: "sem-permissao",
      message: "Token emitido para outro aplicativo.",
    });
    expect(aoExpirar).not.toHaveBeenCalled();
  });

  it("drops an expired token without calling the server", async () => {
    const { repo, fetch, dados } = montar();
    dados.set("mapa-baias:token-google:v1", tokenFalso(AGORA + 30_000));
    expect(await repo.sessaoAtual()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(dados.size).toBe(0);
  });

  it("loads occupancy with the stored token", async () => {
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: [reserva] }),
    ]);
    await repo.entrar(valido);
    expect(await repo.ocupacao()).toEqual([reserva]);
    expect(corpoEnviado(1)).toEqual({ acao: "ocupacao", token: valido });
  });

  it("asks for the enabled users", async () => {
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: [ana] }),
    ]);
    await repo.entrar(valido);
    expect(await repo.usuariosHabilitados()).toEqual([ana]);
    expect(corpoEnviado(1).acao).toBe("usuarios");
  });

  it("asks for the advisors list", async () => {
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: ["Prof. A", "Prof. B"] }),
    ]);
    await repo.entrar(valido);
    expect(await repo.orientadores()).toEqual(["Prof. A", "Prof. B"]);
    expect(corpoEnviado(1)).toEqual({ acao: "orientadores", token: valido });
  });

  it("lists every user and switches access for admins", async () => {
    const pendente = { email: "novo@gmail.com", nome: "Novo", habilitado: false, admin: false };
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: [pendente, ana] }),
      respostaJson({ ok: true, dados: { ...pendente, habilitado: true } }),
    ]);
    await repo.entrar(valido);
    expect(await repo.todosUsuarios()).toEqual([pendente, ana]);
    expect(corpoEnviado(1)).toEqual({ acao: "todosUsuarios", token: valido });
    expect((await repo.definirHabilitado("novo@gmail.com", true)).habilitado).toBe(true);
    expect(corpoEnviado(2)).toEqual({
      acao: "habilitar",
      token: valido,
      email: "novo@gmail.com",
      habilitado: true,
    });
  });

  it("reads, publishes and deletes mural notices", async () => {
    const aviso = {
      id: "a_1",
      texto: "Sala fechada",
      autor: "Coord",
      criadoEm: "2027-03-16T12:00:00.000Z",
    };
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: [aviso] }),
      respostaJson({ ok: true, dados: aviso }),
      respostaJson({ ok: true, dados: [] }),
      respostaJson({
        ok: false,
        erro: { codigo: "limite-avisos", mensagem: "O mural já tem 3 avisos." },
      }),
    ]);
    await repo.entrar(valido);
    expect(await repo.avisos()).toEqual([aviso]);
    expect(corpoEnviado(1)).toEqual({ acao: "avisos", token: valido });
    await repo.publicarAviso("Sala fechada");
    expect(corpoEnviado(2)).toEqual({ acao: "publicarAviso", token: valido, texto: "Sala fechada" });
    expect(await repo.apagarAviso("a_1")).toEqual([]);
    expect(corpoEnviado(3)).toEqual({ acao: "apagarAviso", token: valido, id: "a_1" });
    await expect(repo.publicarAviso("Outro")).rejects.toMatchObject({ codigo: "limite-avisos" });
  });

  it("reads the room stock", async () => {
    const itens = [{ item: "Galões de água", quantidade: 2 }];
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: itens }),
    ]);
    await repo.entrar(valido);
    expect(await repo.estoque()).toEqual(itens);
    expect(corpoEnviado(1)).toEqual({ acao: "estoque", token: valido });
  });

  it("saves the room stock", async () => {
    const itens = [{ item: "Café", quantidade: 4 }];
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: itens }),
    ]);
    await repo.entrar(valido);
    expect(await repo.salvarEstoque(itens)).toEqual(itens);
    expect(corpoEnviado(1)).toEqual({ acao: "salvarEstoque", token: valido, itens });
  });

  it("reads, saves, and deletes anexos", async () => {
    const anexo = { id: "d_1", titulo: "Regimento", url: "https://exemplo.com/reg.pdf" };
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: [anexo] }),
      respostaJson({ ok: true, dados: anexo }),
      respostaJson({ ok: true, dados: [] }),
    ]);
    await repo.entrar(valido);
    expect(await repo.anexos()).toEqual([anexo]);
    expect(corpoEnviado(1)).toEqual({ acao: "anexos", token: valido });
    expect(await repo.salvarAnexo({ titulo: "Regimento", url: "https://exemplo.com/reg.pdf" })).toEqual(
      anexo,
    );
    expect(corpoEnviado(2)).toEqual({
      acao: "salvarAnexo",
      token: valido,
      anexo: { titulo: "Regimento", url: "https://exemplo.com/reg.pdf" },
    });
    expect(await repo.apagarAnexo("d_1")).toEqual([]);
    expect(corpoEnviado(3)).toEqual({ acao: "apagarAnexo", token: valido, id: "d_1" });
  });

  it("sends the booking request and returns the server result", async () => {
    const pedido: PedidoReserva = {
      emailDiscente: ana.email,
      nomeDiscente: "Ana Souza",
      nivel: "mestrado",
      baia: 1,
      turnos: ["manha"],
      regra: { modo: "unico", data: "2027-03-17" },
      aceitarParcial: false,
    };
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: { reserva, ocupadas: [] } }),
    ]);
    await repo.entrar(valido);
    expect(await repo.reservar(pedido)).toEqual({ reserva, ocupadas: [] });
    expect(corpoEnviado(1)).toEqual({ acao: "reservar", token: valido, pedido });
  });

  it("maps a server conflict to ErroRegra with the conflicts", async () => {
    const { emailDiscente: _oculto, criadoPor: _autor, ...deOutro } = reserva;
    const conflito = { data: "2027-03-17", turno: "manha", reserva: deOutro };
    const { repo } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({
        ok: false,
        erro: { codigo: "conflito", mensagem: "1 data já está ocupada.", conflitos: [conflito] },
      }),
    ]);
    await repo.entrar(valido);
    const erro = await repo.ocupacao().catch((e) => e);
    expect(erro).toBeInstanceOf(ErroRegra);
    expect(erro.message).toBe("1 data já está ocupada.");
    expect(erro).toMatchObject({ codigo: "conflito", conflitos: [conflito] });
  });

  it("cancels everything or specific days", async () => {
    const { repo, corpoEnviado } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({ ok: true, dados: { ...reserva, status: "cancelada" } }),
      respostaJson({ ok: true, dados: reserva }),
    ]);
    await repo.entrar(valido);
    await repo.cancelar("r_1");
    await repo.cancelar("r_1", ["2027-03-17"]);
    expect(corpoEnviado(1)).toEqual({ acao: "cancelar", token: valido, id: "r_1" });
    expect(corpoEnviado(2)).toEqual({
      acao: "cancelar",
      token: valido,
      id: "r_1",
      datas: ["2027-03-17"],
    });
  });

  it("expires the session when the server refuses the token mid-use", async () => {
    const { repo, dados, aoExpirar } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({
        ok: false,
        erro: { codigo: "nao-autenticado", mensagem: "Sua sessão expirou. Entre novamente." },
      }),
    ]);
    await repo.entrar(valido);
    await expect(repo.ocupacao()).rejects.toMatchObject({ codigo: "nao-habilitado" });
    expect(aoExpirar).toHaveBeenCalledOnce();
    expect(dados.size).toBe(0);
  });

  it("expires before calling the server when there is no token", async () => {
    const { repo, fetch, aoExpirar } = montar();
    await expect(repo.ocupacao()).rejects.toMatchObject({ codigo: "nao-habilitado" });
    expect(fetch).not.toHaveBeenCalled();
    expect(aoExpirar).toHaveBeenCalledOnce();
  });

  it("reports network and HTTP failures in Portuguese", async () => {
    const { repo } = montar([
      respostaJson({ ok: true, dados: ana }),
      new TypeError("Failed to fetch"),
      respostaJson({}, 500),
      new Response("<html>login</html>"),
    ]);
    await repo.entrar(valido);
    await expect(repo.ocupacao()).rejects.toThrow(/conexão/);
    await expect(repo.ocupacao()).rejects.toThrow(/HTTP 500/);
    await expect(repo.ocupacao()).rejects.toThrow(/\/exec/);
  });

  it("passes unknown server errors through as plain errors", async () => {
    const { repo } = montar([
      respostaJson({ ok: true, dados: ana }),
      respostaJson({
        ok: false,
        erro: { codigo: "erro-interno", mensagem: "O servidor está ocupado." },
      }),
    ]);
    await repo.entrar(valido);
    const erro = await repo.ocupacao().catch((e) => e);
    expect(erro).not.toBeInstanceOf(ErroRegra);
    expect(erro.message).toBe("O servidor está ocupado.");
  });

  it("forgets the token and disables Google auto sign-in on logout", async () => {
    const { repo, dados, aoSair } = montar([respostaJson({ ok: true, dados: ana })]);
    await repo.entrar(valido);
    await repo.sair();
    expect(dados.size).toBe(0);
    expect(aoSair).toHaveBeenCalledOnce();
    expect(await repo.sessaoAtual()).toBeNull();
  });

  it("explains a missing Apps Script URL", async () => {
    const repo = new AppsScriptRepositorio({
      url: "",
      fetch: vi.fn() as unknown as typeof fetch,
      armazenamento: { getItem: () => valido, setItem() {}, removeItem() {} },
      agora: () => AGORA,
    });
    await expect(repo.ocupacao()).rejects.toThrow(/VITE_APPS_SCRIPT_URL/);
  });
});
