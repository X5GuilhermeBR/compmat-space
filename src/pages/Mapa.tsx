import { AnimatePresence, motion } from "framer-motion"
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react"
import { SEMESTRE } from "../config/app"
import { NUMEROS_BAIAS, PLANTA, TOTAL_BAIAS } from "../config/planta"
import { ehDiaLetivo, feriadoEm, type Momento } from "../domain/calendario"
import { diaSemana, formatarData, formatarDataCurta, formatarDataExtenso, somarDias } from "../domain/datas"
import { descreverAgua, ehAgua } from "../domain/estoque"
import { baiaDoDiscente, datasDaReserva, datasFuturas, descreverRegra, descreverTurnos, ocupacaoEm } from "../domain/reservas"
import { TURNOS, TURNO_INFO, type DataISO, type ItemEstoque, type Reserva, type Turno, type Usuario } from "../domain/tipos"
import { linksDaReserva } from "../lib/agenda"
import { useAgora, useAvisos, useCancelar, useEstoque, useOcupacao, useTodosUsuarios } from "../lib/consultas"
import { BuscaPessoas } from "../components/BuscaPessoas"
import { BarraNavegacaoMobile, Cabecalho, MenuLateral, type SecaoApp } from "../components/Cabecalho"
import { CarrosselBaias } from "../components/CarrosselBaias"
import { ClimaSala } from "../components/ClimaSala"
import { DialogoSala, type AbaDialogoSala } from "../components/DialogoSala"
import { GerenciarUsuarios } from "../components/GerenciarUsuarios"
import { MinhasReservas } from "../components/MinhasReservas"
import { ModalReserva, type InicioReserva } from "../components/ModalReserva"
import { GerenciarMural, MuralAvisos } from "../components/MuralAvisos"
import { AvisoSituacao, NavegacaoTempo } from "../components/NavegacaoTempo"
import { PainelBaia } from "../components/PainelBaia"
import { IconeItem, situacaoEstoque } from "../components/PainelSala"
import { Planta, type EstadoBaia } from "../components/Planta"
import { Botao, BotaoAgenda, cx, Dialogo, IconeMais, Segmentado, Spinner, useTelaEstreita, useToast } from "../components/ui"
import { ModalInscricao } from "../components/ModalInscricao"
import { COMPETENCIA_PADRAO, type CompetenciaInscricao, type DisciplinaSelecionada, type VinculoTipo } from "../domain/inscricao"

const DocumentosLazy = lazy(() => import("./Documentos").then((m) => ({ default: m.Documentos })))
const CalendarioAcademicoLazy = lazy(() => import("./CalendarioAcademico").then((m) => ({ default: m.CalendarioAcademico })))
const ConvivenciaLazy = lazy(() => import("./Convivencia").then((m) => ({ default: m.Convivencia })))
const InscricaoDisciplinasLazy = lazy(() => import("./InscricaoDisciplinas").then((m) => ({ default: m.InscricaoDisciplinas })))

interface Selecao {
  data: DataISO
  turno: Turno
}

function lerUrl(): Selecao | null {
  const p = new URLSearchParams(window.location.search)
  const data = p.get("data")
  const turno = p.get("turno") as Turno | null
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data) || data < SEMESTRE.inicio || data > SEMESTRE.fim) return null
  return { data, turno: turno && TURNOS.includes(turno) ? turno : "manha" }
}

function lerSecaoUrl(): { secao: SecaoApp; docId: string | null } {
  const p = new URLSearchParams(window.location.search)
  const bruto = p.get("secao")
  const secao: SecaoApp =
    bruto === "anexos"
      ? "anexos"
      : bruto === "inscricao"
        ? "inscricao"
        : bruto === "calendario"
          ? "calendario"
          : bruto === "convivencia"
            ? "convivencia"
            : "mapa"
  return { secao, docId: secao === "anexos" ? p.get("doc") : null }
}

function montarQueryString(selecao: Selecao | null, secao: SecaoApp, docId: string | null): string {
  const p = new URLSearchParams(window.location.search)
  if (selecao) {
    p.set("data", selecao.data)
    p.set("turno", selecao.turno)
  } else {
    p.delete("data")
    p.delete("turno")
  }
  if (secao === "anexos") {
    p.set("secao", "anexos")
    if (docId) p.set("doc", docId)
    else p.delete("doc")
  } else if (secao === "inscricao" || secao === "calendario" || secao === "convivencia") {
    p.set("secao", secao)
    p.delete("doc")
  } else {
    p.delete("secao")
    p.delete("doc")
  }
  const qs = p.toString()
  return `${window.location.pathname}${qs ? `?${qs}` : ""}`
}

