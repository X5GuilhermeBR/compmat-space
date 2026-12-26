import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Documento } from "../config/documentos";
import { Documentos } from "./Documentos";

const docs: Documento[] = [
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
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});

describe("Documentos", () => {
  it("shows an empty state when no documents are configured", () => {
    render(<Documentos documentos={[]} aoVoltar={vi.fn()} />);
    expect(screen.getByText("Nenhum anexo cadastrado")).toBeInTheDocument();
    expect(screen.getByText("0 anexos")).toBeInTheDocument();
  });

  it("lists documents, opens the selected PDF in the iframe, and calls callbacks", async () => {
    const aoSelecionar = vi.fn();
    const aoVoltar = vi.fn();

    render(<Documentos documentos={docs} aoSelecionarDocumento={aoSelecionar} aoVoltar={aoVoltar} />);

    expect(screen.getByText("Selecione um anexo")).toBeInTheDocument();
    expect(screen.getByText("Normas")).toBeInTheDocument();
    expect(screen.getByText("Tutoriais")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Regimento da sala/ }));
    expect(aoSelecionar).toHaveBeenCalledWith("regimento");
    expect(screen.getByTitle("Regimento da sala")).toHaveAttribute("src", "./documentos/regimento.pdf");
    expect(screen.getByRole("link", { name: "Abrir" })).toHaveAttribute("href", "./documentos/regimento.pdf");
    expect(screen.getByRole("link", { name: "Baixar" })).toHaveAttribute("download");

    await userEvent.click(screen.getByRole("button", { name: /Manual de reservas/ }));
    expect(aoSelecionar).toHaveBeenCalledWith("manual");
    expect(screen.getByTitle("Manual de reservas")).toHaveAttribute("src", "https://drive.google.com/file/d/abc123/preview");
    expect(screen.getByRole("link", { name: "Abrir" })).toHaveAttribute("href", "https://drive.google.com/file/d/abc123/view");
    expect(screen.getByRole("link", { name: "Baixar" })).toHaveAttribute("href", "https://drive.google.com/uc?export=download&id=abc123");

    await userEvent.click(screen.getByRole("button", { name: /Voltar ao mapa/ }));
    expect(aoVoltar).toHaveBeenCalledTimes(1);
  });

  it("opens the initial document when provided by id", () => {
    render(<Documentos documentos={docs} documentoInicialId="regimento" aoVoltar={vi.fn()} />);
    expect(screen.getByTitle("Regimento da sala")).toHaveAttribute("src", "./documentos/regimento.pdf");
    expect(screen.getByRole("button", { name: /Regimento da sala/ })).toHaveAttribute("aria-current", "true");
    expect(screen.getAllByTitle("Regras de uso e convivência.")[0]).toHaveClass("truncate");
  });

  it("filters documents when there are 4 or more", async () => {
    const muitos: Documento[] = [
      ...docs,
      { id: "ata-1", titulo: "Ata de março", url: "./documentos/ata-marco.pdf" },
      { id: "ata-2", titulo: "Ata de abril", url: "./documentos/ata-abril.pdf" },
    ];
    render(<Documentos documentos={muitos} aoVoltar={vi.fn()} />);
    await userEvent.type(screen.getByRole("searchbox", { name: "Buscar anexo" }), "abril");
    expect(screen.getByRole("button", { name: /Ata de abril/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Regimento da sala/ })).not.toBeInTheDocument();
  });
});
