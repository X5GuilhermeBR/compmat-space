/**
 * Roda apps-script/Code.gs de verdade, com a planilha e os serviços do Apps Script simulados,
 * para garantir que a réplica das regras no servidor se comporta como src/domain.
 */
import codigo from "../../apps-script/Code.gs?raw";

type Celula = string | number;

class AbaFalsa {
  linhas: Celula[][] = [];
  constructor(public nome: string) {}
  getDataRange() {
    return { getDisplayValues: () => this.linhas.map((l) => l.map((c) => String(c).replace(/^'/, ""))) };
  }
  appendRow(linha: Celula[]) {
    this.linhas.push([...linha]);
  }
  getRange(linha: number, coluna: number, nLinhas = 1, nColunas = 1) {
    const intervalo = {
      setValues: (valores: Celula[][]) => {
        for (let i = 0; i < nLinhas; i++) {
          this.linhas[linha - 1 + i] ??= [];
          for (let j = 0; j < nColunas; j++) this.linhas[linha - 1 + i][coluna - 1 + j] = valores[i][j];
        }
        return intervalo;
      },
      clearContent: () => {
        for (let i = 0; i < nLinhas; i++)
          for (let j = 0; j < nColunas; j++)
            if (this.linhas[linha - 1 + i]) this.linhas[linha - 1 + i][coluna - 1 + j] = "";
        return intervalo;
      },
      setFontWeight: () => intervalo,
      setNumberFormat: () => intervalo,
    };
    return intervalo;
  }
  getMaxRows() {
    return 1000;
  }
  getLastRow() {
    return this.linhas.length;
  }
  setFrozenRows() {}
  deleteRow(linha: number) {
    this.linhas.splice(linha - 1, 1);
  }
  /** Lê a aba como objetos, para as asserções. */
  objetos() {
    const [cab, ...resto] = this.getDataRange().getDisplayValues();
    return resto.map((l) => Object.fromEntries(cab.map((c, i) => [c, l[i] ?? ""])));
  }
}

const CLIENT_ID = "cliente-teste.apps.googleusercontent.com";

interface Claims {
  email: string;
  name?: string;
  picture?: string;
  aud?: string;
  email_verified?: string;
  iss?: string;
  exp?: string;
}

function montar(hoje = "2027-03-16") {
  const abas = new Map<string, AbaFalsa>();
  const planilha = {
    getSheetByName: (n: string) => abas.get(n) ?? null,
    insertSheet: (n: string) => {
      const a = new AbaFalsa(n);
      abas.set(n, a);
      return a;
    },
    getSheets: () => [...abas.values()],
    deleteSheet: (a: AbaFalsa) => abas.delete(a.nome),
  };
  const tokens = new Map<string, Claims>();
  const buscas: string[] = [];
  const cache = new Map<string, string>();
  let uuid = 0;

  const globais: Record<string, unknown> = {
    SpreadsheetApp: { getActiveSpreadsheet: () => planilha, openById: () => planilha },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k: string) => (k === "GOOGLE_CLIENT_ID" ? CLIENT_ID : null),
      }),
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k: string) => cache.get(k) ?? null,
        put: (k: string, v: string) => void cache.set(k, v),
      }),
    },
    UrlFetchApp: {
      fetch: (url: string) => {
        buscas.push(url);
        const token = decodeURIComponent(url.split("id_token=")[1]);
        const c = tokens.get(token);
        const corpo = c && {
          aud: CLIENT_ID,
          iss: "https://accounts.google.com",
          email_verified: "true",
          exp: String(Math.floor(Date.now() / 1000) + 3600),
          ...c,
        };
        return {
          getResponseCode: () => (corpo ? 200 : 400),
          getContentText: () => JSON.stringify(corpo ?? { error: "invalid_token" }),
        };
      },
    },
    ContentService: {
      createTextOutput: (s: string) => ({ setMimeType: () => ({ conteudo: s }) }),
      MimeType: { JSON: "json" },
    },
    Utilities: {
      computeDigest: (_a: unknown, texto: string) =>
        [...texto].map((ch) => (ch.charCodeAt(0) % 256) - 128),
      DigestAlgorithm: { SHA_256: "sha" },
      Charset: { UTF_8: "utf8" },
      getUuid: () => `0000-${String(++uuid).padStart(8, "0")}`,
      formatDate: () => hoje,
    },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    console: { error: () => {} },
  };
  const nomes = Object.keys(globais);
  const api = new Function(...nomes, `${codigo}\nreturn { doPost, doGet, setup };`)(
    ...nomes.map((n) => globais[n]),
  ) as {
    doPost(e: { postData: { contents: string } }): { conteudo: string };
    doGet(): { conteudo: string };
    setup(): void;
  };

  api.setup();

  const chamar = (acao: string, token: string, dados: Record<string, unknown> = {}) =>
    JSON.parse(
      api.doPost({ postData: { contents: JSON.stringify({ acao, token, ...dados }) } }).conteudo,
    );

  /** Cadastra um usuário direto na planilha, como a coordenação faria, e devolve o token dele. */
  const usuario = (email: string, nome: string, { habilitado = true, admin = false } = {}) => {
    abas
      .get("usuarios")!
      .appendRow([email, nome, habilitado ? "sim" : "não", admin ? "sim" : "não", "", ""]);
    const token = `tk-${email}`;
    tokens.set(token, { email, name: nome });
    return token;
  };

  return { abas, tokens, buscas, chamar, usuario, api };
}

