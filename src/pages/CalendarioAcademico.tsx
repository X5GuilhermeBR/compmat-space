import { useMemo, useState } from "react";
import { CalendarioSemestre } from "../components/CalendarioSemestre";
import {
  DialogoConfirmarExclusao,
  DialogoFormularioEvento,
} from "../components/calendario/DialogosEventoAcademico";
import {
  CartaoAtividadeAcademica,
  CartaoResumoPedagogico,
  textoContagemRegressiva,
  type ItemLinhaDoTempo,
} from "../components/calendario/ItemAtividadeAcademica";
import { Botao, classeInput, cx, IconeBusca, IconeMais, IconeX, Spinner } from "../components/ui";
import { SEMESTRE } from "../config/app";
import { formatarDataCurta, formatarMes, somarDias } from "../domain/datas";
import type { DataISO, EventoAcademico, TipoEventoAcademico, Usuario } from "../domain/tipos";
import { useAgora, useEventosAcademicos } from "../lib/consultas";

type FiltroTipo = "todos" | TipoEventoAcademico | "feriado";

export function CalendarioAcademico({ usuario }: { usuario: Usuario }) {
  const consulta = useEventosAcademicos();
  const momento = useAgora();
  const hoje = momento.hoje;

  const [filtro, setFiltro] = useState<FiltroTipo>("todos");
  const [busca, setBusca] = useState("");
  const [dataFiltrada, setDataFiltrada] = useState<DataISO | null>(null);
  const [editando, setEditando] = useState<EventoAcademico | "novo" | null>(null);
  const [apagando, setApagando] = useState<EventoAcademico | null>(null);

  const eventos = useMemo(() => consulta.data ?? [], [consulta.data]);

  const todosItens = useMemo((): ItemLinhaDoTempo[] => {
    const pedagogicos: ItemLinhaDoTempo[] = eventos.map((e) => ({ ...e, original: e }));
    const feriados: ItemLinhaDoTempo[] = SEMESTRE.feriados.map((f) => ({
      id: `feriado_${f.data}`,
      titulo: f.descricao,
      tipo: "feriado",
      data: f.data,
      disciplina: "Calendário UERJ",
      descricao: "Dia sem expediente acadêmico na sala.",
    }));
    return [...pedagogicos, ...feriados].sort((a, b) => a.data.localeCompare(b.data));
  }, [eventos]);

  const datasComEvento = useMemo(() => {
    const conj = new Set<DataISO>();
    for (const ev of eventos) {
      const fim = ev.dataFim && ev.dataFim >= ev.data ? ev.dataFim : ev.data;
      for (let d = ev.data; d <= fim; d = somarDias(d, 1)) conj.add(d);
    }
    return conj;
  }, [eventos]);

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return todosItens.filter((item) => {
      if (filtro !== "todos" && item.tipo !== filtro) return false;
      if (dataFiltrada) {
        const fim = item.dataFim ?? item.data;
        if (dataFiltrada < item.data || dataFiltrada > fim) return false;
      }
      if (!termo) return true;
      return (
        item.titulo.toLowerCase().includes(termo) ||
        (item.disciplina?.toLowerCase().includes(termo) ?? false) ||
        (item.descricao?.toLowerCase().includes(termo) ?? false)
      );
    });
  }, [todosItens, filtro, dataFiltrada, busca]);

  const porMes = useMemo(() => {
    const mapa = new Map<string, ItemLinhaDoTempo[]>();
    for (const item of filtrados) {
      const chave = `${item.data.slice(0, 7)}-01`;
      mapa.set(chave, [...(mapa.get(chave) ?? []), item]);
    }
    return [...mapa.entries()];
  }, [filtrados]);

  const contagens = useMemo(
    () => ({
      provas: eventos.filter((e) => e.tipo === "prova").length,
      entregas: eventos.filter((e) => e.tipo === "entrega").length,
      defesas: eventos.filter((e) => e.tipo === "defesa").length,
      prazosEventos: eventos.filter((e) => e.tipo === "prazo" || e.tipo === "evento").length,
    }),
    [eventos],
  );

  const proximoMarco = useMemo(
    () => eventos.find((e) => (e.dataFim ?? e.data) >= hoje) ?? eventos[0] ?? null,
    [eventos, hoje],
  );

  return (
    <main className="mx-auto max-w-7xl space-y-3 px-3 pb-8 pt-3 sm:space-y-4 sm:px-6 sm:pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
              Calendário Acadêmico · {SEMESTRE.rotulo}
            </h1>
            <p className="hidden text-xs text-suave sm:block">
              Visão pedagógica do PPG-CompMat: provas, entregas de trabalho, qualificações, defesas e
              prazos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Botao tamanho="sm" onClick={() => consulta.refetch()} disabled={consulta.isFetching}>
            {consulta.isFetching ? <Spinner className="size-3.5" /> : null}
            Atualizar
          </Botao>
          {usuario.admin && (
            <Botao variante="primario" tamanho="sm" onClick={() => setEditando("novo")}>
              <IconeMais className="size-3.5" />
              Nova atividade
            </Botao>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <CartaoResumoPedagogico
          titulo="Provas & Avaliações"
          valor={contagens.provas}
          ativo={filtro === "prova"}
          classeCor="border-ocupado-borda/60 bg-ocupado-suave/65 text-ocupado"
          aoClicar={() => setFiltro((f) => (f === "prova" ? "todos" : "prova"))}
        />
        <CartaoResumoPedagogico
          titulo="Entregas de Trabalho"
          valor={contagens.entregas}
          ativo={filtro === "entrega"}
          classeCor="border-doutorado/35 bg-doutorado-suave/65 text-doutorado"
          aoClicar={() => setFiltro((f) => (f === "entrega" ? "todos" : "entrega"))}
        />
        <CartaoResumoPedagogico
          titulo="Qualificação & Defesa"
          valor={contagens.defesas}
          ativo={filtro === "defesa"}
          classeCor="border-destaque/35 bg-destaque-suave/65 text-destaque"
          aoClicar={() => setFiltro((f) => (f === "defesa" ? "todos" : "defesa"))}
        />
        <CartaoResumoPedagogico
          titulo="Prazos & Seminários"
          valor={contagens.prazosEventos}
          ativo={filtro === "prazo" || filtro === "evento"}
          classeCor="border-mestrado/35 bg-mestrado-suave/65 text-mestrado"
          aoClicar={() => setFiltro((f) => (f === "prazo" ? "todos" : "prazo"))}
        />
      </div>

      {proximoMarco && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destaque/30 bg-destaque-suave/45 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-destaque px-2 py-0.5 text-[11px] font-semibold text-white">
              Próximo marco
            </span>
            <span className="font-semibold">{proximoMarco.titulo}</span>
            <span className="text-xs text-suave">
              ({formatarDataCurta(proximoMarco.data)}
              {proximoMarco.dataFim ? ` a ${formatarDataCurta(proximoMarco.dataFim)}` : ""}
              {proximoMarco.disciplina ? ` · ${proximoMarco.disciplina}` : ""})
            </span>
          </div>
          {textoContagemRegressiva(hoje, proximoMarco.data, proximoMarco.dataFim) && (
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-destaque ring-1 ring-destaque/25">
              {textoContagemRegressiva(hoje, proximoMarco.data, proximoMarco.dataFim)}
            </span>
          )}
        </div>
      )}

      <section className="rounded-2xl border border-borda bg-surface p-3 shadow-cartao sm:rounded-3xl sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-1 flex flex-wrap items-center gap-1.5">
            {(
              [
                { valor: "todos", rotulo: "Todos" },
                { valor: "prova", rotulo: "Provas" },
                { valor: "entrega", rotulo: "Entregas" },
                { valor: "defesa", rotulo: "Qualificação & Defesa" },
                { valor: "prazo", rotulo: "Prazos" },
                { valor: "evento", rotulo: "Seminários" },
                { valor: "feriado", rotulo: "Feriados" },
              ] as { valor: FiltroTipo; rotulo: string }[]
            ).map((op) => (
              <button
                key={op.valor}
                type="button"
                onClick={() => setFiltro(op.valor)}
                className={cx(
                  "cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition",
                  filtro === op.valor
                    ? "bg-destaque text-white shadow-sm"
                    : "bg-surface-2 text-suave hover:text-texto",
                )}
              >
                {op.rotulo}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <IconeBusca className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
            <input
              type="search"
              aria-label="Buscar no calendário acadêmico"
              placeholder="Disciplina, prova ou entrega…"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className={cx(classeInput, "h-9 pl-9! pr-8! text-[13px]")}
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
        </div>

        {dataFiltrada && (
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="text-suave">Filtrando pelo dia:</span>
            <span className="rounded-full bg-destaque-suave px-2.5 py-0.5 font-semibold text-destaque">
              {formatarDataCurta(dataFiltrada)}
            </span>
            <button
              type="button"
              onClick={() => setDataFiltrada(null)}
              className="cursor-pointer font-medium text-suave underline hover:text-texto"
            >
              Mostrar semestre inteiro
            </button>
          </div>
        )}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-start">
        <div className="space-y-5">
          {consulta.isLoading ? (
            <div className="grid min-h-60 place-items-center rounded-3xl border border-borda bg-surface p-8 text-suave">
              <Spinner />
            </div>
          ) : filtrados.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-borda-forte bg-surface p-10 text-center">
              <p className="text-sm font-medium">
                Nenhuma atividade acadêmica encontrada para esse filtro.
              </p>
              <Botao
                tamanho="sm"
                className="mt-3"
                onClick={() => {
                  setFiltro("todos");
                  setBusca("");
                  setDataFiltrada(null);
                }}
              >
                Limpar filtros
              </Botao>
            </div>
          ) : (
            porMes.map(([mesIso, itens]) => (
              <section key={mesIso} className="space-y-2.5">
                <h2 className="px-1 text-sm font-semibold capitalize tracking-tight text-suave">
                  {formatarMes(mesIso)}
                </h2>
                <div className="space-y-2.5">
                  {itens.map((item) => (
                    <CartaoAtividadeAcademica
                      key={item.id}
                      item={item}
                      hoje={hoje}
                      admin={usuario.admin}
                      aoEditar={setEditando}
                      aoApagar={setApagando}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-borda bg-surface p-4 shadow-cartao sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-suave">
                Mapa de datas · {SEMESTRE.rotulo}
              </span>
              {dataFiltrada && (
                <button
                  type="button"
                  onClick={() => setDataFiltrada(null)}
                  className="cursor-pointer text-xs font-medium text-destaque hover:underline"
                >
                  Limpar dia
                </button>
              )}
            </div>
            <CalendarioSemestre
              umMesPorVez
              mesInicial={
                dataFiltrada ??
                (hoje >= SEMESTRE.inicio && hoje <= SEMESTRE.fim ? hoje : SEMESTRE.inicio)
              }
              estado={(d) =>
                d === dataFiltrada ? "selecionado" : datasComEvento.has(d) ? "marcado" : "disponivel"
              }
              aoClicar={(d) => setDataFiltrada((atual) => (atual === d ? null : d))}
            />
            <p className="mt-3 text-[11px] text-suave">
              Toque em um dia marcado para filtrar as provas, entregas ou prazos daquela data.
            </p>
          </section>

          <section className="rounded-3xl border border-borda bg-surface p-4 shadow-cartao sm:p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-destaque">
              Estrutura pedagógica
            </div>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-suave">
              <li className="rounded-2xl bg-surface-2/60 p-3">
                <strong className="block text-texto">1. Ciclo Inicial & Ajuste (Março)</strong>
                Aula inaugural, integração na Sala 6145 e consolidação da matrícula nas disciplinas
                obrigatórias e eletivas.
              </li>
              <li className="rounded-2xl bg-surface-2/60 p-3">
                <strong className="block text-texto">2. Projetos & Avaliações P1 (Abril – Maio)</strong>
                Primeiras entregas computacionais, provas parciais (P1) e depósito de exames de
                qualificação.
              </li>
              <li className="rounded-2xl bg-surface-2/60 p-3">
                <strong className="block text-texto">3. Workshop, P2 & Defesas (Junho – Julho)</strong>
                Seminários de pesquisa discente, entrega de artigos/projetos finais, provas P2 e
                relatórios semestrais.
              </li>
            </ul>
          </section>
        </aside>
      </div>

      {usuario.admin && (
        <>
          <DialogoFormularioEvento alvo={editando} aoFechar={() => setEditando(null)} />
          <DialogoConfirmarExclusao evento={apagando} aoFechar={() => setApagando(null)} />
        </>
      )}
    </main>
  );
}
