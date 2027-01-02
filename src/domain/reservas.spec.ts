import { SEMESTRE } from "../config/app";
import { conflitos, expandirRegra, iniciais, ocupacaoEm } from "./reservas";
import type { Reserva } from "./tipos";

const reserva = (parcial: Partial<Reserva>): Reserva => ({
  id: "r1",
  semestre: "2027-1",
  baia: 7,
  nomeDiscente: "Ana Souza",
  nivel: "mestrado",
  emailDiscente: "ana@gmail.com",
  turnos: ["tarde"],
  regra: { modo: "semana", inicio: "2027-03-01", fim: "2027-03-31", diasSemana: [1, 3] },
  excecoes: [],
  status: "ativa",
  criadoEm: "",
  atualizadoEm: "",
  ...parcial,
});

describe("expandirRegra", () => {
  it("keeps a single school day and drops a weekend day", () => {
    expect(expandirRegra({ modo: "unico", data: "2027-03-03" }, SEMESTRE)).toEqual(["2027-03-03"]);
    expect(expandirRegra({ modo: "unico", data: "2027-03-06" }, SEMESTRE)).toEqual([]);
  });

  it("sorts, dedupes and filters loose dates", () => {
    expect(
      expandirRegra(
        { modo: "avulsas", datas: ["2027-03-10", "2027-03-03", "2027-03-10", "2027-03-07"] },
        SEMESTRE,
      ),
    ).toEqual(["2027-03-03", "2027-03-10"]);
  });

  it("covers every school day of a period and skips holidays", () => {
    const datas = expandirRegra({ modo: "periodo", inicio: "2027-03-22", fim: "2027-03-28" }, SEMESTRE);
    expect(datas).toEqual(["2027-03-22", "2027-03-23", "2027-03-24", "2027-03-25"]);
  });

  it("keeps only the chosen weekdays", () => {
    const datas = expandirRegra(
      { modo: "semana", inicio: "2027-03-01", fim: "2027-03-14", diasSemana: [1, 3] },
      SEMESTRE,
    );
    expect(datas).toEqual(["2027-03-01", "2027-03-03", "2027-03-08", "2027-03-10"]);
  });

  it("alternates school days for every other day, skipping weekends", () => {
    const datas = expandirRegra(
      { modo: "intervalo", inicio: "2027-03-01", fim: "2027-03-12", intervalo: 2 },
      SEMESTRE,
    );
    expect(datas).toEqual(["2027-03-01", "2027-03-03", "2027-03-05", "2027-03-09", "2027-03-11"]);
  });

  it("never goes past the semester", () => {
    const datas = expandirRegra({ modo: "periodo", inicio: "2027-07-29", fim: "2027-08-10" }, SEMESTRE);
    expect(datas).toEqual(["2027-07-29", "2027-07-30"]);
  });
});

describe("ocupacaoEm", () => {
  it("returns the occupant only on the reserved weekdays and shifts", () => {
    const reservas = [reserva({})];
    expect(ocupacaoEm(reservas, SEMESTRE, "2027-03-01", "tarde").get(7)?.nomeDiscente).toBe("Ana Souza");
    expect(ocupacaoEm(reservas, SEMESTRE, "2027-03-01", "manha").size).toBe(0);
    expect(ocupacaoEm(reservas, SEMESTRE, "2027-03-02", "tarde").size).toBe(0);
  });

  it("ignores exception dates and cancelled reservations", () => {
    expect(
      ocupacaoEm([reserva({ excecoes: ["2027-03-01"] })], SEMESTRE, "2027-03-01", "tarde").size,
    ).toBe(0);
    expect(ocupacaoEm([reserva({ status: "cancelada" })], SEMESTRE, "2027-03-03", "tarde").size).toBe(0);
  });
});

describe("conflitos", () => {
  it("lists overlapping dates on the same desk and shift", () => {
    const lista = conflitos(
      { baia: 7, turnos: ["tarde", "noite"], datas: ["2027-03-01", "2027-03-02"] },
      [reserva({})],
      SEMESTRE,
    );
    expect(lista.map((c) => [c.data, c.turno])).toEqual([["2027-03-01", "tarde"]]);
  });

  it("ignores another desk or another shift", () => {
    expect(
      conflitos({ baia: 8, turnos: ["tarde"], datas: ["2027-03-01"] }, [reserva({})], SEMESTRE),
    ).toEqual([]);
    expect(
      conflitos({ baia: 7, turnos: ["manha"], datas: ["2027-03-01"] }, [reserva({})], SEMESTRE),
    ).toEqual([]);
  });
});

describe("iniciais", () => {
  it("uses first and last name, ignoring connectors", () => {
    expect(iniciais("Ana Souza")).toBe("AS");
    expect(iniciais("João da Silva")).toBe("JS");
    expect(iniciais("Marcos")).toBe("M");
  });
});
