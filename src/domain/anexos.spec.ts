import { ehUrlAnexoValida, validarAnexo } from "./anexos";

describe("anexos", () => {
  it("accepts https, http, and local ./documentos/ paths while blocking unsafe schemes", () => {
    expect(ehUrlAnexoValida("https://exemplo.com/a.pdf")).toBe(true);
    expect(ehUrlAnexoValida("http://exemplo.com/a.pdf")).toBe(true);
    expect(ehUrlAnexoValida("./documentos/regimento.pdf")).toBe(true);
    expect(ehUrlAnexoValida("./documentos/../segredo.pdf")).toBe(false);
    expect(ehUrlAnexoValida("javascript:alert(1)")).toBe(false);
    expect(ehUrlAnexoValida("data:text/html,hi")).toBe(false);
  });

  it("normalizes and validates fields", () => {
    expect(
      validarAnexo({
        titulo: "  Deliberação   UERJ  ",
        descricao: " Linha 1\r\nLinha 2 ",
        url: "  https://ccomp.ime.uerj.br/a.pdf  ",
        categoria: "  Normas  ",
      }),
    ).toEqual({
      titulo: "Deliberação UERJ",
      descricao: "Linha 1\nLinha 2",
      url: "https://ccomp.ime.uerj.br/a.pdf",
      categoria: "Normas",
    });

    expect(() => validarAnexo({ titulo: " ", url: "https://a.com/x.pdf" })).toThrow(/título/i);
    expect(() => validarAnexo({ titulo: "Ok", url: "javascript:alert(1)" })).toThrow(/https/i);
  });
});
