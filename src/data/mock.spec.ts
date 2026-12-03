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
      expect(conflitos({ baia: r.baia, turnos: r.turnos, datas: datasDaReserva(r, SEMESTRE) }, outras, SEMESTRE)).toEqual([]);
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
    for (const r of reservas) expect(usuarios.find((u) => u.email === r.emailDiscente)?.habilitado).toBe(true);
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
    expect(lista.filter((r) => r.emailDiscente).every((r) => r.emailDiscente === "ana.souza@gmail.com")).toBe(true);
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
    expect((await outra.ocupacao()).some((r) => r.baia === 21 && r.emailDiscente === "julia.campos@gmail.com")).toBe(true);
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
    await expect(repo.reservar({ ...pedido, orientador: "Prof. Inventado" })).rejects.toMatchObject({ codigo: "dados-invalidos" });
    const [primeiro] = await repo.orientadores();
    const { reserva } = await repo.reservar({ ...pedido, orientador: primeiro });
    expect(reserva.nomeDiscente).toBe("Júlia Campos");
    expect(reserva.orientador).toBe(primeiro);
  });
});
