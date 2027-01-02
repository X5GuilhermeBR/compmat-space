import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { ModalInscricao } from "../components/ModalInscricao";
import { ToastProvider } from "../components/ui";
import { repositorio } from "../data";
import {
  COMPETENCIA_PADRAO,
  type CompetenciaInscricao,
  type DisciplinaSelecionada,
  type VinculoTipo,
} from "../domain/inscricao";
import type { Usuario } from "../domain/tipos";
import * as inscricaoPdf from "../lib/inscricaoPdf";
import { InscricaoDisciplinas } from "./InscricaoDisciplinas";

const ana: Usuario = {
  email: "ana.souza@gmail.com",
  nome: "Ana Carolina Souza",
  habilitado: true,
  admin: false,
};

function Harness() {
  const [competencia, setCompetencia] = useState<CompetenciaInscricao>(COMPETENCIA_PADRAO);
  const [vinculo, setVinculo] = useState<VinculoTipo>("mestrado");
  const [selecionadas, setSelecionadas] = useState<DisciplinaSelecionada[]>([]);
  const [modalAberto, setModalAberto] = useState(false);

  return (
    <>
      <InscricaoDisciplinas
        usuario={ana}
        competencia={competencia}
        aoMudarCompetencia={setCompetencia}
        disciplinasSelecionadas={selecionadas}
        aoMudarDisciplinas={setSelecionadas}
        vinculoPreferido={vinculo}
        aoMudarVinculoPreferido={setVinculo}
        aoAbrirFormularioPdf={() => setModalAberto(true)}
      />
      <ModalInscricao
        aberto={modalAberto}
        aoFechar={() => setModalAberto(false)}
        usuario={ana}
        competencia={competencia}
        aoMudarCompetencia={setCompetencia}
        vinculoInicial={vinculo}
        aoMudarVinculo={setVinculo}
        disciplinasSelecionadas={selecionadas}
        aoMudarDisciplinas={setSelecionadas}
      />
    </>
  );
}

function montar() {
  vi.spyOn(repositorio, "orientadores").mockResolvedValue(["Diana Sasaki", "Gilson Costa"]);
  const gerarPdf = vi.spyOn(inscricaoPdf, "gerarPdfInscricao").mockResolvedValue();
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={cliente}>
      <ToastProvider>
        <Harness />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { gerarPdf };
}

afterEach(() => vi.restoreAllMocks());

describe("InscricaoDisciplinas + ModalInscricao", () => {
  it("displays 2026/2 cards with discipline name, room, shift, schedule, and professor, and empty state for 2027/1 and 2027/2", async () => {
    montar();

    const cardAlgoritmos = screen.getByRole("article", { name: "Algoritmos" });
    expect(within(cardAlgoritmos).getByText("Sala 6131-F")).toBeInTheDocument();
    expect(within(cardAlgoritmos).getByText("Noite")).toBeInTheDocument();
    expect(within(cardAlgoritmos).getByText(/18:00 às 21:20/)).toBeInTheDocument();
    expect(within(cardAlgoritmos).getByText("Igor Machado")).toBeInTheDocument();

    // Troca para 2027/1 (sem dados por enquanto)
    await userEvent.click(screen.getByRole("radio", { name: /2027\/1/ }));
    expect(screen.getByText("Disciplinas de 2027/1 ainda não divulgadas")).toBeInTheDocument();

    // Troca para 2027/2 (sem dados por enquanto)
    await userEvent.click(screen.getByRole("radio", { name: /2027\/2/ }));
    expect(screen.getByText("Disciplinas de 2027/2 ainda não divulgadas")).toBeInTheDocument();

    // Volta para 2026/2
    await userEvent.click(screen.getByRole("button", { name: "Ver disciplinas de 2026/2" }));
    expect(screen.getByRole("article", { name: "Algoritmos" })).toBeInTheDocument();
  });

  it("filters mandatory/elective courses for Mestrado and Doutorado and auto-fills the PDF form on selection", async () => {
    const { gerarPdf } = montar();

    const grupoNivel = screen.getByRole("group", { name: "Filtrar por nível" });
    const grupoTipo = screen.getByRole("group", { name: "Filtrar por obrigatoriedade" });

    await userEvent.click(within(grupoNivel).getByRole("button", { name: "Doutorado" }));
    await userEvent.click(within(grupoTipo).getByRole("button", { name: /Obrigatórias/ }));

    // No doutorado há 3 obrigatórias (Álgebra Linear, Algoritmos e Probabilidade e Estatística)
    expect(screen.getByRole("article", { name: /Álgebra Linear/ })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Algoritmos" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Probabilidade e Estatística" })).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Sistemas Multiagentes" })).not.toBeInTheDocument();

    // Seleciona Algoritmos -> preenche automaticamente a ficha PDF
    const cardAlgoritmos = screen.getByRole("article", { name: "Algoritmos" });
    await userEvent.click(within(cardAlgoritmos).getByRole("button", { name: "Selecionar disciplina" }));

    const resumo = screen.getByRole("complementary", { name: "Resumo do PDF de inscrição" });
    expect(within(resumo).getByText("1/7")).toBeInTheDocument();
    expect(within(resumo).getByText("Algoritmos")).toBeInTheDocument();

    // Abre o modal de geração do PDF usando "Prosseguir com a Inscrição"
    await userEvent.click(within(resumo).getByRole("button", { name: "Prosseguir com a Inscrição" }));
    const dialogo = await screen.findByRole("dialog");

    // O modal mostra apenas as disciplinas já selecionadas (sem seletor para adicionar mais)
    expect(within(dialogo).getByText(/Competência 2026\/2/)).toBeInTheDocument();
    expect(within(dialogo).getByText("Matrícula (DO)")).toBeInTheDocument();
    expect(within(dialogo).getByText("IME04727")).toBeInTheDocument();
    expect(
      within(dialogo).queryByRole("combobox", { name: /adicionar disciplina/i }),
    ).not.toBeInTheDocument();

    // Se voltar para a tela anterior, mantém a seleção atual intacta
    await userEvent.click(within(dialogo).getByRole("button", { name: "Voltar às disciplinas" }));
    expect(within(resumo).getByText("1/7")).toBeInTheDocument();
    expect(within(resumo).getByText("Algoritmos")).toBeInTheDocument();

    // Reabre o modal e gera o PDF
    await userEvent.click(within(resumo).getByRole("button", { name: "Prosseguir com a Inscrição" }));
    const dialogoReaberto = await screen.findByRole("dialog");

    await userEvent.type(within(dialogoReaberto).getByPlaceholderText("Ex.: 1234567"), "7654321");
    await userEvent.type(within(dialogoReaberto).getByPlaceholderText("(21) 99999-9999"), "21988887777");
    await userEvent.selectOptions(
      await within(dialogoReaberto).findByRole("combobox", { name: "Selecionar orientador" }),
      "Diana Sasaki",
    );

    await userEvent.click(within(dialogoReaberto).getByRole("button", { name: "Finalizar Inscrição" }));

    expect(gerarPdf).toHaveBeenCalledTimes(1);
    expect(gerarPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        nomeCompleto: "Ana Carolina Souza",
        vinculo: "doutorado",
        matricula: "7654321",
        orientadores: "Diana Sasaki",
        periodo: "2026/2",
        disciplinas: [
          expect.objectContaining({
            codigo: "IME04727",
            nome: "Algoritmos",
            aproveitamento: false,
          }),
        ],
      }),
    );
  });
});
