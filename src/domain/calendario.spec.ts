import { SEMESTRE } from "../config/app";
import { momentoPadrao, turnoEm } from "./calendario";

/** Horário de Brasília (UTC-3) como Date. */
const em = (iso: string) => new Date(`${iso}:00-03:00`);

describe("turnoEm", () => {
  it("maps minutes of the day to the shift", () => {
    expect(turnoEm(7 * 60 + 59)).toBeNull();
    expect(turnoEm(8 * 60)).toBe("manha");
    expect(turnoEm(12 * 60)).toBe("tarde");
    expect(turnoEm(17 * 60 + 59)).toBe("tarde");
    expect(turnoEm(18 * 60)).toBe("noite");
    expect(turnoEm(22 * 60)).toBeNull();
  });
});

describe("momentoPadrao", () => {
  it("shows the current afternoon on a Tuesday at 14h", () => {
    const m = momentoPadrao(SEMESTRE, em("2027-03-16T14:32"));
    expect(m).toMatchObject({
      data: "2027-03-16",
      turno: "tarde",
      situacao: "agora",
      minutos: 14 * 60 + 32,
    });
  });

  it("shows the next morning after 22h", () => {
    expect(momentoPadrao(SEMESTRE, em("2027-03-16T23:10"))).toMatchObject({
      data: "2027-03-17",
      turno: "manha",
      situacao: "fora-horario",
    });
  });

  it("shows the same morning before 8h", () => {
    expect(momentoPadrao(SEMESTRE, em("2027-03-16T06:00"))).toMatchObject({
      data: "2027-03-16",
      turno: "manha",
      situacao: "fora-horario",
    });
  });

  it("jumps from Friday night to Monday morning", () => {
    expect(momentoPadrao(SEMESTRE, em("2027-03-19T22:30"))).toMatchObject({
      data: "2027-03-22",
      turno: "manha",
    });
  });

  it("jumps from a weekend or holiday to the next school day", () => {
    expect(momentoPadrao(SEMESTRE, em("2027-03-20T10:00"))).toMatchObject({
      data: "2027-03-22",
      situacao: "sem-expediente",
    });
    expect(momentoPadrao(SEMESTRE, em("2027-04-21T10:00"))).toMatchObject({
      data: "2027-04-22",
      situacao: "sem-expediente",
    });
  });

  it("shows the first school day before the semester starts", () => {
    expect(momentoPadrao(SEMESTRE, em("2026-12-02T10:00"))).toMatchObject({
      data: "2027-03-01",
      turno: "manha",
      situacao: "antes-semestre",
    });
  });

  it("shows the last school day after the semester ends", () => {
    expect(momentoPadrao(SEMESTRE, em("2027-08-10T10:00"))).toMatchObject({
      data: "2027-07-30",
      situacao: "apos-semestre",
    });
  });
});
