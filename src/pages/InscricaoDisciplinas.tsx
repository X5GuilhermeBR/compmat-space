import { useEffect, useMemo, useState } from "react";
import { CardDisciplina } from "../components/inscricao/CardDisciplina";
import {
  BarraFlutuantePdfMobile,
  DialogoPreviewPdfInscricao,
  ResumoPdfInscricao,
} from "../components/inscricao/ResumoPdfInscricao";
import { Botao, classeInput, cx, IconeBusca, IconeGrade, IconeX, useToast } from "../components/ui";
import { DISCIPLINAS_COMPMAT, METADADOS_COMPETENCIAS } from "../config/disciplinas";
import {
  COMPETENCIAS_INSCRICAO,
  MAX_DISCIPLINAS,
  atendeFiltroNivelNatureza,
  detectarConflitosHorario,
  filtrarDisciplinasCatalogo,
  formatarDataHoje,
  type CompetenciaInscricao,
  type DisciplinaCatalogo,
  type DisciplinaSelecionada,
  type FiltroNaturezaDisciplina,
  type FiltroNivelDisciplina,
  type FiltroTurnoDisciplina,
  type VinculoTipo,
} from "../domain/inscricao";
import type { Usuario } from "../domain/tipos";
import { gerarBlobPdfInscricao } from "../lib/inscricaoPdf";
import { agora } from "../lib/relogio";

