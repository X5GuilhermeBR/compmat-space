import { SEMESTRE } from "../config/app";
import { NUMEROS_BAIAS } from "../config/planta";
import { conflitos, datasDaReserva } from "../domain/reservas";
import { TURNOS } from "../domain/tipos";
import { dadosIniciais } from "./mock";
import { MockRepositorio } from "./mockRepositorio";

describe("demo data", () => {
  const { usuarios, reservas } = dadosIniciais();

  it("has no conflicting reservations", () => {
    for (const r of reservas) {
      const outras = reservas.filter((x) => x.id !== r.id);
      expect(
        conflitos(
          { baia: r.baia, turnos: r.turnos, datas: datasDaReserva(r, SEMESTRE) },
          outras,
          SEMESTRE,
        ),
      ).toEqual([]);
    }
  });

  it("uses one desk per student and only existing desks", () => {
    const baiaPorEmail = new Map<string, Set<number>>();
    for (const r of reservas) {
      expect(NUMEROS_BAIAS).toContain(r.baia);
      baiaPorEmail.set(r.emailDiscente!, (baiaPorEmail.get(r.emailDiscente!) ?? new Set()).add(r.baia));
    }
    for (const baias of baiaPorEmail.values()) expect(baias.size).toBe(1);
  });

  it("only books for enabled users", () => {
    for (const r of reservas)
      expect(usuarios.find((u) => u.email === r.emailDiscente)?.habilitado).toBe(true);
  });

  it("covers every shift", () => {
    for (const t of TURNOS) expect(reservas.some((r) => r.turnos.includes(t))).toBe(true);
  });
});

describe("MockRepositorio", () => {
  beforeEach(() => localStorage.clear());

  it("creates an unknown gmail account as pending and refuses other domains", async () => {
    const repo = new MockRepositorio(0);
    await expect(repo.entrar("alguem@outlook.com")).rejects.toThrow("@gmail.com");
    const u = await repo.entrar("Nova.Pessoa@gmail.com");
    expect(u).toMatchObject({ email: "nova.pessoa@gmail.com", habilitado: false, admin: false });
    await expect(repo.ocupacao()).rejects.toThrow("não foi liberado");
  });

  it("hides other students' e-mails from a student", async () => {
    const repo = new MockRepositorio(0);
    await repo.entrar("ana.souza@gmail.com");
    const lista = await repo.ocupacao();
    expect(
      lista.filter((r) => r.emailDiscente).every((r) => r.emailDiscente === "ana.souza@gmail.com"),
    ).toBe(true);
  });

  it("persists a reservation across instances", async () => {
    const repo = new MockRepositorio(0);
    await repo.entrar("julia.campos@gmail.com");
    await repo.reservar({
      emailDiscente: "julia.campos@gmail.com",
      nomeDiscente: "Júlia Campos",
      nivel: "mestrado",
      baia: 21,
      turnos: ["manha"],
      regra: { modo: "periodo", inicio: SEMESTRE.inicio, fim: SEMESTRE.fim },
      aceitarParcial: false,
    });
    const outra = new MockRepositorio(0);
    expect(
      (await outra.ocupacao()).some(
        (r) => r.baia === 21 && r.emailDiscente === "julia.campos@gmail.com",
      ),
    ).toBe(true);
  });
});

