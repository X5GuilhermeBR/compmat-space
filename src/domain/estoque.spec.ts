import { descreverAgua, ehAgua, emEstoque, validarEstoque } from "./estoque";

describe("estoque da sala", () => {
  it("keeps one water jug in use and counts the rest as stock", () => {
    expect(descreverAgua(5)).toBe("1 em uso + 4 em estoque");
    expect(descreverAgua(2)).toBe("1 em uso + 1 em estoque");
    expect(descreverAgua(1)).toBe("1 em uso + nenhum em estoque");
    expect(descreverAgua(0)).toBeNull();
    expect(descreverAgua(null)).toBeNull();
    expect(emEstoque({ item: "Galões de água", quantidade: 5 })).toBe(4);
    expect(emEstoque({ item: "Pacotes de café", quantidade: 5 })).toBe(5);
  });

  it("recognizes water by name", () => {
    expect(ehAgua("Galões de água")).toBe(true);
    expect(ehAgua("Agua mineral")).toBe(true);
    expect(ehAgua("Pacotes de café")).toBe(false);
  });

  it("trims names and refuses empty, repeated or invalid entries", () => {
    expect(validarEstoque([{ item: " Café ", quantidade: 2, observacao: "  " }])).toEqual([
      { item: "Café", quantidade: 2 },
    ]);
    expect(() => validarEstoque([{ item: " ", quantidade: 1 }])).toThrow("Dê um nome");
    expect(() => validarEstoque([{ item: "Café", quantidade: -1 }])).toThrow("inválida");
    expect(() =>
      validarEstoque([
        { item: "Café", quantidade: 1 },
        { item: "CAFÉ", quantidade: 1 },
      ]),
    ).toThrow("duas vezes");
  });
});