function textoSituacao(m: Momento): string | null {
  const alvo = `${formatarDataExtenso(m.data)}, ${TURNO_INFO[m.turno].rotulo.toLowerCase()}`
  switch (m.situacao) {
    case "agora":
      return null
    case "fora-horario":
      return `Fora do horário de uso (22h às 8h). Mostrando o próximo turno: ${alvo}.`
    case "sem-expediente":
      return `Hoje não tem expediente. Mostrando o próximo dia letivo: ${alvo}.`
    case "antes-semestre":
      return `O semestre ${SEMESTRE.rotulo} começa em ${formatarData(SEMESTRE.inicio)}. Mostrando o primeiro dia.`
    case "apos-semestre":
      return `O semestre ${SEMESTRE.rotulo} terminou em ${formatarData(SEMESTRE.fim)}. Mostrando o último dia letivo.`
  }
}

function proximoDiaUtilSemestre(atual: DataISO, passo: -1 | 1): DataISO | null {
  let d = somarDias(atual, passo)
  while (d >= SEMESTRE.inicio && d <= SEMESTRE.fim) {
    const sem = diaSemana(d)
    if (sem >= 1 && sem <= 5) return d
    d = somarDias(d, passo)
  }
  return null
}

export function Mapa({ usuario }: { usuario: Usuario }) {
  const momento = useAgora()
  const ocupacao = useOcupacao()
  const reservas = useMemo(() => ocupacao.data ?? [], [ocupacao.data])

  const [selecao, setSelecao] = useState<Selecao | null>(lerUrl)
  const [secaoInicial] = useState(lerSecaoUrl)
  const [secao, setSecao] = useState<SecaoApp>(secaoInicial.secao)
  const [docId, setDocId] = useState<string | null>(secaoInicial.docId)
  const secaoAnterior = useRef<SecaoApp>(secaoInicial.secao)
  const vindoDePopState = useRef(false)

  const atual: Selecao = selecao ?? { data: momento.data, turno: momento.turno }
  const seguindoAgora = selecao === null

  const [busca, setBusca] = useState("")
  const [baiaAberta, setBaiaAberta] = useState<number | null>(null)
  const [reservando, setReservando] = useState<InicioReserva | null>(null)
  const [minhasAbertas, setMinhasAbertas] = useState(false)
  const [plantaAberta, setPlantaAberta] = useState(false)
  const [zoomPlantaMobile, setZoomPlantaMobile] = useState<"ajustar" | "ampliar">("ajustar")
  const [usuariosAbertos, setUsuariosAbertos] = useState(false)
  const [muralAberto, setMuralAberto] = useState(false)
  const [abaSala, setAbaSala] = useState<AbaDialogoSala | null>(null)
  const [inscricaoAberta, setInscricaoAberta] = useState(false)
  const [competenciaInscricao, setCompetenciaInscricao] = useState<CompetenciaInscricao>(COMPETENCIA_PADRAO)
  const [vinculoInscricao, setVinculoInscricao] = useState<VinculoTipo>("mestrado")
  const [disciplinasInscricao, setDisciplinasInscricao] = useState<DisciplinaSelecionada[]>([])
  const qtdInscricaoAtiva = useMemo(
    () => disciplinasInscricao.filter((d) => d.competencia === competenciaInscricao).length,
    [disciplinasInscricao, competenciaInscricao],
  )

  const avisos = useAvisos()
  const estoque = useEstoque()
  const cancelarReservaDia = useCancelar()
  const toast = useToast()
  const todosUsuarios = useTodosUsuarios(usuario.admin)
  const pendentesAdmin = (todosUsuarios.data ?? []).filter((u) => !u.habilitado).length
  const telaEstreita = useTelaEstreita()

  // Sincroniza URL: usa pushState ao trocar entre Mapa e Anexos para que o botão Voltar funcione naturalmente.
  useEffect(() => {
    if (vindoDePopState.current) {
      vindoDePopState.current = false
      secaoAnterior.current = secao
      return
    }
    const url = montarQueryString(selecao, secao, docId)
    if (secaoAnterior.current !== secao) {
      window.history.pushState(null, "", url)
      secaoAnterior.current = secao
    } else {
      window.history.replaceState(null, "", url)
    }
  }, [selecao, secao, docId])

  useEffect(() => {
    const aoVoltarHistorico = () => {
      vindoDePopState.current = true
      const novaSecao = lerSecaoUrl()
      setSecao(novaSecao.secao)
      setDocId(novaSecao.docId)
      setSelecao(lerUrl())
    }
    window.addEventListener("popstate", aoVoltarHistorico)
    return () => window.removeEventListener("popstate", aoVoltarHistorico)
  }, [])

  const algumModalAberto =
    baiaAberta !== null ||
    reservando !== null ||
    minhasAbertas ||
    plantaAberta ||
    usuariosAbertos ||
    muralAberto ||
    abaSala !== null ||
    inscricaoAberta

  // Atalhos de teclado (← e →) no desktop para avançar/voltar dias úteis rapidamente.
  useEffect(() => {
    if (secao !== "mapa" || algumModalAberto) return
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
      const alvo = e.target as HTMLElement | null
      if (alvo && (alvo.matches("input, textarea, select, [contenteditable='true'], [role='radio'], [role='slider']") || alvo.closest("[role='menu'], [role='radiogroup']"))) {
        return
      }
      const destino = proximoDiaUtilSemestre(atual.data, e.key === "ArrowLeft" ? -1 : 1)
      if (destino) {
        e.preventDefault()
        setSelecao({ data: destino, turno: atual.turno })
      }
    }
    window.addEventListener("keydown", aoTeclar)
    return () => window.removeEventListener("keydown", aoTeclar)
  }, [secao, algumModalAberto, atual.data, atual.turno])

  const hoje = momento.hoje
  const minhaBaia = baiaDoDiscente(reservas, usuario.email, SEMESTRE, hoje)
  const diaLetivo = ehDiaLetivo(SEMESTRE, atual.data)
  const feriado = feriadoEm(SEMESTRE, atual.data)
  const semExpediente = diaLetivo ? undefined : feriado ? `Feriado: ${feriado.descricao}` : [0, 6].includes(diaSemana(atual.data)) ? "Fim de semana" : "Fora do semestre"

  const baiasBuscadas = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    if (termo.length < 2) return null
    return new Set(reservas.filter((r) => r.nomeDiscente.toLowerCase().includes(termo)).map((r) => r.baia))
  }, [busca, reservas])

  const estados = useMemo(() => {
    const porTurno = Object.fromEntries(TURNOS.map((t) => [t, ocupacaoEm(reservas, SEMESTRE, atual.data, t)])) as Record<Turno, Map<number, Reserva>>
    const mapa = new Map<number, EstadoBaia>()
    for (const n of NUMEROS_BAIAS) {
      mapa.set(n, {
        ocupante: diaLetivo ? porTurno[atual.turno].get(n) : undefined,
        turnosDoDia: Object.fromEntries(TURNOS.map((t) => [t, diaLetivo && porTurno[t].has(n)])) as Record<Turno, boolean>,
        minha: minhaBaia === n,
        destacada: !!baiasBuscadas?.has(n),
        esmaecida: !!baiasBuscadas && !baiasBuscadas.has(n),
      })
    }
    return mapa
  }, [reservas, atual.data, atual.turno, diaLetivo, minhaBaia, baiasBuscadas])

  const listaEstados = [...estados.values()]
  const ocupadas = listaEstados.filter((e) => e.ocupante).length
  const qtdMestrado = listaEstados.filter((e) => e.ocupante?.nivel === "mestrado").length
  const qtdDoutorado = listaEstados.filter((e) => e.ocupante?.nivel === "doutorado").length
  const minhaReserva = reservas.find((r) => r.emailDiscente === usuario.email && r.baia === minhaBaia && datasFuturas(r, SEMESTRE, hoje).length)
  const linksMinhaAgenda = useMemo(
    () => (minhaReserva ? linksDaReserva(minhaReserva.baia, minhaReserva.turnos, datasFuturas(minhaReserva, SEMESTRE, hoje)) : []),
    [minhaReserva, hoje],
  )

  // "Não vou hoje" (1 clique): encontra reservas ativas do discente para hoje (ou para a data futura selecionada).
  const liberacaoRapida = useMemo(() => {
    const doUsuario = reservas.filter((r) => r.emailDiscente === usuario.email && r.status === "ativa")
    const emHoje = doUsuario.filter((r) => datasDaReserva(r, SEMESTRE).includes(hoje))
    if (emHoje.length > 0) return { data: hoje, ehHoje: true, alvos: emHoje }
    if (atual.data > hoje) {
      const naData = doUsuario.filter((r) => datasDaReserva(r, SEMESTRE).includes(atual.data))
      if (naData.length > 0) return { data: atual.data, ehHoje: false, alvos: naData }
    }
    return null
  }, [reservas, usuario.email, hoje, atual.data])

  const liberarVagaRapido = async () => {
    if (!liberacaoRapida) return
    try {
      await Promise.all(
        liberacaoRapida.alvos.map((r) => cancelarReservaDia.mutateAsync({ id: r.id, datas: [liberacaoRapida.data] })),
      )
      toast(
        liberacaoRapida.ehHoje
          ? "Vaga liberada hoje! Obrigado por avisar os colegas."
          : `Vaga liberada em ${formatarDataCurta(liberacaoRapida.data)}!`,
      )
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível liberar o dia.", "erro")
    }
  }

  const planta = (
    <Planta
      estados={estados}
      turno={atual.turno}
      semExpediente={semExpediente}
      chaveAnimacao={`${atual.data}-${atual.turno}`}
      aoEscolher={(baia) => {
        setPlantaAberta(false)
        setBaiaAberta(baia)
      }}
    />
  )

  const abrirReserva = (inicio: InicioReserva = {}) => {
    setBaiaAberta(null)
    setMinhasAbertas(false)
    setReservando({ data: atual.data, ...inicio })
  }

  return (
    <div className="flex min-h-dvh flex-col pb-20 md:pb-0">
      <Cabecalho
        usuario={usuario}
        secao={secao}
        aoMudarSecao={setSecao}
        aoAbrirSala={setAbaSala}
        aoUsuarios={() => setUsuariosAbertos(true)}
        aoMural={() => setMuralAberto(true)}

      />

      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        <MenuLateral
          secao={secao}
          minhaBaia={minhaBaia}
          qtdInscricao={qtdInscricaoAtiva}
          aoMudarSecao={setSecao}
          aoMinhas={() => setMinhasAbertas(true)}
        />

        <div className={cx("min-w-0 flex-1", secao === "mapa" ? "md:pb-8" : "md:pb-6")}>
          <AnimatePresence mode="wait" initial={false}>
            {secao === "inscricao" ? (
              <motion.div
                key="inscricao"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Suspense
                  fallback={
                    <div className="grid min-h-[50dvh] place-items-center text-suave">
                      <Spinner />
                    </div>
                  }
                >
                  <InscricaoDisciplinasLazy
                    usuario={usuario}
                    competencia={competenciaInscricao}
                    aoMudarCompetencia={setCompetenciaInscricao}
                    disciplinasSelecionadas={disciplinasInscricao}
                    aoMudarDisciplinas={setDisciplinasInscricao}
                    vinculoPreferido={vinculoInscricao}
                    aoMudarVinculoPreferido={setVinculoInscricao}
                    aoAbrirFormularioPdf={() => setInscricaoAberta(true)}
                  />
                </Suspense>
              </motion.div>
            ) : secao === "anexos" ? (
              <motion.div
                key="anexos"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Suspense
                  fallback={
                    <div className="grid min-h-[50dvh] place-items-center text-suave">
                      <Spinner />
                    </div>
                  }
                >
                  <DocumentosLazy
                    usuario={usuario}
                    documentoInicialId={docId}
                    aoSelecionarDocumento={setDocId}
                    aoVoltar={() => setSecao("mapa")}
                  />
                </Suspense>
              </motion.div>
            ) : secao === "calendario" ? (
              <motion.div
                key="calendario"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Suspense
                  fallback={
                    <div className="grid min-h-[50dvh] place-items-center text-suave">
                      <Spinner />
                    </div>
                  }
                >
                  <CalendarioAcademicoLazy usuario={usuario} />
                </Suspense>
              </motion.div>
            ) : secao === "convivencia" ? (
              <motion.div
                key="convivencia"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Suspense
                  fallback={
                    <div className="grid min-h-[50dvh] place-items-center text-suave">
                      <Spinner />
                    </div>
                  }
                >
                  <ConvivenciaLazy aoAbrirAnexos={() => setSecao("anexos")} />
                </Suspense>
              </motion.div>
            ) : (
              <motion.main
                key="mapa"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="mx-auto max-w-7xl space-y-2.5 px-3 pt-2.5 sm:space-y-4 sm:px-6 sm:pt-4"
              >
                {usuario.admin && pendentesAdmin > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-doutorado/35 bg-doutorado-suave/60 px-4 py-2.5 text-sm">
                    <span className="font-medium">
                      <strong>{pendentesAdmin}</strong> {pendentesAdmin === 1 ? "pessoa aguarda" : "pessoas aguardam"} liberação de acesso ao sistema.
                    </span>
                    <Botao tamanho="sm" onClick={() => setUsuariosAbertos(true)}>
                      Gerenciar usuários
                    </Botao>
                  </div>
                )}

                <MuralAvisos usuario={usuario} aoGerenciar={() => setMuralAberto(true)} />

                <FaixaDestaquesSala
                  itensEstoque={estoque.data ?? []}
                  aoAbrirSala={setAbaSala}
                  aoAbrirConvivencia={() => setSecao("convivencia")}
                  aoAbrirCalendario={() => setSecao("calendario")}
                  aoAbrirAnexos={() => setSecao("anexos")}
                />

                <section className="rounded-2xl border border-borda bg-surface p-3 shadow-cartao sm:rounded-3xl sm:p-5">
                  <NavegacaoTempo
                    data={atual.data}
                    turno={atual.turno}
                    hoje={hoje}
                    aoMudarData={(data) => setSelecao({ data, turno: atual.turno })}
                    aoMudarTurno={(turno) => setSelecao({ data: atual.data, turno })}
                  />
                </section>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.h1
                        key={`${atual.data}-${atual.turno}`}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.18 }}
                        className="text-[15px] font-semibold tracking-tight first-letter:uppercase sm:text-lg"
                      >
                        {formatarDataExtenso(atual.data)} · {TURNO_INFO[atual.turno].rotulo}
                      </motion.h1>
                    </AnimatePresence>
                    <ClimaSala data={atual.data} />
                  </div>
                  <AnimatePresence>
                    {!seguindoAgora && (
                      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}>
                        <Botao tamanho="sm" onClick={() => setSelecao(null)}>
                          <span className="size-1.5 rounded-full bg-destaque" />
                          Voltar para agora
                        </Botao>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <AvisoSituacao texto={seguindoAgora ? textoSituacao(momento) : null} />

                <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1fr)_310px] lg:items-start">
                  <section className="relative min-w-0 overflow-hidden rounded-2xl border border-borda bg-surface p-3 shadow-cartao sm:rounded-3xl sm:p-5">
                    <StatusOcupacaoMapa
                      ocupadas={ocupadas}
                      livres={TOTAL_BAIAS - ocupadas}
                      qtdMestrado={qtdMestrado}
                      qtdDoutorado={qtdDoutorado}
                      semExpediente={semExpediente}
                      carregando={ocupacao.isLoading}
                    />

                    {ocupacao.isLoading ? (
                      telaEstreita ? <EsqueletoCarrossel /> : <EsqueletoPlanta />
                    ) : ocupacao.isError && !ocupacao.data ? (
                      <div className="grid min-h-60 place-items-center text-center" style={telaEstreita ? undefined : { aspectRatio: `${PLANTA.largura} / ${PLANTA.altura}` }}>
                        <div>
                          <p className="text-sm font-medium">Não foi possível carregar a ocupação.</p>
                          <p className="mt-1 text-sm text-suave">{ocupacao.error.message}</p>
                          <Botao className="mt-4" onClick={() => ocupacao.refetch()}>
                            Tentar de novo
                          </Botao>
                        </div>
                      </div>
                    ) : telaEstreita ? (
                      <CarrosselBaias estados={estados} turno={atual.turno} semExpediente={semExpediente} chaveAnimacao={`${atual.data}-${atual.turno}`} aoEscolher={setBaiaAberta} />
                    ) : (
                      <div className="overflow-x-auto">
                        <div className="min-w-[500px]">{planta}</div>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-borda pt-3 px-1 text-xs text-suave">
                      <ul className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5" aria-label="Legenda do mapa">
                        <ItemLegendaCompacta cor="border-[1.5px] border-livre-borda bg-livre-suave" texto="Livre" />
                        <ItemLegendaCompacta cor="border-[1.5px] border-ocupado-borda bg-ocupado-suave" texto="Ocupada" />
                        <ItemLegendaCompacta cor="border-2 border-dashed border-destaque" texto="Sua mesa" />
                        <li className="hidden items-center gap-1.5 sm:flex">
                          <span className="flex gap-0.5" aria-hidden>
                            <span className="size-1.5 rounded-full bg-livre/70" />
                            <span className="size-1.5 rounded-full bg-ocupado/80" />
                            <span className="size-1.5 rounded-full bg-livre/70" />
                          </span>
                          <span>Turnos do dia</span>
                        </li>
                      </ul>

                      <div className="ml-auto flex items-center gap-2.5">
                        {telaEstreita && (
                          <button
                            type="button"
                            onClick={() => setPlantaAberta(true)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-borda px-2.5 py-1 font-medium text-texto transition hover:bg-surface-2"
                          >
                            <IconePlanta className="size-3.5" />
                            Ver planta
                          </button>
                        )}
                        {ocupacao.dataUpdatedAt > 0 && (
                          <span className="hidden min-[440px]:inline">
                            {`Atualizado às ${new Date(ocupacao.dataUpdatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            ocupacao.refetch()
                            avisos.refetch()
                            estoque.refetch()
                          }}
                          disabled={ocupacao.isFetching}
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-borda px-2.5 py-1 font-medium text-texto transition hover:bg-surface-2 disabled:cursor-default disabled:opacity-60"
                        >
                          {ocupacao.isFetching ? <Spinner className="size-3" /> : <IconeAtualizar className="size-3.5" />}
                          {ocupacao.isFetching ? "Atualizando…" : "Atualizar"}
                        </button>
                      </div>
                    </div>
                  </section>

                  <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start items-start gap-3 sm:gap-3.5 md:grid-cols-[260px_minmax(0,1fr)] lg:flex lg:flex-col lg:items-stretch">
                    {minhaReserva ? (
                      <motion.section layout className="flex shrink-0 flex-col justify-between rounded-2xl border border-destaque/30 bg-destaque-suave/50 p-3.5 sm:rounded-3xl sm:p-5">
                        <div>
                          <div className="text-[11px] font-medium uppercase tracking-wide text-destaque sm:text-xs">Sua mesa</div>
                          <div className="mt-1 flex items-center gap-3">
                            <span className="text-2xl font-semibold tracking-tight sm:text-4xl">{minhaReserva.baia}</span>
                            <div className="min-w-0 text-xs sm:text-sm">
                              <div className="font-medium">{descreverTurnos(minhaReserva.turnos)}</div>
                              <div className="truncate text-[11px] text-suave sm:text-xs">{descreverRegra(minhaReserva.regra)}</div>
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 space-y-2">
                          {liberacaoRapida && (
                            <Botao
                              tamanho="sm"
                              variante="perigo"
                              carregando={cancelarReservaDia.isPending}
                              onClick={liberarVagaRapido}
                              className="w-full"
                            >
                              {liberacaoRapida.ehHoje
                                ? "Não vou hoje · Liberar só hoje"
                                : `Liberar só em ${formatarDataCurta(liberacaoRapida.data)}`}
                            </Botao>
                          )}
                          <Botao tamanho="sm" className="w-full" onClick={() => setMinhasAbertas(true)}>
                            Ver minhas reservas
                          </Botao>
                          {linksMinhaAgenda.length === 1 && (
                            <BotaoAgenda rotulo="Google Agenda" href={linksMinhaAgenda[0].href} className="h-8 w-full text-xs" />
                          )}
                        </div>
                      </motion.section>
                    ) : (
                      <section className="flex shrink-0 flex-col items-center justify-center rounded-2xl border border-dashed border-borda-forte bg-surface/60 p-3.5 text-center sm:rounded-3xl sm:p-5">
                        <p className="text-sm font-medium">Você ainda não tem mesa</p>
                        <p className="mt-1 text-xs text-suave">Toque numa mesa livre ou use o botão abaixo.</p>
                        <Botao variante="primario" tamanho="sm" className="mt-3" onClick={() => abrirReserva({ turno: atual.turno })}>
                          <IconeMais className="size-3.5" />
                          Reservar mesa
                        </Botao>
                      </section>
                    )}

                    <BuscaPessoas
                      busca={busca}
                      aoMudarBusca={setBusca}
                      data={atual.data}
                      hoje={hoje}
                      turnoSelecionado={atual.turno}
                      diaLetivo={diaLetivo}
                      reservas={reservas}
                      usuario={usuario}
                      aoEscolher={(nome, turno) => {
                        setBusca(nome)
                        setSelecao({ data: atual.data, turno })
                        if (telaEstreita) window.scrollTo({ top: 0, behavior: "smooth" })
                      }}
                    />
                  </aside>
                </div>
              </motion.main>
            )}
          </AnimatePresence>
        </div>
      </div>

      <BarraNavegacaoMobile
        secao={secao}
        minhaBaia={minhaBaia}
        qtdInscricao={qtdInscricaoAtiva}
        aoMudarSecao={setSecao}
        aoMinhas={() => setMinhasAbertas(true)}
      />

      {telaEstreita && (
        <Dialogo
          aberto={plantaAberta}
          aoFechar={() => setPlantaAberta(false)}
          titulo="Planta da sala"
          subtitulo={
            <span className="inline-block first-letter:uppercase">
              {formatarDataExtenso(atual.data)} · {TURNO_INFO[atual.turno].rotulo}
            </span>
          }
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs text-suave">Toque numa mesa para ver os detalhes.</p>
            <Segmentado
              id="zoom-planta"
              className="w-40 shrink-0"
              valor={zoomPlantaMobile}
              aoMudar={setZoomPlantaMobile}
              opcoes={[
                { valor: "ajustar", rotulo: "Ajustar" },
                { valor: "ampliar", rotulo: "Ampliar" },
              ]}
            />
          </div>
          <div className="-mx-6 overflow-x-auto px-6 pb-2">
            <div className={zoomPlantaMobile === "ampliar" ? "w-[640px]" : "w-full"}>{planta}</div>
          </div>
        </Dialogo>
      )}

      <DialogoSala
        aba={abaSala}
        aoMudarAba={setAbaSala}
        aoFechar={() => setAbaSala(null)}
        aoAbrirAnexos={() => setSecao("anexos")}
        usuario={usuario}
      />

      <PainelBaia
        baia={baiaAberta}
        data={atual.data}
        turnoSelecionado={atual.turno}
        diaLetivo={diaLetivo}
        reservas={reservas}
        usuario={usuario}
        hoje={hoje}
        aoFechar={() => setBaiaAberta(null)}
        aoReservar={(baia, turno) => abrirReserva({ baia, turno })}
      />
      <ModalReserva
        aberto={reservando !== null}
        inicio={reservando ?? {}}
        aoFechar={() => setReservando(null)}
        aoReservar={() => setBusca("")}
        usuario={usuario}
        reservas={reservas}
        hoje={hoje}
      />
      <ModalInscricao
        aberto={inscricaoAberta}
        aoFechar={() => setInscricaoAberta(false)}
        usuario={usuario}
        competencia={competenciaInscricao}
        aoMudarCompetencia={setCompetenciaInscricao}
        vinculoInicial={vinculoInscricao}
        aoMudarVinculo={setVinculoInscricao}
        disciplinasSelecionadas={disciplinasInscricao}
        aoMudarDisciplinas={setDisciplinasInscricao}
      />
      {usuario.admin && <GerenciarMural aberto={muralAberto} aoFechar={() => setMuralAberto(false)} />}
      {usuario.admin && <GerenciarUsuarios aberto={usuariosAbertos} aoFechar={() => setUsuariosAbertos(false)} usuario={usuario} />}
      <MinhasReservas
        aberto={minhasAbertas}
        aoFechar={() => setMinhasAbertas(false)}
        reservas={reservas}
        usuario={usuario}
        hoje={hoje}
        aoNovaReserva={() => abrirReserva({ turno: atual.turno })}
      />
    </div>
  )
}

/** Faixa de acesso rápido que traz à tona os itens úteis da sala: estoque (água/café), Pix, regras/localização e anexos. */
function FaixaDestaquesSala({
  itensEstoque,
  aoAbrirSala,
  aoAbrirAnexos,
}: {
  itensEstoque: ItemEstoque[]
  aoAbrirSala: (aba: AbaDialogoSala) => void
  aoAbrirConvivencia: () => void
  aoAbrirCalendario: () => void
  aoAbrirAnexos: () => void
}) {
  const classeChip =
    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition sm:px-3 sm:py-1.5 sm:text-xs"

  return (
    <div className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:gap-2 sm:px-0 [&::-webkit-scrollbar]:hidden">
      {itensEstoque.slice(0, 3).map((item) => {
        const alerta = situacaoEstoque(item)
        const resumo = ehAgua(item.item)
          ? descreverAgua(item.quantidade) ?? `${item.quantidade ?? "–"}`
          : item.quantidade !== null
            ? `${item.quantidade}`
            : "–"
        return (
          <button
            key={item.item}
            type="button"
            onClick={() => aoAbrirSala("estoque")}
            className={cx(
              classeChip,
              alerta
                ? "border-perigo/35 bg-perigo-suave/70 text-perigo hover:brightness-95"
                : "border-borda bg-surface text-texto hover:bg-surface-2",
            )}
          >
            <IconeItem nome={item.item} className="size-3.5 shrink-0" />
            <span>{item.item}:</span>
            <span className="font-semibold">{alerta ?? resumo}</span>
          </button>
        )
      })}

      <button
        type="button"
        onClick={aoAbrirAnexos}
        className={cx(classeChip, "border-borda bg-surface text-suave hover:bg-surface-2 hover:text-texto md:hidden")}
      >
        <span>Regulamento (PDF)</span>
      </button>
    </div>
  )
}

function StatusOcupacaoMapa({
  ocupadas,
  livres,
  qtdMestrado,
  qtdDoutorado,
  semExpediente,
  carregando,
}: {
  ocupadas: number
  livres: number
  qtdMestrado: number
  qtdDoutorado: number
  semExpediente?: string
  carregando: boolean
}) {
  if (carregando) {
    return (
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-borda px-1 pb-3">
        <div className="h-6 w-48 animate-pulse rounded-full bg-surface-2" />
        <div className="h-2 w-24 animate-pulse rounded-full bg-surface-2" />
      </div>
    )
  }

  const percentual = Math.round((ocupadas / TOTAL_BAIAS) * 100)

  return (
    <div
      role="status"
      aria-label="Status de ocupação da sala"
      className="mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-borda px-1 pb-2.5 text-[11px] sm:mb-3 sm:gap-x-4 sm:pb-3 sm:text-xs"
    >
      {semExpediente ? (
        <span className="inline-flex items-center gap-2 font-medium text-suave">
          <span className="size-2 rounded-full bg-borda-forte" aria-hidden />
          Sem expediente · {semExpediente}
        </span>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="mr-0.5 text-xs font-semibold tabular-nums text-texto sm:text-sm">
            {ocupadas} <span className="font-normal text-suave">de {TOTAL_BAIAS} mesas ocupadas</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-livre-borda/60 bg-livre-suave px-2 py-0.5 font-semibold tabular-nums text-livre sm:gap-1.5 sm:px-2.5">
            <span className="size-1.5 rounded-full bg-livre" aria-hidden />
            {livres} {livres === 1 ? "livre" : "livres"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-ocupado-borda/60 bg-ocupado-suave px-2 py-0.5 font-semibold tabular-nums text-ocupado sm:gap-1.5 sm:px-2.5">
            <span className="size-1.5 rounded-full bg-ocupado" aria-hidden />
            {ocupadas} {ocupadas === 1 ? "ocupada" : "ocupadas"}
          </span>
          {ocupadas > 0 && (
            <span className="hidden rounded-full bg-surface-2 px-2.5 py-0.5 font-medium tabular-nums text-suave sm:inline-flex">
              {qtdMestrado} Mestrado · {qtdDoutorado} Doutorado
            </span>
          )}
        </div>
      )}

      {!semExpediente && (
        <div className="ml-auto flex items-center gap-2">
          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-livre-suave sm:h-2 sm:w-32" aria-hidden>
            <motion.div
              className="h-full rounded-full bg-ocupado-borda"
              initial={false}
              animate={{ width: `${(ocupadas / TOTAL_BAIAS) * 100}%` }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            />
          </div>
          <span className="font-semibold tabular-nums text-suave">{percentual}%</span>
        </div>
      )}
    </div>
  )
}

function ItemLegendaCompacta({ cor, texto }: { cor: string; texto: string }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span className={cx("h-3.5 w-5 rounded-md", cor)} />
      <span>{texto}</span>
    </li>
  )
}

function IconeAtualizar({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </svg>
  )
}

function IconePlanta({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h7v10M14 4v6h7" />
    </svg>
  )
}

function EsqueletoCarrossel() {
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-11">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-2xl bg-surface-2" style={{ animationDelay: `${i * 80}ms` }} />
      ))}
    </div>
  )
}

function EsqueletoPlanta() {
  return (
    <div className="relative w-full" style={{ aspectRatio: `${PLANTA.largura} / ${PLANTA.altura}` }}>
      {Array.from({ length: 21 }, (_, i) => (
        <div
          key={i}
          className="absolute animate-pulse rounded-xl bg-surface-2"
          style={{ left: `${12 + (i % 5) * 16}%`, top: `${8 + Math.floor(i / 5) * 18}%`, width: "13%", height: "10%", animationDelay: `${i * 60}ms` }}
        />
      ))}
    </div>
  )
}