describe("MockRepositorio rules shared with the Apps Script", () => {
  beforeEach(() => localStorage.clear());

  it("takes the name from the registration and only accepts listed advisors", async () => {
    const repo = new MockRepositorio(0);
    await repo.entrar("julia.campos@gmail.com");
    const pedido = {
      emailDiscente: "julia.campos@gmail.com",
      nomeDiscente: "Outra Pessoa",
      nivel: "mestrado" as const,
      baia: 21,
      turnos: ["noite" as const],
      regra: { modo: "unico" as const, data: "2027-07-30" },
      aceitarParcial: false,
    };
    await expect(repo.reservar({ ...pedido, orientador: "Prof. Inventado" })).rejects.toMatchObject({
      codigo: "dados-invalidos",
    });
    const [primeiro] = await repo.orientadores();
    const { reserva } = await repo.reservar({ ...pedido, orientador: primeiro });
    expect(reserva.nomeDiscente).toBe("Júlia Campos");
    expect(reserva.orientador).toBe(primeiro);
  });

  it("lets only admins list everyone and switch access, never their own", async () => {
    const repo = new MockRepositorio(0);
    await repo.entrar("nova.pessoa@gmail.com", "Nova Pessoa");
    await repo.entrar("ana.souza@gmail.com");
    await expect(repo.todosUsuarios()).rejects.toMatchObject({ codigo: "sem-permissao" });
    await expect(repo.definirHabilitado("nova.pessoa@gmail.com", true)).rejects.toMatchObject({
      codigo: "sem-permissao",
    });

    await repo.entrar("coordenacao.ppg@gmail.com");
    const todos = await repo.todosUsuarios();
    expect(todos.find((u) => u.email === "nova.pessoa@gmail.com")).toMatchObject({ habilitado: false });
    // pendentes primeiro
    const primeiroLiberado = todos.findIndex((u) => u.habilitado);
    expect(todos.slice(primeiroLiberado).every((u) => u.habilitado)).toBe(true);
    expect((await repo.definirHabilitado("nova.pessoa@gmail.com", true)).habilitado).toBe(true);
    expect((await repo.usuariosHabilitados()).some((u) => u.email === "nova.pessoa@gmail.com")).toBe(
      true,
    );
    await expect(repo.definirHabilitado("coordenacao.ppg@gmail.com", false)).rejects.toMatchObject({
      codigo: "sem-permissao",
    });
  });

  it("shows the room stock to signed-in users", async () => {
    const repo = new MockRepositorio(0);
    await repo.entrar("ana.souza@gmail.com");
    const itens = await repo.estoque();
    expect(itens.map((i) => i.item)).toEqual(["Galões de água", "Pacotes de café"]);
  });

  it("lets only admins save the room stock", async () => {
    const repo = new MockRepositorio(0);
    await repo.entrar("ana.souza@gmail.com");
    await expect(repo.salvarEstoque([{ item: "Café", quantidade: 1 }])).rejects.toMatchObject({
      codigo: "sem-permissao",
    });
    await repo.entrar("coordenacao.ppg@gmail.com");
    expect(await repo.salvarEstoque([{ item: " Café ", quantidade: 4 }])).toEqual([
      { item: "Café", quantidade: 4 },
    ]);
    expect(await repo.estoque()).toEqual([{ item: "Café", quantidade: 4 }]);
  });

  it("keeps the mural to three notices published by admins", async () => {
    const repo = new MockRepositorio(0);
    await repo.entrar("ana.souza@gmail.com");
    expect((await repo.avisos()).length).toBeGreaterThan(0);
    await expect(repo.publicarAviso("Oi")).rejects.toMatchObject({ codigo: "sem-permissao" });

    await repo.entrar("coordenacao.ppg@gmail.com");
    for (const a of await repo.avisos()) await repo.apagarAviso(a.id);
    await repo.publicarAviso("Um");
    await repo.publicarAviso("Dois");
    const terceiro = await repo.publicarAviso("Três");
    await expect(repo.publicarAviso("Quatro")).rejects.toMatchObject({ codigo: "limite-avisos" });
    expect(await repo.apagarAviso(terceiro.id)).toHaveLength(2);
  });

  it("lets only admins create, edit, and delete anexos", async () => {
    const repo = new MockRepositorio(0);
    await repo.entrar("ana.souza@gmail.com");
    const iniciais = await repo.anexos();
    expect(iniciais.map((a) => a.titulo)).toContain("Deliberação UERJ nº12/2023");
    await expect(
      repo.salvarAnexo({ titulo: "X", url: "https://exemplo.com/x.pdf" }),
    ).rejects.toMatchObject({ codigo: "sem-permissao" });
    await expect(repo.apagarAnexo(iniciais[0].id)).rejects.toMatchObject({ codigo: "sem-permissao" });

    await repo.entrar("coordenacao.ppg@gmail.com");
    const criado = await repo.salvarAnexo({
      titulo: "  Manual  ",
      descricao: "Guia rápido",
      url: "https://exemplo.com/manual.pdf",
      categoria: "Tutoriais",
    });
    expect(criado).toMatchObject({ titulo: "Manual", descricao: "Guia rápido", categoria: "Tutoriais" });
    const editado = await repo.salvarAnexo({
      id: criado.id,
      titulo: "Manual v2",
      url: "https://exemplo.com/manual-v2.pdf",
    });
    expect(editado).toMatchObject({
      id: criado.id,
      titulo: "Manual v2",
      url: "https://exemplo.com/manual-v2.pdf",
    });
    expect(editado.descricao).toBeUndefined();
    const restantes = await repo.apagarAnexo(criado.id);
    expect(restantes.some((a) => a.id === criado.id)).toBe(false);
  });
});
