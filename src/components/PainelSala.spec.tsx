import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { repositorio } from "../data";
import type { ItemEstoque, Usuario } from "../domain/tipos";
import { PainelSala } from "./PainelSala";

const ana: Usuario = { email: "ana.souza@gmail.com", nome: "Ana Souza", habilitado: true, admin: false };
const coord: Usuario = { email: "coordenacao.ppg@gmail.com", nome: "Coordenação", habilitado: true, admin: true };

function montar(usuario: Usuario) {
  vi.spyOn(repositorio, "estoque").mockResolvedValue([
    { item: "Galões de água", quantidade: 5 },
    { item: "Pacotes de café", quantidade: 0, observacao: "Chega na segunda" },
  ]);
  const salvar = vi.spyOn(repositorio, "salvarEstoque").mockImplementation(async (itens: ItemEstoque[]) => itens);
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <PainelSala usuario={usuario} ocupacao={<p>5 de 21 mesas ocupadas</p>} />
    </QueryClientProvider>,
  );
  return { salvar };
}

afterEach(() => vi.restoreAllMocks());

describe("PainelSala", () => {
  it("starts on occupancy and steps through the room stock and the Pix", async () => {
    montar(ana);
    expect(screen.getByRole("group", { name: /Ocupação/ })).toHaveTextContent("5 de 21 mesas ocupadas");

    await userEvent.click(screen.getByRole("button", { name: "Próximo" }));
    const estoque = screen.getByRole("group", { name: /Na sala/ });
    expect(await screen.findByText("Galões de água")).toBeInTheDocument();
    expect(estoque).toHaveTextContent("1 em uso + 4 em estoque");
    expect(estoque).toHaveTextContent("Acabou");
    expect(estoque).toHaveTextContent("Chega na segunda");
    expect(screen.queryByRole("button", { name: /Editar/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Contribua" }));
    expect(screen.getByRole("img", { name: /QR code do Pix/ })).toBeInTheDocument();
    expect(screen.getByText(/Contribua com o espaço/)).toBeInTheDocument();
    expect(screen.getByText(/app do seu banco/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.getByRole("group", { name: /Ocupação/ })).toBeVisible();
  });

  it("lets an admin edit the stock with the pencil", async () => {
    const { salvar } = montar(coord);
    await userEvent.click(screen.getByRole("button", { name: "Na sala" }));
    await screen.findByText("Galões de água");
    await userEvent.click(screen.getByRole("button", { name: "Editar o que tem na sala" }));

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
    const lista = await screen.findByRole("group", { name: /Na sala/ });
    expect(within(lista).getByText("Copos")).toBeInTheDocument();
  });
});
