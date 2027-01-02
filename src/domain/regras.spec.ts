import { SEMESTRE } from "../config/app";
import {
  cancelarReserva,
  ErroRegra,
  filtrarPrivacidade,
  planejarReserva,
  type PedidoReserva,
} from "./regras";
import type { Reserva, Usuario } from "./tipos";

const ana: Usuario = { email: "ana@gmail.com", nome: "Ana", habilitado: true, admin: false };
const bruno: Usuario = { email: "bruno@gmail.com", nome: "Bruno", habilitado: true, admin: false };
const admin: Usuario = { email: "coord@gmail.com", nome: "Coord", habilitado: true, admin: true };
const pendente: Usuario = { email: "novo@gmail.com", nome: "Novo", habilitado: false, admin: false };
const usuarios = [ana, bruno, admin, pendente];
const hoje = "2027-03-01";

const pedido = (parcial: Partial<PedidoReserva> = {}): PedidoReserva => ({
  emailDiscente: ana.email,
  nomeDiscente: "Ana Souza",
  nivel: "mestrado",
  baia: 7,
  turnos: ["tarde"],
  regra: { modo: "semana", inicio: "2027-03-01", fim: "2027-03-12", diasSemana: [1, 3] },
  aceitarParcial: false,
  ...parcial,
});

const reservaDe = (u: Usuario, parcial: Partial<Reserva> = {}): Reserva => ({
  id: `r_${u.nome}`,
  semestre: "2027-1",
  baia: 7,
  nomeDiscente: u.nome,
  nivel: "doutorado",
  emailDiscente: u.email,
  turnos: ["tarde"],
  regra: { modo: "unico", data: "2027-03-03" },
  excecoes: [],
  status: "ativa",
  criadoEm: "",
  atualizadoEm: "",
  ...parcial,
});

const planejar = (p: PedidoReserva, autor: Usuario, reservas: Reserva[] = []) =>
  planejarReserva(p, { autor, usuarios, reservas, semestre: SEMESTRE, hoje });

const codigoDoErro = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return (e as ErroRegra).codigo;
  }
  return null;
};