const pedido = (extra: Record<string, unknown> = {}) => ({
  emailDiscente: "ana.souza@gmail.com",
  nomeDiscente: "Ana Souza",
  nivel: "mestrado",
  baia: 1,
  turnos: ["manha"],
  regra: { modo: "unico", data: "2027-03-17" },
  aceitarParcial: false,
  ...extra,
});

describe("apps-script/Code.gs", () => {
  it("setup creates the sheets with headers, config and holidays", () => {
    const { abas } = montar();
    expect([...abas.keys()]).toEqual([
      "usuarios",
      "reservas",
      "config",
      "feriados",
      "orientadores",
      "avisos",
      "estoque",
      "anexos",
      "calendario",
    ]);
    expect(abas.get("usuarios")!.linhas[0]).toContain("foto");
    expect(abas.get("reservas")!.linhas[0]).toContain("excecoes");
    expect(
      abas
        .get("config")!
        .objetos()
        .find((c) => c.chave === "dominios")?.valor,
    ).toBe("gmail.com");
    expect(
      abas
        .get("feriados")!
        .objetos()
        .map((f) => f.data),
    ).toEqual(["2027-03-26", "2027-04-21", "2027-05-27"]);
  });

  it("answers GET as a health check", () => {
    expect(JSON.parse(montar().api.doGet().conteudo)).toMatchObject({ ok: true });
  });

  describe("eu", () => {
    it("creates a pending user on first access, only once", () => {
      const { chamar, tokens, abas } = montar();
      tokens.set("t", { email: "Novo.Discente@gmail.com", name: "Novo Discente" });
      expect(chamar("eu", "t")).toEqual({
        ok: true,
        dados: {
          email: "novo.discente@gmail.com",
          nome: "Novo Discente",
          habilitado: false,
          admin: false,
        },
      });
      chamar("eu", "t");
      const usuarios = abas.get("usuarios")!.objetos();
      expect(usuarios).toHaveLength(1);
      expect(usuarios[0]).toMatchObject({
        email: "novo.discente@gmail.com",
        habilitado: "não",
        admin: "não",
      });
    });

    it("refuses other domains, unverified e-mails, foreign audiences and bad tokens", () => {
      const { chamar, tokens } = montar();
      tokens.set("outlook", { email: "fulano@outlook.com" });
      tokens.set("nao-verificado", { email: "fulano@gmail.com", email_verified: "false" });
      tokens.set("outro-app", { email: "fulano@gmail.com", aud: "outro.apps.googleusercontent.com" });
      expect(chamar("eu", "outlook").erro).toMatchObject({
        codigo: "sem-permissao",
        mensagem: "Use uma conta @gmail.com.",
      });
      expect(chamar("eu", "nao-verificado").erro.codigo).toBe("sem-permissao");
      expect(chamar("eu", "outro-app").erro.codigo).toBe("nao-autenticado");
      expect(chamar("eu", "inexistente").erro.codigo).toBe("nao-autenticado");
      expect(chamar("eu", "").erro.codigo).toBe("nao-autenticado");
    });

    it("caches the token check", () => {
      const { chamar, usuario, buscas } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      chamar("eu", t);
      chamar("eu", t);
      expect(buscas).toHaveLength(1);
    });

    it("rejects unknown actions", () => {
      const { chamar, usuario } = montar();
      expect(chamar("apagar-tudo", usuario("ana.souza@gmail.com", "Ana")).erro.codigo).toBe(
        "dados-invalidos",
      );
    });
  });

  describe("reservar", () => {
    it("blocks pending users", () => {
      const { chamar, usuario } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana", { habilitado: false });
      expect(chamar("ocupacao", t).erro.codigo).toBe("nao-habilitado");
      expect(chamar("reservar", t, { pedido: pedido() }).erro.codigo).toBe("nao-habilitado");
    });

    it("writes the row with recurrence, holidays skipped and criado_por", () => {
      const { chamar, usuario, abas } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      const r = chamar("reservar", t, {
        pedido: pedido({
          turnos: ["manha", "tarde"],
          regra: { modo: "semana", inicio: "2027-03-17", fim: "2027-03-31", diasSemana: [5] },
        }),
      });
      expect(r.ok).toBe(true);
      expect(r.dados.ocupadas).toEqual([]);
      const linha = abas.get("reservas")!.objetos()[0];
      expect(linha).toMatchObject({
        semestre: "2027-1",
        baia: "1",
        email_discente: "ana.souza@gmail.com",
        criado_por: "ana.souza@gmail.com",
        turnos: "manha;tarde",
        modo: "semana",
        inicio: "2027-03-17",
        fim: "2027-03-31",
        dias_semana: "5",
        status: "ativa",
      });
      // 19/03 e 26/03 (feriado) são sextas: a ocupação só mostra a de 19/03
      const ocupacao = chamar("ocupacao", t).dados;
      expect(ocupacao).toHaveLength(1);
      expect(ocupacao[0].regra).toEqual({
        modo: "semana",
        inicio: "2027-03-17",
        fim: "2027-03-31",
        diasSemana: [5],
      });
    });

    it("accepts holidays typed by the coordination as DD/MM/AAAA", () => {
      const { chamar, usuario, abas } = montar();
      abas.get("feriados")!.appendRow(["17/03/2027", "Recesso"]);
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      expect(chamar("reservar", t, { pedido: pedido() }).erro.codigo).toBe("sem-datas");
    });

    it("refuses past dates", () => {
      const { chamar, usuario } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      expect(
        chamar("reservar", t, { pedido: pedido({ regra: { modo: "unico", data: "2027-03-15" } }) }).erro
          .codigo,
      ).toBe("sem-datas");
    });

    it("refuses conflicts unless aceitarParcial, then records the busy days as exceptions", () => {
      const { chamar, usuario, abas } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const bruno = usuario("bruno@gmail.com", "Bruno Lima");
      chamar("reservar", ana, { pedido: pedido() });

      const doBruno = pedido({
        emailDiscente: "bruno@gmail.com",
        nomeDiscente: "Bruno Lima",
        nivel: "doutorado",
        regra: { modo: "periodo", inicio: "2027-03-17", fim: "2027-03-19" },
      });
      const recusado = chamar("reservar", bruno, { pedido: doBruno });
      expect(recusado.erro).toMatchObject({ codigo: "conflito", mensagem: "1 data já está ocupada." });
      expect(recusado.erro.conflitos[0].reserva.emailDiscente).toBeUndefined();

      const parcial = chamar("reservar", bruno, { pedido: { ...doBruno, aceitarParcial: true } });
      expect(parcial.dados.ocupadas).toEqual(["2027-03-17"]);
      expect(parcial.dados.reserva.excecoes).toEqual(["2027-03-17"]);
      expect(abas.get("reservas")!.objetos()[1].excecoes).toBe("2027-03-17");
    });

    it("refuses when every date is taken, even with aceitarParcial", () => {
      const { chamar, usuario } = montar();
      chamar("reservar", usuario("ana.souza@gmail.com", "Ana Souza"), { pedido: pedido() });
      const bruno = usuario("bruno@gmail.com", "Bruno Lima");
      const r = chamar("reservar", bruno, {
        pedido: pedido({
          emailDiscente: "bruno@gmail.com",
          nomeDiscente: "Bruno",
          aceitarParcial: true,
        }),
      });
      expect(r.erro.codigo).toBe("conflito");
    });

    it("keeps one desk per student", () => {
      const { chamar, usuario } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      chamar("reservar", ana, { pedido: pedido() });
      expect(
        chamar("reservar", ana, {
          pedido: pedido({ baia: 2, regra: { modo: "unico", data: "2027-03-18" } }),
        }).erro.codigo,
      ).toBe("outra-baia");
      expect(
        chamar("reservar", ana, { pedido: pedido({ regra: { modo: "unico", data: "2027-03-18" } }) }).ok,
      ).toBe(true);
    });

    it("limits a student to two active bookings, but not an admin", () => {
      const { chamar, usuario } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      expect(chamar("reservar", ana, { pedido: pedido() }).ok).toBe(true);
      expect(
        chamar("reservar", ana, { pedido: pedido({ regra: { modo: "unico", data: "2027-03-18" } }) }).ok,
      ).toBe(true);
      const terceira = chamar("reservar", ana, {
        pedido: pedido({ regra: { modo: "unico", data: "2027-03-19" } }),
      });
      expect(terceira.erro.codigo).toBe("limite-reservas");
      expect(terceira.erro.mensagem).toMatch(/2 reservas ativas/);

      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      const paraAdmin = (data: string) =>
        chamar("reservar", admin, {
          pedido: pedido({
            emailDiscente: "coordenacao.ppg@gmail.com",
            baia: 9,
            regra: { modo: "unico", data },
          }),
        });
      expect([
        paraAdmin("2027-03-17").ok,
        paraAdmin("2027-03-18").ok,
        paraAdmin("2027-03-19").ok,
      ]).toEqual([true, true, true]);
    });

    it("lets only admins book for others, and only for enabled users", () => {
      const { chamar, usuario, abas } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      usuario("pendente@gmail.com", "Pendente", { habilitado: false });
      usuario("bruno@gmail.com", "Bruno Lima");

      const paraBruno = pedido({ emailDiscente: "bruno@gmail.com", nomeDiscente: "Bruno Lima" });
      expect(chamar("reservar", ana, { pedido: paraBruno }).erro.codigo).toBe("sem-permissao");
      expect(
        chamar("reservar", admin, { pedido: pedido({ emailDiscente: "pendente@gmail.com" }) }).erro
          .codigo,
      ).toBe("discente-inexistente");
      expect(
        chamar("reservar", admin, { pedido: pedido({ emailDiscente: "ninguem@gmail.com" }) }).erro
          .codigo,
      ).toBe("discente-inexistente");
      expect(chamar("reservar", admin, { pedido: paraBruno }).ok).toBe(true);
      expect(abas.get("reservas")!.objetos()[0]).toMatchObject({
        email_discente: "bruno@gmail.com",
        criado_por: "coordenacao.ppg@gmail.com",
      });
    });

    it("validates the payload", () => {
      const { chamar, usuario } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      expect(chamar("reservar", t, {}).erro.codigo).toBe("dados-invalidos");
      expect(chamar("reservar", t, { pedido: pedido({ baia: 22 }) }).erro.codigo).toBe(
        "dados-invalidos",
      );
      expect(chamar("reservar", t, { pedido: pedido({ turnos: ["madrugada"] }) }).erro.codigo).toBe(
        "dados-invalidos",
      );
      expect(chamar("reservar", t, { pedido: pedido({ nivel: "graduacao" }) }).erro.codigo).toBe(
        "dados-invalidos",
      );
      expect(
        chamar("reservar", t, { pedido: pedido({ regra: { modo: "unico", data: "17/03/2027" } }) }).erro
          .codigo,
      ).toBe("dados-invalidos");
    });

    it("stores text with a leading apostrophe so the sheet never runs a formula", () => {
      const { chamar, usuario, abas } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      chamar("reservar", t, { pedido: pedido({ orientador: '=HYPERLINK("http://x")' }) });
      const linha = abas.get("reservas")!.linhas[1];
      expect(linha[5]).toBe(`'=HYPERLINK("http://x")`);
      expect(linha[2]).toBe(1);
    });

    it("always takes the student's name from the registration, never from the request", () => {
      const { chamar, usuario, abas } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      usuario("bruno@gmail.com", "Bruno Lima");

      const r = chamar("reservar", ana, { pedido: pedido({ nomeDiscente: "Outra Pessoa" }) });
      expect(r.dados.reserva.nomeDiscente).toBe("Ana Souza");
      chamar("reservar", admin, {
        pedido: pedido({ emailDiscente: "bruno@gmail.com", nomeDiscente: "Qualquer", baia: 2 }),
      });
      expect(
        abas
          .get("reservas")!
          .objetos()
          .map((l) => l.nome_discente),
      ).toEqual(["Ana Souza", "Bruno Lima"]);
    });

    it("accepts a request without a name", () => {
      const { chamar, usuario } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      const { nomeDiscente: _semNome, ...semNome } = pedido();
      expect(chamar("reservar", t, { pedido: semNome }).dados.reserva.nomeDiscente).toBe("Ana Souza");
    });
  });

  describe("orientadores", () => {
    it("returns the closed list sorted and refuses names outside it", () => {
      const { chamar, usuario, abas } = montar();
      const aba = abas.get("orientadores")!;
      aba.appendRow(["Prof. Ricardo Alves"]);
      aba.appendRow(["Prof.ª Helena Duarte"]);
      const t = usuario("ana.souza@gmail.com", "Ana Souza");

      expect(chamar("orientadores", t).dados).toEqual(["Prof. Ricardo Alves", "Prof.ª Helena Duarte"]);
      expect(
        chamar("reservar", t, { pedido: pedido({ orientador: "Prof. Inventado" }) }).erro.codigo,
      ).toBe("dados-invalidos");
      expect(
        chamar("reservar", t, { pedido: pedido({ orientador: "Prof.ª Helena Duarte" }) }).dados.reserva
          .orientador,
      ).toBe("Prof.ª Helena Duarte");
    });

    it("leaves the field free while the list is empty", () => {
      const { chamar, usuario } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      expect(chamar("orientadores", t).dados).toEqual([]);
      expect(chamar("reservar", t, { pedido: pedido({ orientador: "Prof. Qualquer" }) }).ok).toBe(true);
    });

    it("requires an enabled user", () => {
      const { chamar, usuario } = montar();
      expect(
        chamar("orientadores", usuario("p@gmail.com", "P", { habilitado: false })).erro.codigo,
      ).toBe("nao-habilitado");
    });
  });

  describe("foto", () => {
    it("saves the Google photo on login and refreshes it on the next one", () => {
      const { chamar, tokens, abas } = montar();
      tokens.set("t", {
        email: "ana.souza@gmail.com",
        name: "Ana Souza",
        picture: "https://lh3.googleusercontent.com/a/1",
      });
      expect(chamar("eu", "t").dados.foto).toBe("https://lh3.googleusercontent.com/a/1");
      tokens.set("t2", {
        email: "ana.souza@gmail.com",
        name: "Ana Souza",
        picture: "https://lh3.googleusercontent.com/a/2",
      });
      chamar("eu", "t2");
      expect(abas.get("usuarios")!.objetos()[0].foto).toBe("https://lh3.googleusercontent.com/a/2");
    });

    it("adds the foto column to sheets created before it existed", () => {
      const { chamar, tokens, abas } = montar();
      const aba = abas.get("usuarios")!;
      aba.linhas = [["email", "nome_google", "habilitado", "admin", "criado_em", "ultimo_acesso"]];
      tokens.set("t", {
        email: "ana.souza@gmail.com",
        name: "Ana Souza",
        picture: "https://lh3.googleusercontent.com/a/1",
      });
      chamar("eu", "t");
      expect(aba.linhas[0]).toContain("foto");
      expect(aba.objetos()[0].foto).toBe("https://lh3.googleusercontent.com/a/1");
    });

    it("shows other students' photos without their e-mails", () => {
      const { chamar, tokens, usuario, abas } = montar();
      tokens.set("ana", {
        email: "ana.souza@gmail.com",
        name: "Ana Souza",
        picture: "https://lh3.googleusercontent.com/a/ana",
      });
      chamar("eu", "ana");
      abas.get("usuarios")!.linhas[1][2] = "sim"; // a coordenação libera a Ana na planilha
      const julia = usuario("julia.campos@gmail.com", "Julia Campos");

      expect(chamar("reservar", "ana", { pedido: pedido() }).dados.reserva.fotoDiscente).toBe(
        "https://lh3.googleusercontent.com/a/ana",
      );
      const [vista] = chamar("ocupacao", julia).dados;
      expect(vista.fotoDiscente).toBe("https://lh3.googleusercontent.com/a/ana");
      expect(vista.emailDiscente).toBeUndefined();
    });

    it("ignores anything in the foto column that is not an https address", () => {
      const { chamar, usuario, abas } = montar();
      const t = usuario("ana.souza@gmail.com", "Ana Souza");
      abas.get("usuarios")!.linhas[1][6] = "javascript:alert(1)";
      expect(chamar("eu", t).dados.foto).toBeUndefined();
    });
  });

  describe("gerenciar usuários", () => {
    it("lists everyone for admins, pending first, with sign-up and last access", () => {
      const { chamar, usuario } = montar();
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      usuario("bruno@gmail.com", "Bruno Lima");
      usuario("zeca@gmail.com", "Zeca Pendente", { habilitado: false });
      chamar("eu", admin);
      const lista = chamar("todosUsuarios", admin).dados;
      expect(lista.map((u: { email: string }) => u.email)).toEqual([
        "zeca@gmail.com",
        "bruno@gmail.com",
        "coordenacao.ppg@gmail.com",
      ]);
      expect(lista[2].ultimoAcesso).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    });

    it("switches access for others, refusing students and the admin's own account", () => {
      const { chamar, usuario, abas } = montar();
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      usuario("zeca@gmail.com", "Zeca", { habilitado: false });

      expect(chamar("todosUsuarios", ana).erro.codigo).toBe("sem-permissao");
      expect(chamar("habilitar", ana, { email: "zeca@gmail.com", habilitado: true }).erro.codigo).toBe(
        "sem-permissao",
      );

      expect(
        chamar("habilitar", admin, { email: "Zeca@gmail.com", habilitado: true }).dados.habilitado,
      ).toBe(true);
      expect(
        abas
          .get("usuarios")!
          .objetos()
          .find((u) => u.email === "zeca@gmail.com")!.habilitado,
      ).toBe("sim");
      expect(
        chamar("habilitar", admin, { email: "ana.souza@gmail.com", habilitado: false }).dados.habilitado,
      ).toBe(false);
      expect(chamar("eu", ana).dados.habilitado).toBe(false);

      expect(
        chamar("habilitar", admin, { email: "coordenacao.ppg@gmail.com", habilitado: false }).erro
          .codigo,
      ).toBe("sem-permissao");
      expect(
        chamar("habilitar", admin, { email: "ninguem@gmail.com", habilitado: true }).erro.codigo,
      ).toBe("discente-inexistente");
      expect(
        chamar("habilitar", admin, { email: "zeca@gmail.com", habilitado: "sim" }).erro.codigo,
      ).toBe("dados-invalidos");
    });
  });

  describe("estoque da sala", () => {
    it("creates the tab with water and coffee at zero and reads what the admin types", () => {
      const { chamar, usuario, abas } = montar();
      abas.delete("estoque");
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      expect(chamar("estoque", ana).dados).toEqual([
        { item: "Galões de água", quantidade: 0 },
        { item: "Pacotes de café", quantidade: 0 },
      ]);

      const aba = abas.get("estoque")!;
      aba.linhas[1][1] = "3 galões";
      aba.linhas[2][1] = "";
      aba.linhas[2][2] = "Chega na segunda";
      aba.appendRow(["Copos", "50", ""]);
      expect(chamar("estoque", ana).dados).toEqual([
        { item: "Galões de água", quantidade: 3 },
        { item: "Pacotes de café", quantidade: null, observacao: "Chega na segunda" },
        { item: "Copos", quantidade: 50 },
      ]);
    });

    it("lets admins replace the whole list", () => {
      const { chamar, usuario, abas } = montar();
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const itens = [
        { item: " Galões de água ", quantidade: 5 },
        { item: "=Copos", quantidade: null, observacao: "Acabaram ontem" },
      ];
      expect(chamar("salvarEstoque", ana, { itens }).erro.codigo).toBe("sem-permissao");
      expect(chamar("salvarEstoque", admin, { itens: [{ item: "", quantidade: 1 }] }).erro.codigo).toBe(
        "dados-invalidos",
      );
      expect(
        chamar("salvarEstoque", admin, { itens: [{ item: "Café", quantidade: -1 }] }).erro.codigo,
      ).toBe("dados-invalidos");
      expect(
        chamar("salvarEstoque", admin, { itens: [{ item: "Café", quantidade: 1.5 }] }).erro.codigo,
      ).toBe("dados-invalidos");
      expect(
        chamar("salvarEstoque", admin, {
          itens: [
            { item: "Café", quantidade: 1 },
            { item: "café", quantidade: 2 },
          ],
        }).erro.codigo,
      ).toBe("dados-invalidos");

      const salvos = [
        { item: "Galões de água", quantidade: 5 },
        { item: "=Copos", quantidade: null, observacao: "Acabaram ontem" },
      ];
      expect(chamar("salvarEstoque", admin, { itens }).dados).toEqual(salvos);
      expect(chamar("estoque", ana).dados).toEqual(salvos);
      expect(abas.get("estoque")!.linhas).toHaveLength(3);
      expect(abas.get("estoque")!.linhas[2][0]).toBe("'=Copos");
      expect(chamar("salvarEstoque", admin, { itens: [] }).dados).toEqual([]);
    });

    it("is only for enabled users", () => {
      const { chamar, usuario } = montar();
      const pendente = usuario("novo@gmail.com", "Novo", { habilitado: false });
      expect(chamar("estoque", pendente).erro.codigo).toBe("nao-habilitado");
    });
  });

  describe("mural de avisos", () => {
    it("lets admins publish up to three notices that everyone reads, newest first", () => {
      const { chamar, usuario, abas } = montar();
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");

      expect(chamar("publicarAviso", ana, { texto: "Oi" }).erro.codigo).toBe("sem-permissao");
      expect(chamar("publicarAviso", admin, { texto: "   " }).erro.codigo).toBe("dados-invalidos");
      expect(chamar("publicarAviso", admin, { texto: "x".repeat(281) }).erro.codigo).toBe(
        "dados-invalidos",
      );

      const primeiro = chamar("publicarAviso", admin, {
        texto: "  Sala fechada na sexta.\r\nVoltamos às 10h.  ",
      }).dados;
      expect(primeiro).toMatchObject({
        texto: "Sala fechada na sexta.\nVoltamos às 10h.",
        autor: "Coordenação",
      });
      chamar("publicarAviso", admin, { texto: "Segundo" });
      chamar("publicarAviso", admin, { texto: "=Terceiro" });
      expect(chamar("publicarAviso", admin, { texto: "Quarto" }).erro.codigo).toBe("limite-avisos");

      const lidos = chamar("avisos", ana).dados;
      expect(lidos).toHaveLength(3);
      expect(lidos.map((a: { texto: string }) => a.texto)).toContain("=Terceiro");
      expect(abas.get("avisos")!.linhas[3][1]).toBe("'=Terceiro");
    });

    it("lets admins delete a notice, making room for another", () => {
      const { chamar, usuario } = montar();
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const ids = ["Um", "Dois", "Três"].map(
        (texto) => chamar("publicarAviso", admin, { texto }).dados.id,
      );

      expect(chamar("apagarAviso", ana, { id: ids[1] }).erro.codigo).toBe("sem-permissao");
      const restantes = chamar("apagarAviso", admin, { id: ids[1] }).dados;
      expect(restantes.map((a: { texto: string }) => a.texto).sort()).toEqual(["Três", "Um"]);
      expect(chamar("publicarAviso", admin, { texto: "Quatro" }).ok).toBe(true);
      expect(chamar("apagarAviso", admin, { id: "a_inexistente" }).erro.codigo).toBe("sem-datas");
    });

    it("creates the avisos tab on first use in sheets made before it", () => {
      const { chamar, usuario, abas } = montar();
      abas.delete("avisos");
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      expect(chamar("avisos", ana).dados).toEqual([]);
      expect(abas.get("avisos")!.linhas[0]).toEqual([
        "id",
        "texto",
        "criado_por",
        "nome_autor",
        "criado_em",
      ]);
    });
  });

  describe("anexos", () => {
    it("creates the anexos tab on first use with the initial UERJ resolution", () => {
      const { chamar, usuario, abas } = montar();
      abas.delete("anexos");
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const lista = chamar("anexos", ana).dados;
      expect(lista).toHaveLength(1);
      expect(lista[0]).toMatchObject({
        id: "deliberacao-uerj-12-2023",
        titulo: "Deliberação UERJ nº12/2023",
      });
      expect(abas.get("anexos")!.linhas[0]).toEqual([
        "id",
        "titulo",
        "descricao",
        "url",
        "categoria",
        "atualizado_em",
        "atualizado_por",
      ]);
    });

    it("lets only admins create, edit, and delete anexos, validating URLs and escaping formulas", () => {
      const { chamar, usuario, abas } = montar();
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");

      expect(
        chamar("salvarAnexo", ana, { anexo: { titulo: "Oi", url: "https://a.com/x.pdf" } }).erro.codigo,
      ).toBe("sem-permissao");
      expect(
        chamar("salvarAnexo", admin, { anexo: { titulo: "", url: "https://a.com/x.pdf" } }).erro.codigo,
      ).toBe("dados-invalidos");
      expect(
        chamar("salvarAnexo", admin, { anexo: { titulo: "Mal", url: "javascript:alert(1)" } }).erro
          .codigo,
      ).toBe("dados-invalidos");

      const criado = chamar("salvarAnexo", admin, {
        anexo: {
          titulo: "=Formula",
          descricao: "Resumo",
          url: "https://exemplo.com/a.pdf",
          categoria: "Normas",
        },
      }).dados;
      expect(criado).toMatchObject({
        titulo: "=Formula",
        descricao: "Resumo",
        url: "https://exemplo.com/a.pdf",
        categoria: "Normas",
      });
      const linhaCriada = abas.get("anexos")!.linhas[2];
      expect(linhaCriada[1]).toBe("'=Formula");

      const editado = chamar("salvarAnexo", admin, {
        anexo: { id: criado.id, titulo: "Editado", url: "https://exemplo.com/b.pdf" },
      }).dados;
      expect(editado).toMatchObject({
        id: criado.id,
        titulo: "Editado",
        url: "https://exemplo.com/b.pdf",
      });
      expect(editado.descricao).toBeUndefined();

      expect(chamar("apagarAnexo", ana, { id: criado.id }).erro.codigo).toBe("sem-permissao");
      const restantes = chamar("apagarAnexo", admin, { id: criado.id }).dados;
      expect(restantes.some((a: { id: string }) => a.id === criado.id)).toBe(false);
      expect(chamar("apagarAnexo", admin, { id: "d_inexistente" }).erro.codigo).toBe("sem-datas");
    });
  });

  describe("privacidade", () => {
    it("hides other students' e-mails from non-admins", () => {
      const { chamar, usuario } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const julia = usuario("julia.campos@gmail.com", "Julia Campos");
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      chamar("reservar", ana, { pedido: pedido() });

      const vistaJulia = chamar("ocupacao", julia).dados[0];
      expect(vistaJulia.emailDiscente).toBeUndefined();
      expect(vistaJulia.criadoPor).toBeUndefined();
      expect(JSON.stringify(chamar("ocupacao", julia))).not.toContain("ana.souza@gmail.com");
      expect(chamar("ocupacao", ana).dados[0].emailDiscente).toBe("ana.souza@gmail.com");
      expect(chamar("ocupacao", admin).dados[0].emailDiscente).toBe("ana.souza@gmail.com");
    });

    it("lists enabled users only for admins", () => {
      const { chamar, usuario } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      usuario("pendente@gmail.com", "Pendente", { habilitado: false });
      expect(chamar("usuarios", ana).erro.codigo).toBe("sem-permissao");
      expect(chamar("usuarios", admin).dados.map((u: { email: string }) => u.email)).toEqual([
        "ana.souza@gmail.com",
        "coordenacao.ppg@gmail.com",
      ]);
    });
  });

  describe("cancelar", () => {
    it("lets only the owner or an admin cancel", () => {
      const { chamar, usuario } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const julia = usuario("julia.campos@gmail.com", "Julia Campos");
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });
      const { id } = chamar("reservar", ana, {
        pedido: pedido({ regra: { modo: "periodo", inicio: "2027-03-17", fim: "2027-03-19" } }),
      }).dados.reserva;

      expect(chamar("cancelar", julia, { id }).erro.codigo).toBe("sem-permissao");
      expect(chamar("cancelar", admin, { id, datas: ["2027-03-18"] }).dados.excecoes).toEqual([
        "2027-03-18",
      ]);
      expect(chamar("cancelar", ana, { id }).dados.status).toBe("cancelada");
      expect(chamar("ocupacao", ana).dados).toEqual([]);
    });

    it("keeps past days in the history when cancelling everything", () => {
      const { chamar, usuario, abas } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      abas
        .get("reservas")!
        .appendRow([
          "r_antiga",
          "2027-1",
          1,
          "Ana Souza",
          "mestrado",
          "",
          "ana.souza@gmail.com",
          "ana.souza@gmail.com",
          "manha",
          "periodo",
          "2027-03-15",
          "2027-03-17",
          "",
          "",
          "",
          "",
          "ativa",
          "",
          "",
        ]);

      const atualizada = chamar("cancelar", ana, { id: "r_antiga" }).dados;
      expect(atualizada.excecoes).toEqual(["2027-03-16", "2027-03-17"]);
      expect(atualizada.status).toBe("ativa");
      expect(abas.get("reservas")!.objetos()[0]).toMatchObject({
        excecoes: "2027-03-16;2027-03-17",
        status: "ativa",
      });
      expect(chamar("cancelar", ana, { id: "r_antiga" }).erro.codigo).toBe("sem-datas");
    });

    it("reports a missing reservation", () => {
      const { chamar, usuario } = montar();
      expect(
        chamar("cancelar", usuario("ana.souza@gmail.com", "Ana"), { id: "r_nada" }).erro.codigo,
      ).toBe("sem-datas");
    });
  });

  describe("avisarEstoque e calendario", () => {
    it("lets any enabled student flag an out-of-stock item and clears it when admin saves stock", () => {
      const { chamar, usuario } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });

      chamar("salvarEstoque", admin, { itens: [{ item: "Galões de água", quantidade: 2 }] });
      const sinalizado = chamar("avisarEstoque", ana, { item: "Galões de água" });
      expect(sinalizado.ok).toBe(true);
      expect(sinalizado.dados[0]).toMatchObject({
        item: "Galões de água",
        quantidade: 2,
        avisoFalta: "Sinalizado por Ana",
      });

      const atualizado = chamar("salvarEstoque", admin, {
        itens: [{ item: "Galões de água", quantidade: 5 }],
      });
      expect(atualizado.dados[0].avisoFalta).toBeUndefined();
    });

    it("lists seeded academic events and lets admins create and delete events", () => {
      const { chamar, usuario } = montar();
      const ana = usuario("ana.souza@gmail.com", "Ana Souza");
      const admin = usuario("coordenacao.ppg@gmail.com", "Coordenação", { admin: true });

      const inicial = chamar("calendario", ana);
      expect(inicial.ok).toBe(true);
      expect(inicial.dados.length).toBeGreaterThanOrEqual(4);

      expect(
        chamar("salvarEventoCalendario", ana, {
          evento: { titulo: "Prova Extra", tipo: "prova", data: "2027-05-10" },
        }).erro.codigo,
      ).toBe("sem-permissao");

      const criado = chamar("salvarEventoCalendario", admin, {
        evento: { titulo: "Prova Extra", tipo: "prova", data: "2027-05-10", disciplina: "Otimização" },
      });
      expect(criado.ok).toBe(true);
      expect(criado.dados).toMatchObject({
        titulo: "Prova Extra",
        tipo: "prova",
        data: "2027-05-10",
        disciplina: "Otimização",
      });

      const aposApagar = chamar("apagarEventoCalendario", admin, { id: criado.dados.id });
      expect(aposApagar.ok).toBe(true);
      expect(aposApagar.dados.some((e: { id: string }) => e.id === criado.dados.id)).toBe(false);
    });
  });
});
