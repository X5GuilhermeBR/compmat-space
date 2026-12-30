import { AnimatePresence, motion } from "framer-motion"
import { useMemo, useState } from "react"
import { LOCAL_SALA, NOME_SALA, SEMESTRE } from "../config/app"
import {
  MAX_DESCRICAO_EVENTO,
  MAX_DISCIPLINA_EVENTO,
  MAX_HORARIO_EVENTO,
  MAX_TITULO_EVENTO,
  validarEventoAcademico,
} from "../domain/calendarioAcademico"
import { diaSemana, formatarDataCurta, formatarMes, paraUTC, somarDias } from "../domain/datas"
import {
  DIA_SEMANA_CURTO,
  TIPOS_EVENTO_ACADEMICO,
  TIPO_EVENTO_ROTULO,
  type DadosEventoAcademico,
  type DataISO,
  type EventoAcademico,
  type TipoEventoAcademico,
  type Usuario,
} from "../domain/tipos"
import { useAgora, useApagarEventoAcademico, useEventosAcademicos, useSalvarEventoAcademico } from "../lib/consultas"
import { CalendarioSemestre } from "../components/CalendarioSemestre"
import { Botao, BotaoAgenda, Campo, classeInput, cx, Dialogo, IconeBusca, IconeMais, IconeSeta, IconeX, Spinner, useToast } from "../components/ui"

type FiltroTipo = "todos" | TipoEventoAcademico | "feriado"

interface ItemLinhaDoTempo {
  id: string
  titulo: string
  tipo: TipoEventoAcademico | "feriado"
  data: DataISO
  dataFim?: DataISO
  disciplina?: string
  descricao?: string
  horario?: string
  original?: EventoAcademico
}

const ESTILO_TIPO: Record<TipoEventoAcademico | "feriado", { badge: string; borda: string; ponto: string }> = {
  prova: {
    badge: "bg-ocupado-suave text-ocupado border border-ocupado-borda/60",
    borda: "border-l-4 border-l-ocupado-borda",
    ponto: "bg-ocupado",
  },
  entrega: {
    badge: "bg-doutorado-suave text-doutorado border border-doutorado/30",
    borda: "border-l-4 border-l-doutorado",
    ponto: "bg-doutorado",
  },
  defesa: {
    badge: "bg-destaque-suave text-destaque border border-destaque/30",
    borda: "border-l-4 border-l-destaque",
    ponto: "bg-destaque",
  },
  prazo: {
    badge: "bg-mestrado-suave text-mestrado border border-mestrado/30",
    borda: "border-l-4 border-l-mestrado",
    ponto: "bg-mestrado",
  },
  evento: {
    badge: "bg-livre-suave text-livre border border-livre-borda/60",
    borda: "border-l-4 border-l-livre-borda",
    ponto: "bg-livre",
  },
  feriado: {
    badge: "bg-surface-2 text-suave border border-borda",
    borda: "border-l-4 border-l-borda-forte",
    ponto: "bg-suave",
  },
}

function diferencaEmDias(de: DataISO, ate: DataISO): number {
  return Math.round((paraUTC(ate).getTime() - paraUTC(de).getTime()) / 86_400_000)
}

function textoContagemRegressiva(hoje: DataISO, inicio: DataISO, fim?: DataISO): string | null {
  const ultimo = fim ?? inicio
  if (hoje > ultimo) return "Concluído"
  if (hoje >= inicio && hoje <= ultimo) return "Em andamento"
  const dias = diferencaEmDias(hoje, inicio)
  if (dias === 0) return "Hoje"
  if (dias === 1) return "Amanhã"
  if (dias <= 45) return `Em ${dias} dias`
  return null
}

