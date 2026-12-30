import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../components/ui";
import { DOCUMENTOS } from "../config/documentos";
import { repositorio } from "../data";
import type { Usuario } from "../domain/tipos";
import { Mapa } from "./Mapa";

const ana: Usuario = { email: "ana.souza@gmail.com", nome: "Ana Souza", habilitado: true, admin: false };

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  window.scrollTo = (() => {}) as typeof window.scrollTo;
});

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.tema;
  window.history.replaceState(null, "", "/");
});

afterEach(() => vi.restoreAllMocks());

function montar(usuario: Usuario = ana) {
  vi.spyOn(repositorio, "ocupacao").mockResolvedValue([]);
  vi.spyOn(repositorio, "avisos").mockResolvedValue([]);
  vi.spyOn(repositorio, "anexos").mockResolvedValue(DOCUMENTOS);
  vi.spyOn(repositorio, "estoque").mockResolvedValue([
    { item: "Galões de água", quantidade: 3 },
    { item: "Pacotes de café", quantidade: 0 },
  ]);
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <ToastProvider>
        <Mapa usuario={usuario} />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe("Mapa UX e Navegação", () => {
  it("highlights Pix, stock status, and Sala 6145 rules directly from the main view", async () => {
    montar();

    expect(await screen.findByRole("status", { name: /Status de ocupação da sala/i })).toHaveTextContent(/de 21 mesas ocupadas/i);
    expect(screen.queryByLabelText("Sobre a sala")).not.toBeInTheDocument();

    expect(await screen.findByRole("button", { name: /Galões de água:/i })).toHaveTextContent("1 em uso + 2 em estoque");
    expect(screen.getByRole("button", { name: /Pacotes de café:/i })).toHaveTextContent("Acabou");

    await userEvent.click(screen.getByRole("button", { name: /Contribuir com Pix/i }));
    const modal = await screen.findByRole("dialog");
    expect(within(modal).getByRole("img", { name: /QR code do Pix/i })).toBeInTheDocument();
    expect(within(modal).getByRole("button", { name: /Copiar Pix Copia e Cola/i })).toBeInTheDocument();
    expect(within(modal).getByRole("link", { name: /Salvar QR Code/i })).toBeInTheDocument();

    await userEvent.click(within(modal).getByRole("radio", { name: /Sala & Regras/i }));
    expect(within(modal).getAllByText(/sala 6145/i).length).toBeGreaterThan(0);
    expect(within(modal).getByText(/fones de ouvido/i)).toBeInTheDocument();
  });

  it("navigates to Anexos via header nav and auto-opens the single document on desktop", async () => {
    montar();
    const nav = screen.getByRole("navigation", { name: "Navegação principal" });
    await userEvent.click(within(nav).getByRole("button", { name: "Anexos" }));

    expect(await screen.findByTitle(/Deliberação UERJ/i, {}, { timeout: 3000 })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Voltar ao mapa/i }));
    expect(await screen.findByLabelText("Legenda do mapa")).toBeInTheDocument();
  });

  it("allows manual theme switching in the user menu and clears search with Escape", async () => {
    montar();
    await userEvent.click(screen.getByRole("button", { name: "Conta" }));
    await userEvent.click(screen.getByRole("radio", { name: "Escuro" }));
    expect(document.documentElement.dataset.tema).toBe("escuro");

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());

    const campoBusca = screen.getByLabelText("Encontrar pessoa");
    await userEvent.type(campoBusca, "Ana");
    expect(campoBusca).toHaveValue("Ana");
    await userEvent.keyboard("{Escape}");
    expect(campoBusca).toHaveValue("");
  });
});
