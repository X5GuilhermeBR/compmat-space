import { useEffect, useMemo, useState } from "react";
import {
  DISCIPLINAS_COMPMAT,
  GRUPOS_COMPMAT,
  METADADOS_COMPETENCIAS,
} from "../config/disciplinas";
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
  type NaturezaDisciplina,
  type VinculoTipo,
} from "../domain/inscricao";
import type { Usuario } from "../domain/tipos";
import { gerarBlobPdfInscricao } from "../lib/inscricaoPdf";
import { Botao, classeInput, cx, Dialogo, IconeBusca, IconeX, Spinner, useToast } from "../components/ui";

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
        dataDocumento: formatarDataHoje(),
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

  const estaSelecionada = (codigo: string) =>
    selecionadasNaCompetencia.some((d) => d.codigo === codigo);

  const alternarDisciplina = (disc: DisciplinaCatalogo) => {
    const jaTem = estaSelecionada(disc.codigo);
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
    <main className="mx-auto max-w-7xl space-y-4 px-3 pb-24 pt-3 sm:px-6 sm:pb-10 sm:pt-4">
      {/* Cabeçalho + Seletor de Competência */}
      <section className="rounded-2xl border border-borda bg-surface p-4 shadow-cartao sm:rounded-3xl sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight sm:text-xl">
                Inscrição em Disciplinas
              </h1>
              <span className="rounded-full bg-destaque-suave px-2.5 py-0.5 text-xs font-semibold text-destaque">
                PPG-COMPMAT · IME/UERJ
              </span>
            </div>
            <p className="text-xs text-suave sm:text-sm">
              Escolha as disciplinas conforme o quadro oficial do site do COMPMAT. As matérias
              selecionadas preenchem automaticamente o PDF de inscrição.
            </p>
          </div>

          <div className="shrink-0">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-suave">
              Competência da inscrição
            </div>
            <div
              role="radiogroup"
              aria-label="Competência da inscrição"
              className="inline-flex flex-wrap gap-1.5 rounded-2xl bg-surface-2 p-1.5"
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
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm",
                      ativa
                        ? "bg-surface text-destaque shadow-sm ring-1 ring-destaque/30"
                        : "text-suave hover:text-texto",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cx(
                        "size-1.5 rounded-full",
                        disponivel ? "bg-livre" : "bg-borda-forte",
                      )}
                    />
                    <span>{comp}</span>
                    {!disponivel && (
                      <span className="rounded-md bg-surface-2 px-1.5 py-px text-[10px] font-medium text-suave">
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
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-borda pt-3 text-xs text-suave">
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
            <div className="flex flex-wrap items-center gap-3">
              {metaCompetencia.urlPlanoPdf && (
                <a
                  href={metaCompetencia.urlPlanoPdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-destaque hover:underline"
                >
                  Plano de Turmas {competencia} (PDF oficial) ↗
                </a>
              )}
              {metaCompetencia.urlNoticia && (
                <a
                  href={metaCompetencia.urlNoticia}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-suave hover:text-texto hover:underline"
                >
                  Notícia no site do COMPMAT ↗
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      {!metaCompetencia.disponivel ? (
        <section className="rounded-3xl border border-dashed border-borda-forte bg-surface p-8 text-center shadow-cartao sm:p-12">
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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
          {/* Coluna principal: Filtros + Grade de Cards */}
          <div className="min-w-0 space-y-4">
            <section
              aria-label="Filtros de disciplinas"
              className="space-y-3 rounded-2xl border border-borda bg-surface p-3.5 shadow-cartao sm:rounded-3xl sm:p-4"
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {/* Filtro Mestrado / Doutorado */}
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
                            "cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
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

                {/* Filtro Obrigatória / Eletiva / Atividades */}
                <div>
                  <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-suave">
                    Tipo curricular (Obrigatória / Eletiva)
                  </div>
                  <div
                    role="group"
                    aria-label="Filtrar por obrigatoriedade"
                    className="flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1"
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
                            "flex-1 cursor-pointer whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold transition",
                            ativo
                              ? "bg-surface text-destaque shadow-sm ring-1 ring-destaque/25"
                              : "text-suave hover:text-texto",
                          )}
                        >
                          {op.rotulo}{" "}
                          <span className="text-[11px] font-normal opacity-80 tabular-nums">
                            ({contagensNatureza[op.valor]})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Busca + Filtro de Turno */}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <IconeBusca className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
                  <input
                    type="search"
                    aria-label="Buscar disciplina, professor ou sala"
                    placeholder="Buscar por disciplina, professor, código ou sala…"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    className={cx(classeInput, "h-9 pl-9 pr-8")}
                  />
                  {busca && (
                    <button
                      type="button"
                      aria-label="Limpar busca"
                      onClick={() => setBusca("")}
                      className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-suave hover:bg-surface-2"
                    >
                      <IconeX className="size-3.5" />
                    </button>
                  )}
                </div>

                <div
                  role="group"
                  aria-label="Filtrar por turno"
                  className="flex shrink-0 items-center gap-1 overflow-x-auto"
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
                          "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-medium transition",
                          ativo
                            ? "border-destaque/35 bg-destaque-suave text-destaque"
                            : "border-borda bg-surface text-suave hover:bg-surface-2 hover:text-texto",
                        )}
                      >
                        {t === "todos" ? "Todos os turnos" : t}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Lista de cards de disciplinas */}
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
                  const selecionada = Boolean(itemSelecionado);
                  const conflitoCom = conflitos.get(disc.codigo);
                  const lotado =
                    !selecionada && selecionadasNaCompetencia.length >= MAX_DISCIPLINAS;
                  const ehSalaCompmat = disc.sala.includes("6145");

                  return (
                    <article
                      key={disc.codigo}
                      aria-label={disc.nome}
                      className={cx(
                        "flex flex-col justify-between rounded-2xl border bg-surface p-4 shadow-cartao transition",
                        selecionada
                          ? "border-destaque ring-2 ring-destaque/20"
                          : "border-borda hover:border-borda-forte",
                      )}
                    >
                      <div className="space-y-3">
                        {/* TOPO: Nome da disciplina + Sala vigente */}
                        <div className="flex items-start justify-between gap-2.5">
                          <h2 className="text-sm font-semibold leading-snug text-texto sm:text-[15px]">
                            {disc.nome}
                          </h2>
                          <span
                            title="Sala vigente"
                            className={cx(
                              "inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold",
                              ehSalaCompmat
                                ? "border-destaque/35 bg-destaque-suave text-destaque"
                                : "border-borda bg-surface-2 text-texto",
                            )}
                          >
                            <IconeSala className="size-3 shrink-0" />
                            <span>Sala {disc.sala}</span>
                          </span>
                        </div>

                        {/* Código + Badges Obrigatória / Eletiva para Mestrado e Doutorado */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-semibold text-suave">
                            {disc.codigo}
                          </span>
                          {disc.mestrado && (
                            <BadgeNatureza nivel="Mestrado" natureza={disc.mestrado} />
                          )}
                          {disc.doutorado && (
                            <BadgeNatureza nivel="Doutorado" natureza={disc.doutorado} />
                          )}
                          {disc.grupo && (
                            <span
                              title={GRUPOS_COMPMAT[disc.grupo] ?? `Grupo ${disc.grupo}`}
                              className="rounded-lg border border-borda px-1.5 py-0.5 text-[10px] font-medium text-suave"
                            >
                              Grupo {disc.grupo}
                            </span>
                          )}
                        </div>

                        {/* Detalhes: Turno, Horário e Professor */}
                        <dl className="space-y-1.5 rounded-xl bg-surface-2/65 p-2.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <dt className="text-suave">Turno</dt>
                            <dd className="font-semibold text-texto">{disc.turno}</dd>
                          </div>
                          <div className="flex items-start justify-between gap-2">
                            <dt className="shrink-0 text-suave">Horário</dt>
                            <dd className="text-right font-medium text-texto">
                              {disc.horario}
                              {disc.diasHorarioCodigo && (
                                <span className="ml-1 text-[11px] text-suave">
                                  ({disc.diasHorarioCodigo})
                                </span>
                              )}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-2">
                            <dt className="shrink-0 text-suave">Professor(a)</dt>
                            <dd className="text-right font-medium text-texto">{disc.docente}</dd>
                          </div>
                        </dl>

                        {disc.observacao && (
                          <p className="rounded-xl border border-borda bg-surface-2/40 px-2.5 py-1.5 text-[11px] leading-relaxed text-suave">
                            {disc.observacao}
                          </p>
                        )}

                        {conflitoCom && conflitoCom.length > 0 && (
                          <p className="rounded-xl border border-perigo/30 bg-perigo-suave/70 px-2.5 py-1.5 text-[11px] font-medium text-perigo">
                            Choque de horário com: {conflitoCom.join(", ")}
                          </p>
                        )}
                      </div>

                      {/* Ação de selecionar para preencher o PDF */}
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-borda pt-3">
                        {selecionada && itemSelecionado ? (
                          <>
                            <button
                              type="button"
                              onClick={() => alternarAproveitamento(disc.codigo)}
                              className={cx(
                                "cursor-pointer rounded-xl px-2.5 py-1 text-xs font-semibold transition",
                                itemSelecionado.aproveitamento
                                  ? "bg-destaque-suave text-destaque ring-1 ring-destaque/30"
                                  : "bg-surface-2 text-suave hover:text-texto",
                              )}
                            >
                              Aproveitamento: {itemSelecionado.aproveitamento ? "Sim" : "Não"}
                            </button>
                            <Botao
                              tamanho="sm"
                              variante="perigo"
                              onClick={() => alternarDisciplina(disc)}
                            >
                              Remover do PDF
                            </Botao>
                          </>
                        ) : (
                          <Botao
                            tamanho="sm"
                            variante="primario"
                            disabled={lotado}
                            onClick={() => alternarDisciplina(disc)}
                            className="w-full"
                          >
                            Selecionar disciplina
                          </Botao>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Painel lateral: Resumo do Formulário PDF preenchido automaticamente */}
          <aside
            aria-label="Resumo do PDF de inscrição"
            className="lg:sticky lg:top-20"
          >
            <div className="rounded-2xl border border-borda bg-surface p-4 shadow-cartao sm:rounded-3xl sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-destaque">
                    Formulário PDF · {competencia}
                  </div>
                  <h2 className="text-base font-semibold">Suas disciplinas</h2>
                </div>
                <span className="rounded-full bg-destaque-suave px-2.5 py-0.5 text-xs font-semibold text-destaque tabular-nums">
                  {selecionadasNaCompetencia.length}/{MAX_DISCIPLINAS}
                </span>
              </div>

              {selecionadasNaCompetencia.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-borda-forte bg-surface-2/40 p-4 text-center">
                  <p className="text-xs font-medium text-texto">
                    Nenhuma disciplina selecionada
                  </p>
                  <p className="mt-1 text-xs text-suave">
                    Clique em <strong>Selecionar disciplina</strong> nos cards ao lado para
                    preencher automaticamente o formulário PDF de inscrição.
                  </p>
                </div>
              ) : (
                <>
                  <ul className="mt-3 space-y-2">
                    {selecionadasNaCompetencia.map((d) => (
                      <li
                        key={d.codigo}
                        className="rounded-xl border border-borda bg-surface-2/60 p-2.5 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-texto">{d.nome}</div>
                            <div className="mt-0.5 text-[11px] text-suave">
                              {d.codigo} · Sala {d.sala} · {d.turno}
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remover ${d.nome}`}
                            onClick={() => alternarDisciplina(d)}
                            className="shrink-0 cursor-pointer rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-perigo hover:bg-perigo-suave"
                          >
                            Remover
                          </button>
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-borda/70 pt-1.5">
                          <span className="text-[11px] text-suave">{d.horario}</span>
                          <button
                            type="button"
                            onClick={() => alternarAproveitamento(d.codigo)}
                            className={cx(
                              "cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-semibold transition",
                              d.aproveitamento
                                ? "bg-destaque-suave text-destaque"
                                : "bg-surface text-suave ring-1 ring-borda hover:text-texto",
                            )}
                          >
                            Aproveit.: {d.aproveitamento ? "Sim" : "Não"}
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {conflitos.size > 0 && (
                    <div className="mt-3 rounded-xl border border-perigo/30 bg-perigo-suave/70 px-3 py-2 text-xs text-perigo">
                      Há choque de horário entre disciplinas selecionadas. Verifique antes de
                      enviar à secretaria.
                    </div>
                  )}

                  <div className="mt-4 space-y-2">
                    <Botao
                      variante="primario"
                      className="w-full"
                      onClick={aoAbrirFormularioPdf}
                    >
                      Completar dados e gerar PDF
                    </Botao>
                    <div className="flex gap-2">
                      <Botao
                        tamanho="sm"
                        variante="secundario"
                        carregando={carregandoPreview}
                        onClick={abrirPreviewAutomatico}
                        className="flex-1"
                      >
                        Pré-visualizar PDF
                      </Botao>
                      <Botao
                        tamanho="sm"
                        variante="fantasma"
                        onClick={limparCompetencia}
                      >
                        Limpar
                      </Botao>
                    </div>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Barra flutuante mobile quando há disciplinas selecionadas */}
      {metaCompetencia.disponivel && selecionadasNaCompetencia.length > 0 && (
        <div className="fixed inset-x-3 bottom-16 z-20 flex items-center justify-between gap-3 rounded-2xl border border-destaque/35 bg-surface/95 px-3.5 py-2.5 shadow-cartao backdrop-blur-md lg:hidden">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-texto">
              {selecionadasNaCompetencia.length}{" "}
              {selecionadasNaCompetencia.length === 1
                ? "disciplina no PDF"
                : "disciplinas no PDF"}
            </div>
            <div className="truncate text-[11px] text-suave">Competência {competencia}</div>
          </div>
          <Botao tamanho="sm" variante="primario" onClick={aoAbrirFormularioPdf}>
            Gerar PDF
          </Botao>
        </div>
      )}

      {/* Modal de pré-visualização automática do PDF oficial */}
      <Dialogo
        aberto={urlPreviewPdf !== null}
        aoFechar={fecharPreview}
        largura="max-w-4xl"
        titulo={`Pré-visualização do PDF · ${competencia}`}
        subtitulo="Formulário oficial preenchido automaticamente com suas disciplinas selecionadas"
        rodape={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Botao variante="fantasma" onClick={fecharPreview}>
              Fechar prévia
            </Botao>
            <Botao
              variante="primario"
              onClick={() => {
                fecharPreview();
                aoAbrirFormularioPdf();
              }}
            >
              Completar matrícula/orientador e baixar PDF
            </Botao>
          </div>
        }
      >
        {urlPreviewPdf ? (
          <div className="h-[68dvh] min-h-[420px] overflow-hidden rounded-2xl border border-borda bg-white">
            <iframe
              title="Pré-visualização do Formulário de Inscrição"
              src={urlPreviewPdf}
              className="h-full w-full border-0"
            />
          </div>
        ) : (
          <div className="grid h-60 place-items-center">
            <Spinner />
          </div>
        )}
      </Dialogo>
    </main>
  );
}

function BadgeNatureza({
  nivel,
  natureza,
}: {
  nivel: "Mestrado" | "Doutorado";
  natureza: NaturezaDisciplina;
}) {
  const rotulo =
    natureza === "obrigatoria"
      ? `Obrigatória ${nivel}`
      : natureza === "eletiva"
        ? `Eletiva ${nivel}`
        : `Atividade ${nivel}`;

  const classe =
    natureza === "obrigatoria"
      ? nivel === "Mestrado"
        ? "border-mestrado/35 bg-mestrado-suave text-mestrado"
        : "border-doutorado/35 bg-doutorado-suave text-doutorado"
      : natureza === "eletiva"
        ? "border-livre-borda/60 bg-livre-suave text-livre"
        : "border-borda bg-surface-2 text-suave";

  return (
    <span className={cx("rounded-lg border px-2 py-0.5 text-[11px] font-semibold", classe)}>
      {rotulo}
    </span>
  );
}

function IconeSala({ className = "size-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M3 21h18" />
      <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" />
      <path d="M9 9h2M13 9h2M9 13h2M13 13h2" />
    </svg>
  );
}

function IconeGrade({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M3 10h18M9 4v16M15 4v16" />
    </svg>
  );
}