describe("planejarReserva", () => {
  it("plans every date of the rule when the desk is free", () => {
    expect(planejar(pedido(), ana).datas).toEqual([
      "2027-03-01",
      "2027-03-03",
      "2027-03-08",
      "2027-03-10",
    ]);
  });

  it("refuses a user that is not enabled", () => {
    expect(codigoDoErro(() => planejar(pedido({ emailDiscente: pendente.email }), pendente))).toBe(
      "nao-habilitado",
    );
  });

  it("refuses a student booking for someone else", () => {
    expect(codigoDoErro(() => planejar(pedido({ emailDiscente: bruno.email }), ana))).toBe(
      "sem-permissao",
    );
  });

  it("lets an admin book for an enabled user but not for a pending one", () => {
    expect(planejar(pedido({ emailDiscente: bruno.email }), admin).datas).toHaveLength(4);
    expect(codigoDoErro(() => planejar(pedido({ emailDiscente: pendente.email }), admin))).toBe(
      "discente-inexistente",
    );
  });

  it("refuses a second desk for the same student", () => {
    const atual = reservaDe(ana, { baia: 3, regra: { modo: "unico", data: "2027-03-05" } });
    expect(codigoDoErro(() => planejar(pedido(), ana, [atual]))).toBe("outra-baia");
  });

  it("limits a student to two active bookings", () => {
    const duas = [
      reservaDe(ana, { id: "r_1", turnos: ["manha"], regra: { modo: "unico", data: "2027-03-02" } }),
      reservaDe(ana, { id: "r_2", turnos: ["noite"], regra: { modo: "unico", data: "2027-03-04" } }),
    ];
    expect(codigoDoErro(() => planejar(pedido(), ana, duas))).toBe("limite-reservas");
    expect(() => planejar(pedido(), ana, duas)).toThrow(/2 reservas ativas/);
    // uma delas só tem dias que já passaram: não conta
    const umaPassada = [
      duas[0],
      reservaDe(ana, { id: "r_3", turnos: ["noite"], regra: { modo: "unico", data: "2027-02-26" } }),
    ];
    expect(planejar(pedido(), ana, umaPassada).datas).toHaveLength(4);
  });

  it("does not limit admins", () => {
    const duas = [
      reservaDe(admin, { id: "r_1", turnos: ["manha"], regra: { modo: "unico", data: "2027-03-02" } }),
      reservaDe(admin, { id: "r_2", turnos: ["noite"], regra: { modo: "unico", data: "2027-03-04" } }),
    ];
    expect(planejar(pedido({ emailDiscente: admin.email }), admin, duas).datas).toHaveLength(4);
  });

  it("allows more days on the same desk", () => {
    const atual = reservaDe(ana, { turnos: ["manha"] });
    expect(planejar(pedido(), ana, [atual]).datas).toHaveLength(4);
  });

  it("refuses partial conflicts unless the student accepts only the free dates", () => {
    const ocupada = reservaDe(bruno);
    expect(codigoDoErro(() => planejar(pedido(), ana, [ocupada]))).toBe("conflito");

    const plano = planejar(pedido({ aceitarParcial: true }), ana, [ocupada]);
    expect(plano.datas).toEqual(["2027-03-01", "2027-03-08", "2027-03-10"]);
    expect(plano.ocupadas).toEqual(["2027-03-03"]);
    expect(plano.excecoes).toEqual(["2027-03-03"]);
  });

  it("refuses when every date is taken", () => {
    const ocupada = reservaDe(bruno, {
      regra: { modo: "periodo", inicio: "2027-03-01", fim: "2027-03-31" },
    });
    expect(codigoDoErro(() => planejar(pedido({ aceitarParcial: true }), ana, [ocupada]))).toBe(
      "conflito",
    );
  });

  it("ignores past dates and refuses a rule with only past dates", () => {
    const plano = planejarReserva(pedido(), {
      autor: ana,
      usuarios,
      reservas: [],
      semestre: SEMESTRE,
      hoje: "2027-03-04",
    });
    expect(plano.datas).toEqual(["2027-03-08", "2027-03-10"]);
    expect(plano.excecoes).toEqual(["2027-03-01", "2027-03-03"]);

    const passado = pedido({ regra: { modo: "unico", data: "2027-03-01" } });
    expect(
      codigoDoErro(() =>
        planejarReserva(passado, {
          autor: ana,
          usuarios,
          reservas: [],
          semestre: SEMESTRE,
          hoje: "2027-03-04",
        }),
      ),
    ).toBe("sem-datas");
  });

  it("requires the student name and at least one shift", () => {
    expect(codigoDoErro(() => planejar(pedido({ nomeDiscente: "  " }), ana))).toBe("dados-invalidos");
    expect(codigoDoErro(() => planejar(pedido({ turnos: [] }), ana))).toBe("dados-invalidos");
  });
});

describe("cancelarReserva", () => {
  const semanal = reservaDe(ana, {
    regra: { modo: "semana", inicio: "2027-03-01", fim: "2027-03-12", diasSemana: [1, 3] },
  });

  it("cancels only the chosen future days", () => {
    const r = cancelarReserva(semanal, ana, SEMESTRE, "2027-03-02", ["2027-03-01", "2027-03-08"]);
    expect(r.excecoes).toEqual(["2027-03-08"]);
    expect(r.status).toBe("ativa");
  });

  it("cancels all future days and keeps past ones as history", () => {
    const r = cancelarReserva(semanal, ana, SEMESTRE, "2027-03-02");
    expect(r.excecoes).toEqual(["2027-03-03", "2027-03-08", "2027-03-10"]);
    expect(r.status).toBe("ativa");
  });

  it("marks the reservation as cancelled when no day is left", () => {
    expect(cancelarReserva(semanal, ana, SEMESTRE, hoje).status).toBe("cancelada");
  });

  it("lets only the owner or an admin cancel", () => {
    expect(codigoDoErro(() => cancelarReserva(semanal, bruno, SEMESTRE, hoje))).toBe("sem-permissao");
    expect(cancelarReserva(semanal, admin, SEMESTRE, hoje).status).toBe("cancelada");
  });
});

describe("filtrarPrivacidade", () => {
  it("hides other students' e-mails from non-admins", () => {
    const lista = filtrarPrivacidade([reservaDe(ana), reservaDe(bruno)], ana);
    expect(lista.map((r) => r.emailDiscente)).toEqual([ana.email, undefined]);
    expect(filtrarPrivacidade([reservaDe(bruno)], admin)[0].emailDiscente).toBe(bruno.email);
  });
});
