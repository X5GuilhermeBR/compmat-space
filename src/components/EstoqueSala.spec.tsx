import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { repositorio } from "../data";
import type { ItemEstoque } from "../domain/tipos";
import { ConteudoEstoque } from "./EstoqueSala";
import { ConteudoPix } from "./PixSala";

function montar(conteudo: React.ReactNode) {
  vi.spyOn(repositorio, "estoque").mockResolvedValue([
    { item: "Galões de água", quantidade: 5 },
    { item: "Pacotes de café", quantidade: 0, observacao: "Chega na segunda" },
  ]);
  const salvar = vi
    .spyOn(repositorio, "salvarEstoque")
    .mockImplementation(async (itens: ItemEstoque[]) => itens);
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={cliente}>{conteudo}</QueryClientProvider>);
  return { salvar };
}

afterEach(() => vi.restoreAllMocks());

describe("EstoqueSala e PixSala", () => {
  it("shows the room stock to students with quick out-of-stock alerts and the Pix shortcut", async () => {
    const aoIrParaPix = vi.fn();
    montar(<ConteudoEstoque admin={false} aoIrParaPix={aoIrParaPix} />);

    expect(await screen.findByText("Galões de água")).toBeInTheDocument();
    expect(screen.getByText("1 em uso + 4 em estoque")).toBeInTheDocument();
    expect(screen.getByText("Acabou")).toBeInTheDocument();
    expect(screen.getByText("Chega na segunda")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Avisar que Galões de água acabou" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Atualizar quantidades/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Contribua via Pix/ }));
    expect(aoIrParaPix).toHaveBeenCalled();
  });

  it("lets an admin edit the stock inline", async () => {
    const { salvar } = montar(<ConteudoEstoque admin permitirEdicaoInline />);
    await userEvent.click(await screen.findByRole("button", { name: /Atualizar quantidades/ }));

    await userEvent.click(screen.getByRole("button", { name: "Menos Galões de água" }));
    expect(screen.getByText("1 em uso + 3 em estoque")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Mais Pacotes de café" }));
    await userEvent.click(screen.getByRole("button", { name: "Mais Pacotes de café" }));

    await userEvent.click(screen.getByRole("button", { name: "Adicionar item" }));
    const nomes = screen.getAllByRole("textbox", { name: "Nome do item" });
    await userEvent.type(nomes[2], "Copos");

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(salvar).toHaveBeenCalledWith([
      { item: "Galões de água", quantidade: 4 },
      { item: "Pacotes de café", quantidade: 2, observacao: "Chega na segunda" },
      { item: "Copos", quantidade: 0 },
    ]);
    expect(await screen.findByText("Copos")).toBeInTheDocument();
  });

  it("renders the Pix QR code, copy-and-paste code and download link", () => {
    montar(<ConteudoPix />);
    expect(screen.getByRole("img", { name: /QR code do Pix/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copiar Pix Copia e Cola/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Salvar QR Code/ })).toHaveAttribute("download");
    expect(screen.getByText(/Contribua com o espaço/)).toBeInTheDocument();
  });
});
