import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "../components/ui";
import { repositorio } from "../data";
import type { Anexo, DadosAnexo, Usuario } from "../domain/tipos";
import { Documentos } from "./Documentos";

const ana: Usuario = { email: "ana.souza@gmail.com", nome: "Ana Souza", habilitado: true, admin: false };
const admin: Usuario = {
  email: "coordenacao.ppg@gmail.com",
  nome: "Coordenação",
  habilitado: true,
  admin: true,
};

const docs: Anexo[] = [
  {
    id: "regimento",
    titulo: "Regimento da sala",
    descricao: "Regras de uso e convivência.",
    categoria: "Normas",
    url: "./documentos/regimento.pdf",
    atualizadoEm: "01/03/2027",
  },
  {
    id: "manual",
    titulo: "Manual de reservas",
    categoria: "Tutoriais",
    url: "https://drive.google.com/file/d/abc123/view?usp=sharing",
  },
];

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => vi.restoreAllMocks());

function montar(
  usuario: Usuario,
  lista: Anexo[] = docs,
  props: {
    documentoInicialId?: string | null;
    aoSelecionarDocumento?: (id: string | null) => void;
    aoVoltar?: () => void;
  } = {},
) {
  let dados = [...lista];
  vi.spyOn(repositorio, "anexos").mockImplementation(async () => [...dados]);
  const salvar = vi.spyOn(repositorio, "salvarAnexo").mockImplementation(async (anexo: DadosAnexo) => {
    const salvo: Anexo = {
      id: anexo.id ?? "novo-id",
      titulo: anexo.titulo,
      url: anexo.url,
      ...(anexo.descricao ? { descricao: anexo.descricao } : {}),
      ...(anexo.categoria ? { categoria: anexo.categoria } : {}),
      atualizadoEm: "2026-12-25T12:00:00.000Z",
    };
    const i = dados.findIndex((a) => a.id === salvo.id);
    if (i >= 0) dados[i] = salvo;
    else dados = [...dados, salvo];
    return salvo;
  });
  const apagar = vi.spyOn(repositorio, "apagarAnexo").mockImplementation(async (id: string) => {
    dados = dados.filter((a) => a.id !== id);
    return [...dados];
  });
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <ToastProvider>
        <Documentos
          usuario={usuario}
          aoVoltar={props.aoVoltar ?? vi.fn()}
          documentoInicialId={props.documentoInicialId}
          aoSelecionarDocumento={props.aoSelecionarDocumento}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { salvar, apagar };
}

describe("Documentos (Anexos)", () => {
  it("shows an empty state when no anexos exist", async () => {
    montar(ana, []);
    expect(await screen.findByText("Nenhum anexo cadastrado")).toBeInTheDocument();
    expect(screen.getByText("0 anexos")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Novo anexo/ })).not.toBeInTheDocument();
  });

  it("lists anexos, opens the selected PDF in the iframe, and hides admin actions for students", async () => {
    const aoSelecionar = vi.fn();
    const aoVoltar = vi.fn();
    montar(ana, docs, { aoSelecionarDocumento: aoSelecionar, aoVoltar });

    expect(await screen.findByRole("button", { name: /Regimento da sala/ })).toBeInTheDocument();
    expect(screen.getByText("Selecione um anexo")).toBeInTheDocument();
    expect(screen.getByText("Normas")).toBeInTheDocument();
    expect(screen.getByText("Tutoriais")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Novo anexo/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Regimento da sala/ }));
    expect(aoSelecionar).toHaveBeenCalledWith("regimento");
    expect(screen.getByTitle("Regimento da sala")).toHaveAttribute("src", "./documentos/regimento.pdf");
    expect(screen.getByRole("link", { name: "Abrir" })).toHaveAttribute(
      "href",
      "./documentos/regimento.pdf",
    );
    expect(screen.getByRole("link", { name: "Baixar" })).toHaveAttribute("download");
    expect(screen.queryByRole("button", { name: /Editar anexo/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Apagar anexo/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Manual de reservas/ }));
    expect(aoSelecionar).toHaveBeenCalledWith("manual");
    expect(screen.getByTitle("Manual de reservas")).toHaveAttribute(
      "src",
      "https://drive.google.com/file/d/abc123/preview",
    );
    expect(screen.getByRole("link", { name: "Abrir" })).toHaveAttribute(
      "href",
      "https://drive.google.com/file/d/abc123/view",
    );
    expect(screen.getByRole("link", { name: "Baixar" })).toHaveAttribute(
      "href",
      "https://drive.google.com/uc?export=download&id=abc123",
    );
  });

  it("opens the initial anexo when provided by id and truncates summary with hover title", async () => {
    montar(ana, docs, { documentoInicialId: "regimento" });
    expect(await screen.findByTitle("Regimento da sala")).toHaveAttribute(
      "src",
      "./documentos/regimento.pdf",
    );
    expect(screen.getByRole("button", { name: /Regimento da sala/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.getAllByTitle("Regras de uso e convivência.")[0]).toHaveClass("truncate");
  });

  it("filters anexos when there are 4 or more", async () => {
    const muitos: Anexo[] = [
      ...docs,
      { id: "ata-1", titulo: "Ata de março", url: "./documentos/ata-marco.pdf" },
      { id: "ata-2", titulo: "Ata de abril", url: "./documentos/ata-abril.pdf" },
    ];
    montar(ana, muitos);
    await screen.findByRole("button", { name: /Ata de abril/ });
    await userEvent.type(screen.getByRole("searchbox", { name: "Buscar anexo" }), "abril");
    expect(screen.getByRole("button", { name: /Ata de abril/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Regimento da sala/ })).not.toBeInTheDocument();
  });

  it("lets admins create, edit, and delete anexos directly in the app", async () => {
    const aoSelecionar = vi.fn();
    const { salvar, apagar } = montar(admin, docs, { aoSelecionarDocumento: aoSelecionar });

    await screen.findByRole("button", { name: /Regimento da sala/ });
    await userEvent.click(screen.getByRole("button", { name: "Novo anexo" }));
    await userEvent.type(screen.getByLabelText("Título"), "Calendário acadêmico");
    await userEvent.type(screen.getByLabelText(/Link do PDF/), "https://exemplo.com/calendario.pdf");
    await userEvent.type(screen.getByLabelText(/Descrição/), "Datas oficiais do semestre.");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(salvar).toHaveBeenCalledWith({
      titulo: "Calendário acadêmico",
      url: "https://exemplo.com/calendario.pdf",
      descricao: "Datas oficiais do semestre.",
    });
    expect(await screen.findByTitle("Calendário acadêmico")).toHaveAttribute(
      "src",
      "https://exemplo.com/calendario.pdf",
    );
    expect(aoSelecionar).toHaveBeenCalledWith("novo-id");

    await userEvent.click(screen.getByRole("button", { name: "Editar anexo" }));
    const campoTitulo = screen.getByLabelText("Título");
    await userEvent.clear(campoTitulo);
    await userEvent.type(campoTitulo, "Calendário 2027/1");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(salvar).toHaveBeenLastCalledWith({
      id: "novo-id",
      titulo: "Calendário 2027/1",
      url: "https://exemplo.com/calendario.pdf",
      descricao: "Datas oficiais do semestre.",
    });
    expect(await screen.findByTitle("Calendário 2027/1")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Apagar anexo" }));
    await userEvent.click(screen.getByRole("button", { name: "Apagar" }));
    expect(apagar).toHaveBeenCalledWith("novo-id");
    expect(await screen.findByText("Selecione um anexo")).toBeInTheDocument();
  });
});
