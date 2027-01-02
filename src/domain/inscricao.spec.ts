import { DISCIPLINAS_COMPMAT, METADADOS_COMPETENCIAS } from "../config/disciplinas";
import {
  COMPETENCIAS_INSCRICAO,
  detectarConflitosHorario,
  extrairTemposUerj,
  filtrarDisciplinasCatalogo,
} from "./inscricao";

describe("Catálogo e regras de Inscrição em Disciplinas", () => {
  it("supports competencias 2026/2, 2027/1, and 2027/2 with data only for 2026/2", () => {
    expect(COMPETENCIAS_INSCRICAO).toEqual(["2026/2", "2027/1", "2027/2"]);
    expect(METADADOS_COMPETENCIAS["2026/2"].disponivel).toBe(true);
    expect(METADADOS_COMPETENCIAS["2027/1"].disponivel).toBe(false);
    expect(METADADOS_COMPETENCIAS["2027/2"].disponivel).toBe(false);

    expect(
      filtrarDisciplinasCatalogo(DISCIPLINAS_COMPMAT, { competencia: "2026/2" }).length,
    ).toBeGreaterThan(15);
    expect(filtrarDisciplinasCatalogo(DISCIPLINAS_COMPMAT, { competencia: "2027/1" })).toEqual([]);
    expect(filtrarDisciplinasCatalogo(DISCIPLINAS_COMPMAT, { competencia: "2027/2" })).toEqual([]);
  });

  it("distinguishes mandatory and elective courses between Mestrado and Doutorado", () => {
    const obrigMestrado = filtrarDisciplinasCatalogo(DISCIPLINAS_COMPMAT, {
      competencia: "2026/2",
      nivel: "mestrado",
      natureza: "obrigatoria",
    });
    expect(obrigMestrado.map((d) => d.codigo)).toEqual(["IME02701", "IME04727"]);

    const obrigDoutorado = filtrarDisciplinasCatalogo(DISCIPLINAS_COMPMAT, {
      competencia: "2026/2",
      nivel: "doutorado",
      natureza: "obrigatoria",
    });
    expect(obrigDoutorado.map((d) => d.codigo)).toEqual(["IME02701", "IME04727", "IME05702"]);

    const eletivasMestrado = filtrarDisciplinasCatalogo(DISCIPLINAS_COMPMAT, {
      competencia: "2026/2",
      nivel: "mestrado",
      natureza: "eletiva",
    });
    expect(eletivasMestrado.some((d) => d.codigo === "IME05702")).toBe(true);
    expect(eletivasMestrado.some((d) => d.codigo === "IME998131")).toBe(false);

    const eletivasDoutorado = filtrarDisciplinasCatalogo(DISCIPLINAS_COMPMAT, {
      competencia: "2026/2",
      nivel: "doutorado",
      natureza: "eletiva",
    });
    expect(eletivasDoutorado.some((d) => d.codigo === "IME05702")).toBe(false);
    expect(eletivasDoutorado.some((d) => d.codigo === "IME998131")).toBe(true);
  });

  it("parses UERJ schedule codes and detects overlaps unless marked as aproveitamento", () => {
    expect(extrairTemposUerj("2ª e 4ª T3-T4")).toEqual(["2-T3", "2-T4", "4-T3", "4-T4"]);
    expect(extrairTemposUerj("5ª T5-N2")).toEqual(["5-T5", "5-T6", "5-N1", "5-N2"]);
    expect(extrairTemposUerj("6ª M1-M4")).toEqual(["6-M1", "6-M2", "6-M3", "6-M4"]);
    expect(extrairTemposUerj(undefined)).toEqual([]);

    const algLinear = DISCIPLINAS_COMPMAT.find((d) => d.codigo === "IME02701")!;
    const modMat = DISCIPLINAS_COMPMAT.find((d) => d.codigo === "IME00706(2)")!;

    const comChoque = detectarConflitosHorario([
      { ...algLinear, aproveitamento: false },
      { ...modMat, aproveitamento: false },
    ]);
    expect(comChoque.get("IME02701")).toContain(modMat.nome);

    const semChoque = detectarConflitosHorario([
      { ...algLinear, aproveitamento: true },
      { ...modMat, aproveitamento: false },
    ]);
    expect(semChoque.size).toBe(0);
  });
});