export function InscricaoDisciplinas({
  usuario,
  competencia,
  aoMudarCompetencia,
  disciplinasSelecionadas,
  aoMudarDisciplinas,
  vinculoPreferido,
  aoMudarVinculoPreferido,
  aoAbrirFormularioPdf,
}: {
  usuario: Usuario;
  competencia: CompetenciaInscricao;
  aoMudarCompetencia: (nova: CompetenciaInscricao) => void;
  disciplinasSelecionadas: DisciplinaSelecionada[];
  aoMudarDisciplinas: (lista: DisciplinaSelecionada[]) => void;
  vinculoPreferido: VinculoTipo;
  aoMudarVinculoPreferido: (novo: VinculoTipo) => void;
  aoAbrirFormularioPdf: () => void;
}) {
  const toast = useToast();
  const [filtroNivel, setFiltroNivel] = useState<FiltroNivelDisciplina>("todos");
  const [filtroNatureza, setFiltroNatureza] = useState<FiltroNaturezaDisciplina>("todas");
  const [filtroTurno, setFiltroTurno] = useState<FiltroTurnoDisciplina>("todos");
  const [busca, setBusca] = useState("");
  const [urlPreviewPdf, setUrlPreviewPdf] = useState<string | null>(null);
  const [carregandoPreview, setCarregandoPreview] = useState(false);

  const metaCompetencia = METADADOS_COMPETENCIAS[competencia];

  const selecionadasNaCompetencia = useMemo(
    () => disciplinasSelecionadas.filter((d) => d.competencia === competencia),
    [disciplinasSelecionadas, competencia],
  );

  const conflitos = useMemo(
    () => detectarConflitosHorario(selecionadasNaCompetencia),
    [selecionadasNaCompetencia],
  );

  const daCompetencia = useMemo(
    () => DISCIPLINAS_COMPMAT.filter((d) => d.competencia === competencia),
    [competencia],
  );

  const contagensNatureza = useMemo(() => {
    const contar = (nat: FiltroNaturezaDisciplina) =>
      daCompetencia.filter((d) => atendeFiltroNivelNatureza(d, filtroNivel, nat)).length;
    return {
      todas: contar("todas"),
      obrigatoria: contar("obrigatoria"),
      eletiva: contar("eletiva"),
      atividade: contar("atividade"),
    };
  }, [daCompetencia, filtroNivel]);

  const disciplinasFiltradas = useMemo(
    () =>
      filtrarDisciplinasCatalogo(DISCIPLINAS_COMPMAT, {
        competencia,
        nivel: filtroNivel,
        natureza: filtroNatureza,
        turno: filtroTurno,
        busca,
      }),
    [competencia, filtroNivel, filtroNatureza, filtroTurno, busca],
  );

  useEffect(() => {
    return () => {
      if (urlPreviewPdf) URL.revokeObjectURL(urlPreviewPdf);
    };
  }, [urlPreviewPdf]);

  const fecharPreview = () => {
    if (urlPreviewPdf) URL.revokeObjectURL(urlPreviewPdf);
    setUrlPreviewPdf(null);
  };

  const abrirPreviewAutomatico = async () => {
    if (selecionadasNaCompetencia.length === 0) return;
    setCarregandoPreview(true);
    try {
      const blob = await gerarBlobPdfInscricao({
        nomeCompleto: usuario.nome,
        vinculo: vinculoPreferido,
        matricula: "",
        telefone: "",
        bolsista: false,
        email: usuario.email,
        orientadores: "",
        disciplinas: selecionadasNaCompetencia,
        dataDocumento: formatarDataHoje(agora()),
        periodo: competencia,
      });
      if (urlPreviewPdf) URL.revokeObjectURL(urlPreviewPdf);
      setUrlPreviewPdf(URL.createObjectURL(blob));
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível pré-visualizar o PDF.", "erro");
    } finally {
      setCarregandoPreview(false);
    }
  };

  const alternarDisciplina = (disc: DisciplinaCatalogo) => {
    const jaTem = selecionadasNaCompetencia.some((d) => d.codigo === disc.codigo);
    if (jaTem) {
      aoMudarDisciplinas(
        disciplinasSelecionadas.filter(
          (d) => !(d.competencia === competencia && d.codigo === disc.codigo),
        ),
      );
      return;
    }
    if (selecionadasNaCompetencia.length >= MAX_DISCIPLINAS) {
      toast(`O formulário oficial comporta no máximo ${MAX_DISCIPLINAS} disciplinas.`, "erro");
      return;
    }
    aoMudarDisciplinas([...disciplinasSelecionadas, { ...disc, aproveitamento: false }]);
  };

  const alternarAproveitamento = (codigo: string) => {
    aoMudarDisciplinas(
      disciplinasSelecionadas.map((d) =>
        d.competencia === competencia && d.codigo === codigo
          ? { ...d, aproveitamento: !d.aproveitamento }
          : d,
      ),
    );
  };

  const limparCompetencia = () => {
    aoMudarDisciplinas(disciplinasSelecionadas.filter((d) => d.competencia !== competencia));
  };

  const selecionarFiltroNivel = (novo: FiltroNivelDisciplina) => {
    setFiltroNivel(novo);
    if (novo === "mestrado" || novo === "doutorado") {
      aoMudarVinculoPreferido(novo);
    }
  };

  const limparFiltros = () => {
    setFiltroNivel("todos");
    setFiltroNatureza("todas");
    setFiltroTurno("todos");
    setBusca("");
  };

  return (
    <main className="mx-auto max-w-7xl space-y-3.5 px-3 pb-36 pt-3 sm:space-y-4 sm:px-6 sm:pt-4 lg:pb-10">
      <section className="rounded-2xl border border-borda bg-surface p-3.5 shadow-cartao sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight sm:text-xl">
                Inscrição em Disciplinas
              </h1>
              <span className="rounded-full bg-destaque-suave px-2.5 py-0.5 text-[11px] font-semibold text-destaque sm:text-xs">
                PPG-COMPMAT · IME/UERJ
              </span>
            </div>
            <p className="text-xs leading-relaxed text-suave sm:text-sm">
              Escolha as disciplinas conforme o quadro oficial do site do COMPMAT. As matérias
              selecionadas preenchem automaticamente o PDF de inscrição.
            </p>
          </div>

          <div className="w-full shrink-0 sm:w-auto">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-suave">
              Competência da inscrição
            </div>
            <div
              role="radiogroup"
              aria-label="Competência da inscrição"
              className="grid w-full grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1 sm:inline-flex sm:w-auto sm:gap-1.5 sm:p-1.5"
            >
              {COMPETENCIAS_INSCRICAO.map((comp) => {
                const ativa = competencia === comp;
                const disponivel = METADADOS_COMPETENCIAS[comp].disponivel;
                return (
                  <button
                    key={comp}
                    type="button"
                    role="radio"
                    aria-checked={ativa}
                    onClick={() => aoMudarCompetencia(comp)}
                    className={cx(
                      "flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm",
                      ativa
                        ? "bg-surface text-destaque shadow-sm ring-1 ring-destaque/30"
                        : "text-suave hover:text-texto",
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden
                        className={cx(
                          "size-1.5 shrink-0 rounded-full",
                          disponivel ? "bg-livre" : "bg-borda-forte",
                        )}
                      />
                      <span>{comp}</span>
                    </span>
                    {!disponivel && (
                      <span className="rounded-md bg-surface-2 px-1.5 py-px text-[9px] font-medium leading-tight text-suave sm:text-[10px]">
                        Em breve
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {metaCompetencia.disponivel && (
          <div className="mt-3.5 flex flex-col gap-2 border-t border-borda pt-3 text-xs text-suave sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {metaCompetencia.inscricaoPeriodo && (
                <span>
                  <strong className="font-medium text-texto">Inscrição:</strong>{" "}
                  {metaCompetencia.inscricaoPeriodo}
                </span>
              )}
              {metaCompetencia.inicioAulas && (
                <span>
                  <strong className="font-medium text-texto">Início das aulas:</strong>{" "}
                  {metaCompetencia.inicioAulas}
                </span>
              )}
              {metaCompetencia.terminoPeriodo && (
                <span>
                  <strong className="font-medium text-texto">Término:</strong>{" "}
                  {metaCompetencia.terminoPeriodo}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {metaCompetencia.urlPlanoPdf && (
                <a
                  href={metaCompetencia.urlPlanoPdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-destaque hover:underline"
                >
                  Plano de Turmas {competencia} (PDF) ↗
                </a>
              )}
              {metaCompetencia.urlNoticia && (
                <a
                  href={metaCompetencia.urlNoticia}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-suave hover:text-texto hover:underline"
                >
                  Notícia oficial ↗
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      {!metaCompetencia.disponivel ? (
        <section className="rounded-3xl border border-dashed border-borda-forte bg-surface p-6 text-center shadow-cartao sm:p-12">
          <div className="mx-auto max-w-md space-y-3">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface-2 text-suave ring-1 ring-borda">
              <IconeGrade className="size-6" />
            </span>
            <h2 className="text-base font-semibold sm:text-lg">
              Disciplinas de {competencia} ainda não divulgadas
            </h2>
            <p className="text-sm text-suave">
              Por enquanto só há dados publicados no site oficial do PPG-COMPMAT para a competência{" "}
              <strong className="font-semibold text-texto">2026/2</strong>. Assim que a secretaria
              publicar o Plano de Turmas de {competencia}, as matérias aparecerão aqui.
            </p>
            <div className="pt-2">
              <Botao variante="primario" onClick={() => aoMudarCompetencia("2026/2")}>
                Ver disciplinas de 2026/2
              </Botao>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
          <div className="min-w-0 space-y-3.5 sm:space-y-4">
            <section
              aria-label="Filtros de disciplinas"
              className="space-y-3 rounded-2xl border border-borda bg-surface p-3.5 shadow-cartao sm:rounded-3xl sm:p-4"
            >
              {/* Campo de busca em linha própria, com espaço amplo e ícone sem sobreposição */}
              <div className="relative">
                <IconeBusca className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-suave" />
                <input
                  type="search"
                  aria-label="Buscar disciplina, professor ou sala"
                  placeholder="Buscar por disciplina, professor, código ou sala…"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className={cx(classeInput, "h-10 pl-10! pr-9!")}
                />
                {busca && (
                  <button
                    type="button"
                    aria-label="Limpar busca"
                    onClick={() => setBusca("")}
                    className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-suave hover:bg-surface-2"
                  >
                    <IconeX className="size-3.5" />
                  </button>
                )}
              </div>

              {/* Nível e Turno lado a lado em telas médias+: ambos sempre em 1 linha de mesma altura */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-suave">
                    Nível (Mestrado / Doutorado)
                  </div>
                  <div
                    role="group"
                    aria-label="Filtrar por nível"
                    className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1"
                  >
                    {(
                      [
                        { valor: "todos", rotulo: "Todos" },
                        { valor: "mestrado", rotulo: "Mestrado" },
                        { valor: "doutorado", rotulo: "Doutorado" },
                      ] as const
                    ).map((op) => {
                      const ativo = filtroNivel === op.valor;
                      return (
                        <button
                          key={op.valor}
                          type="button"
                          aria-pressed={ativo}
                          onClick={() => selecionarFiltroNivel(op.valor)}
                          className={cx(
                            "cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold transition",
                            ativo
                              ? "bg-surface text-texto shadow-sm ring-1 ring-borda"
                              : "text-suave hover:text-texto",
                          )}
                        >
                          {op.rotulo}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-suave">
                    Turno
                  </div>
                  <div
                    role="group"
                    aria-label="Filtrar por turno"
                    className="grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1"
                  >
                    {(["todos", "Manhã", "Tarde", "Noite"] as const).map((t) => {
                      const ativo = filtroTurno === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          aria-pressed={ativo}
                          onClick={() => setFiltroTurno(t)}
                          className={cx(
                            "cursor-pointer rounded-lg px-2 py-1.5 text-xs font-semibold transition",
                            ativo
                              ? "bg-surface text-destaque shadow-sm ring-1 ring-destaque/25"
                              : "text-suave hover:text-texto",
                          )}
                        >
                          {t === "todos" ? "Todos" : t}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Tipo curricular em largura total: grade 2x2 simétrica no mobile e 1x4 alinhada no desktop */}
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-suave">
                  Tipo curricular (Obrigatória / Eletiva)
                </div>
                <div
                  role="group"
                  aria-label="Filtrar por obrigatoriedade"
                  className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 sm:grid-cols-4"
                >
                  {(
                    [
                      { valor: "todas", rotulo: "Todas" },
                      { valor: "obrigatoria", rotulo: "Obrigatórias" },
                      { valor: "eletiva", rotulo: "Eletivas" },
                      { valor: "atividade", rotulo: "Atividades" },
                    ] as const
                  ).map((op) => {
                    const ativo = filtroNatureza === op.valor;
                    return (
                      <button
                        key={op.valor}
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => setFiltroNatureza(op.valor)}
                        className={cx(
                          "flex cursor-pointer items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition",
                          ativo
                            ? "bg-surface text-destaque shadow-sm ring-1 ring-destaque/25"
                            : "text-suave hover:text-texto",
                        )}
                      >
                        <span className="truncate">{op.rotulo}</span>
                        <span className="shrink-0 text-[11px] font-normal opacity-80 tabular-nums">
                          ({contagensNatureza[op.valor]})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {disciplinasFiltradas.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-borda-forte bg-surface p-8 text-center">
                <p className="text-sm font-medium">
                  Nenhuma disciplina encontrada para os filtros selecionados.
                </p>
                <p className="mt-1 text-xs text-suave">
                  Tente alterar o nível, obrigatoriedade, turno ou termo pesquisado.
                </p>
                <Botao tamanho="sm" className="mt-3" onClick={limparFiltros}>
                  Limpar filtros
                </Botao>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {disciplinasFiltradas.map((disc) => {
                  const itemSelecionado = selecionadasNaCompetencia.find(
                    (s) => s.codigo === disc.codigo,
                  );
                  return (
                    <CardDisciplina
                      key={disc.codigo}
                      disciplina={disc}
                      itemSelecionado={itemSelecionado}
                      conflitoCom={conflitos.get(disc.codigo)}
                      lotado={!itemSelecionado && selecionadasNaCompetencia.length >= MAX_DISCIPLINAS}
                      aoAlternarDisciplina={alternarDisciplina}
                      aoAlternarAproveitamento={alternarAproveitamento}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <ResumoPdfInscricao
            competencia={competencia}
            selecionadas={selecionadasNaCompetencia}
            temConflitos={conflitos.size > 0}
            carregandoPreview={carregandoPreview}
            aoAlternarDisciplina={alternarDisciplina}
            aoAlternarAproveitamento={alternarAproveitamento}
            aoLimpar={limparCompetencia}
            aoPreVisualizar={abrirPreviewAutomatico}
            aoAbrirFormularioPdf={aoAbrirFormularioPdf}
          />
        </div>
      )}

      {metaCompetencia.disponivel && (
        <BarraFlutuantePdfMobile
          competencia={competencia}
          quantidade={selecionadasNaCompetencia.length}
          aoAbrirFormularioPdf={aoAbrirFormularioPdf}
        />
      )}

      <DialogoPreviewPdfInscricao
        competencia={competencia}
        urlPreviewPdf={urlPreviewPdf}
        aoFechar={fecharPreview}
        aoContinuarFormulario={aoAbrirFormularioPdf}
      />
    </main>
  );
}