function linkAgendaEvento(item: ItemLinhaDoTempo): string {
  const inicioCompacto = item.data.replace(/-/g, "")
  const fimExclusivo = somarDias(item.dataFim ?? item.data, 1).replace(/-/g, "")
  const rotuloTipo = item.tipo === "feriado" ? "Feriado" : TIPO_EVENTO_ROTULO[item.tipo]
  const detalhes = [
    `Categoria: ${rotuloTipo}`,
    item.disciplina ? `Disciplina / Área: ${item.disciplina}` : "",
    item.horario ? `Horário / Prazo: ${item.horario}` : "",
    item.descricao ? `\n${item.descricao}` : "",
  ]
    .filter(Boolean)
    .join("\n")

  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `${NOME_SALA} · ${item.titulo}`,
    dates: `${inicioCompacto}/${fimExclusivo}`,
    details: detalhes,
    location: LOCAL_SALA,
  })
  return `https://calendar.google.com/calendar/render?${p.toString()}`
}

export function CalendarioAcademico({
  usuario,
  aoVoltar,
  aoIrParaDataNoMapa,
}: {
  usuario: Usuario
  aoVoltar: () => void
  aoIrParaDataNoMapa: (data: DataISO) => void
}) {
  const consulta = useEventosAcademicos()
  const momento = useAgora()
  const hoje = momento.hoje

  const [filtro, setFiltro] = useState<FiltroTipo>("todos")
  const [busca, setBusca] = useState("")
  const [dataFiltrada, setDataFiltrada] = useState<DataISO | null>(null)
  const [editando, setEditando] = useState<EventoAcademico | "novo" | null>(null)
  const [apagando, setApagando] = useState<EventoAcademico | null>(null)

  const eventos = useMemo(() => consulta.data ?? [], [consulta.data])

  const todosItens = useMemo((): ItemLinhaDoTempo[] => {
    const pedagogicos: ItemLinhaDoTempo[] = eventos.map((e) => ({
      ...e,
      original: e,
    }))
    const feriados: ItemLinhaDoTempo[] = SEMESTRE.feriados.map((f) => ({
      id: `feriado_${f.data}`,
      titulo: f.descricao,
      tipo: "feriado",
      data: f.data,
      disciplina: "Calendário UERJ",
      descricao: "Dia sem expediente acadêmico na sala.",
    }))
    return [...pedagogicos, ...feriados].sort((a, b) => a.data.localeCompare(b.data))
  }, [eventos])

  const datasComEvento = useMemo(() => {
    const conj = new Set<DataISO>()
    for (const ev of eventos) {
      const fim = ev.dataFim && ev.dataFim >= ev.data ? ev.dataFim : ev.data
      for (let d = ev.data; d <= fim; d = somarDias(d, 1)) conj.add(d)
    }
    return conj
  }, [eventos])

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return todosItens.filter((item) => {
      if (filtro !== "todos" && item.tipo !== filtro) return false
      if (dataFiltrada) {
        const fim = item.dataFim ?? item.data
        if (dataFiltrada < item.data || dataFiltrada > fim) return false
      }
      if (!termo) return true
      return (
        item.titulo.toLowerCase().includes(termo) ||
        (item.disciplina?.toLowerCase().includes(termo) ?? false) ||
        (item.descricao?.toLowerCase().includes(termo) ?? false)
      )
    })
  }, [todosItens, filtro, dataFiltrada, busca])

  const porMes = useMemo(() => {
    const mapa = new Map<string, ItemLinhaDoTempo[]>()
    for (const item of filtrados) {
      const chave = `${item.data.slice(0, 7)}-01`
      mapa.set(chave, [...(mapa.get(chave) ?? []), item])
    }
    return [...mapa.entries()]
  }, [filtrados])

  const contagens = useMemo(
    () => ({
      provas: eventos.filter((e) => e.tipo === "prova").length,
      entregas: eventos.filter((e) => e.tipo === "entrega").length,
      defesas: eventos.filter((e) => e.tipo === "defesa").length,
      prazosEventos: eventos.filter((e) => e.tipo === "prazo" || e.tipo === "evento").length,
    }),
    [eventos],
  )

  const proximoMarco = useMemo(
    () => eventos.find((e) => (e.dataFim ?? e.data) >= hoje) ?? eventos[0] ?? null,
    [eventos, hoje],
  )

  return (
    <main className="mx-auto max-w-7xl space-y-3 px-3 pb-8 pt-3 sm:space-y-4 sm:px-6 sm:pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">Calendário Acadêmico · {SEMESTRE.rotulo}</h1>
            <p className="hidden text-xs text-suave sm:block">
              Visão pedagógica do PPG-CompMat: provas, entregas de trabalho, qualificações, defesas e prazos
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
                  filtro === op.valor ? "bg-destaque text-white shadow-sm" : "bg-surface-2 text-suave hover:text-texto",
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
              <p className="text-sm font-medium">Nenhuma atividade acadêmica encontrada para esse filtro.</p>
              <Botao
                tamanho="sm"
                className="mt-3"
                onClick={() => {
                  setFiltro("todos")
                  setBusca("")
                  setDataFiltrada(null)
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
                  {itens.map((item) => {
                    const estilo = ESTILO_TIPO[item.tipo]
                    const rotuloTipo = item.tipo === "feriado" ? "Feriado / Recesso" : TIPO_EVENTO_ROTULO[item.tipo]
                    const contagem = textoContagemRegressiva(hoje, item.data, item.dataFim)

                    return (
                      <article
                        key={item.id}
                        className={cx(
                          "rounded-2xl border border-borda bg-surface p-4 shadow-cartao transition",
                          estilo.borda,
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-start gap-3.5">
                            <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-2 px-2 py-2 text-center">
                              <span className="text-[10px] font-semibold uppercase text-suave">
                                {DIA_SEMANA_CURTO[diaSemana(item.data)]}
                              </span>
                              <span className="text-base font-bold tabular-nums leading-tight">
                                {formatarDataCurta(item.data)}
                              </span>
                              {item.dataFim && (
                                <span className="mt-0.5 text-[10px] tabular-nums text-suave">
                                  até {formatarDataCurta(item.dataFim)}
                                </span>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", estilo.badge)}>
                                  {rotuloTipo}
                                </span>
                                {item.disciplina && (
                                  <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-texto/85">
                                    {item.disciplina}
                                  </span>
                                )}
                                {item.horario && (
                                  <span className="text-xs text-suave">· {item.horario}</span>
                                )}
                                {contagem && (
                                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-suave">
                                    {contagem}
                                  </span>
                                )}
                              </div>

                              <h3 className="mt-1.5 text-[15px] font-semibold leading-snug">{item.titulo}</h3>
                              {item.descricao && (
                                <p className="mt-1 text-xs leading-relaxed text-suave">{item.descricao}</p>
                              )}

                              {item.tipo !== "feriado" && (
                                <div className="mt-3">
                                  <BotaoAgenda
                                    rotulo="Adicionar ao Google Agenda"
                                    href={linkAgendaEvento(item)}
                                    className="h-8 px-2.5 text-xs"
                                  />
                                </div>
                              )}
                            </div>
                          </div>

                          {usuario.admin && item.original && (
                            <div className="flex shrink-0 items-center gap-1">
                              <Botao
                                tamanho="sm"
                                variante="fantasma"
                                aria-label={`Editar ${item.titulo}`}
                                title="Editar"
                                onClick={() => setEditando(item.original!)}
                                className="size-8 px-0"
                              >
                                <IconeLapis className="size-3.5" />
                              </Botao>
                              <Botao
                                tamanho="sm"
                                variante="perigo"
                                aria-label={`Apagar ${item.titulo}`}
                                title="Apagar"
                                onClick={() => setApagando(item.original!)}
                                className="size-8 px-0"
                              >
                                <IconeLixeira className="size-3.5" />
                              </Botao>
                            </div>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-borda bg-surface p-4 shadow-cartao sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-suave">Mapa de datas · {SEMESTRE.rotulo}</span>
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
              mesInicial={dataFiltrada ?? (hoje >= SEMESTRE.inicio && hoje <= SEMESTRE.fim ? hoje : SEMESTRE.inicio)}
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
            <div className="text-xs font-semibold uppercase tracking-wide text-destaque">Estrutura pedagógica</div>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-suave">
              <li className="rounded-2xl bg-surface-2/60 p-3">
                <strong className="block text-texto">1. Ciclo Inicial & Ajuste (Março)</strong>
                Aula inaugural, integração na Sala 6145 e consolidação da matrícula nas disciplinas obrigatórias e eletivas.
              </li>
              <li className="rounded-2xl bg-surface-2/60 p-3">
                <strong className="block text-texto">2. Projetos & Avaliações P1 (Abril – Maio)</strong>
                Primeiras entregas computacionais, provas parciais (P1) e depósito de exames de qualificação.
              </li>
              <li className="rounded-2xl bg-surface-2/60 p-3">
                <strong className="block text-texto">3. Workshop, P2 & Defesas (Junho – Julho)</strong>
                Seminários de pesquisa discente, entrega de artigos/projetos finais, provas P2 e relatórios semestrais.
              </li>
            </ul>
          </section>
        </aside>
      </div>

      {usuario.admin && (
        <>
          <DialogoFormularioEvento
            alvo={editando}
            aoFechar={() => setEditando(null)}
          />
          <DialogoConfirmarExclusao
            evento={apagando}
            aoFechar={() => setApagando(null)}
          />
        </>
      )}
    </main>
  )
}

function CartaoResumoPedagogico({
  titulo,
  valor,
  ativo,
  classeCor,
  aoClicar,
}: {
  titulo: string
  valor: number
  ativo: boolean
  classeCor: string
  aoClicar: () => void
}) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-pressed={ativo}
      className={cx(
        "flex cursor-pointer flex-col justify-between rounded-2xl border p-2.5 text-left transition active:scale-[0.99] sm:p-3.5",
        classeCor,
        ativo && "ring-2 ring-destaque",
      )}
    >
      <span className="text-xl font-bold tabular-nums leading-none sm:text-2xl">{valor}</span>
      <span className="mt-1.5 text-[11px] font-semibold leading-tight sm:mt-2 sm:text-xs">{titulo}</span>
    </button>
  )
}

function DialogoFormularioEvento({
  alvo,
  aoFechar,
}: {
  alvo: EventoAcademico | "novo" | null
  aoFechar: () => void
}) {
  const existente = alvo && alvo !== "novo" ? alvo : null
  return (
    <Dialogo
      aberto={alvo !== null}
      aoFechar={aoFechar}
      titulo={existente ? "Editar atividade acadêmica" : "Nova atividade acadêmica"}
      subtitulo="Visível para todos os discentes no Calendário Acadêmico"
      largura="max-w-lg"
    >
      {alvo !== null && (
        <FormularioEvento key={existente?.id ?? "novo"} existente={existente} aoFechar={aoFechar} />
      )}
    </Dialogo>
  )
}

function FormularioEvento({
  existente,
  aoFechar,
}: {
  existente: EventoAcademico | null
  aoFechar: () => void
}) {
  const salvar = useSalvarEventoAcademico()
  const toast = useToast()

  const [titulo, setTitulo] = useState(existente?.titulo ?? "")
  const [tipo, setTipo] = useState<TipoEventoAcademico>(existente?.tipo ?? "prova")
  const [data, setData] = useState<DataISO>(existente?.data ?? SEMESTRE.inicio)
  const [dataFim, setDataFim] = useState<DataISO>(existente?.dataFim ?? "")
  const [disciplina, setDisciplina] = useState(existente?.disciplina ?? "")
  const [horario, setHorario] = useState(existente?.horario ?? "")
  const [descricao, setDescricao] = useState(existente?.descricao ?? "")
  const [erro, setErro] = useState<string | null>(null)

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro(null)
    const rascunho: DadosEventoAcademico = {
      ...(existente ? { id: existente.id } : {}),
      titulo,
      tipo,
      data,
      ...(dataFim ? { dataFim } : {}),
      ...(disciplina ? { disciplina } : {}),
      ...(horario ? { horario } : {}),
      ...(descricao ? { descricao } : {}),
    }
    try {
      validarEventoAcademico(rascunho)
      await salvar.mutateAsync(rascunho)
      toast(existente ? "Atividade atualizada" : "Atividade adicionada ao calendário")
      aoFechar()
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar.")
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4 pt-1">
      <Campo rotulo="Categoria pedagógica">
        <div className="flex flex-wrap gap-1.5">
          {TIPOS_EVENTO_ACADEMICO.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTipo(t)}
              className={cx(
                "cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition",
                tipo === t ? "bg-destaque text-white" : "bg-surface-2 text-suave hover:text-texto",
              )}
            >
              {TIPO_EVENTO_ROTULO[t]}
            </button>
          ))}
        </div>
      </Campo>

      <Campo rotulo="Título">
        <input
          className={classeInput}
          maxLength={MAX_TITULO_EVENTO}
          placeholder="Ex.: Prova P1 de Métodos Numéricos"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          required
        />
      </Campo>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Data inicial">
          <input
            type="date"
            className={classeInput}
            value={data}
            onChange={(e) => setData(e.target.value)}
            required
          />
        </Campo>
        <Campo rotulo="Data final" opcional>
          <input
            type="date"
            className={classeInput}
            min={data}
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
          />
        </Campo>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Disciplina ou área" opcional>
          <input
            className={classeInput}
            maxLength={MAX_DISCIPLINA_EVENTO}
            placeholder="Ex.: Métodos Numéricos"
            value={disciplina}
            onChange={(e) => setDisciplina(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Horário ou prazo" opcional>
          <input
            className={classeInput}
            maxLength={MAX_HORARIO_EVENTO}
            placeholder="Ex.: 14h – 16h ou Até 23h59"
            value={horario}
            onChange={(e) => setHorario(e.target.value)}
          />
        </Campo>
      </div>

      <Campo rotulo="Descrição pedagógica" opcional>
        <textarea
          rows={3}
          maxLength={MAX_DESCRICAO_EVENTO}
          placeholder="Conteúdo cobrado, formato de entrega ou orientações…"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          className="w-full resize-none rounded-xl border border-borda bg-surface px-3.5 py-2.5 text-sm outline-none transition placeholder:text-suave/70 focus:border-destaque focus:ring-4 focus:ring-destaque/15"
        />
      </Campo>

      <AnimatePresence>
        {erro && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-xs font-medium text-perigo">
            {erro}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="flex justify-end gap-2 pt-2">
        <Botao variante="fantasma" onClick={aoFechar} disabled={salvar.isPending}>
          Cancelar
        </Botao>
        <Botao type="submit" variante="primario" carregando={salvar.isPending}>
          Salvar
        </Botao>
      </div>
    </form>
  )
}

function DialogoConfirmarExclusao({
  evento,
  aoFechar,
}: {
  evento: EventoAcademico | null
  aoFechar: () => void
}) {
  const apagar = useApagarEventoAcademico()
  const toast = useToast()

  const confirmar = async () => {
    if (!evento) return
    try {
      await apagar.mutateAsync(evento.id)
      toast("Atividade removida do calendário")
      aoFechar()
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível apagar.", "erro")
    }
  }

  return (
    <Dialogo
      aberto={evento !== null}
      aoFechar={aoFechar}
      titulo="Apagar atividade acadêmica?"
      largura="max-w-md"
      rodape={
        evento && (
          <div className="flex justify-end gap-2">
            <Botao variante="fantasma" onClick={aoFechar} disabled={apagar.isPending}>
              Cancelar
            </Botao>
            <Botao variante="perigo" className="bg-perigo text-white" carregando={apagar.isPending} onClick={confirmar}>
              Apagar
            </Botao>
          </div>
        )
      }
    >
      {evento && (
        <p className="text-sm text-suave">
          Tem certeza de que deseja remover <strong className="text-texto">{evento.titulo}</strong> ({formatarDataCurta(evento.data)}) do calendário acadêmico?
        </p>
      )}
    </Dialogo>
  )
}

function IconeLapis({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

function IconeLixeira({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M6 6l1 14h10l1-14" />
    </svg>
  )
}
