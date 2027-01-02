import { useEffect, useMemo, useState } from "react"
import { DISCIPLINAS_COMPMAT, METADADOS_COMPETENCIAS } from "../config/disciplinas"
import {
    COMPETENCIAS_INSCRICAO,
    COMPETENCIA_PADRAO,
    MAX_DISCIPLINAS,
    atendeFiltroNivelNatureza,
    formatarDataHoje,
    formatarTelefone,
    type BolsistaAgencia,
    type CompetenciaInscricao,
    type DisciplinaSelecionada,
    type FiltroNaturezaDisciplina,
    type VinculoTipo,
} from "../domain/inscricao"
import type { Usuario } from "../domain/tipos"
import { useOrientadores } from "../lib/consultas"
import { gerarPdfInscricao } from "../lib/inscricaoPdf"
import { Alerta } from "./ModalReserva"
import { Botao, Campo, classeInput, cx, Dialogo, Segmentado, useToast } from "./ui"

type ModoEmail = "gmail" | "outro"

export function ModalInscricao({
    aberto,
    aoFechar,
    usuario,
    competencia = COMPETENCIA_PADRAO,
    aoMudarCompetencia,
    vinculoInicial = "mestrado",
    aoMudarVinculo,
    disciplinasSelecionadas,
    aoMudarDisciplinas,
}: {
    aberto: boolean
    aoFechar: () => void
    usuario: Usuario
    competencia?: CompetenciaInscricao
    aoMudarCompetencia?: (nova: CompetenciaInscricao) => void
    vinculoInicial?: VinculoTipo
    aoMudarVinculo?: (novo: VinculoTipo) => void
    disciplinasSelecionadas?: DisciplinaSelecionada[]
    aoMudarDisciplinas?: (lista: DisciplinaSelecionada[]) => void
}) {
    const toast = useToast()
    const orientadoresQuery = useOrientadores(aberto)
    const listaOrientadores = orientadoresQuery.data ?? []

    const [competenciaInterna, setCompetenciaInterna] = useState<CompetenciaInscricao>(competencia)
    const [nomeCompleto, setNomeCompleto] = useState(usuario.nome)
    const [vinculo, setVinculo] = useState<VinculoTipo>(vinculoInicial)
    const [matricula, setMatricula] = useState("")
    const [telefone, setTelefone] = useState("")
    const [bolsista, setBolsista] = useState(false)
    const [agencia, setAgencia] = useState<BolsistaAgencia | undefined>(undefined)
    const [modoEmail, setModoEmail] = useState<ModoEmail>("gmail")
    const [outroEmail, setOutroEmail] = useState("")
    const [orientadorSelecionado, setOrientadorSelecionado] = useState("")
    const [orientadores, setOrientadores] = useState<string[]>([])
    const [filtroNatureza, setFiltroNatureza] = useState<FiltroNaturezaDisciplina>("todas")
    const [disciplinasInternas, setDisciplinasInternas] = useState<DisciplinaSelecionada[]>([])
    const [gerando, setGerando] = useState(false)
    const [erro, setErro] = useState<string | null>(null)

    const competenciaAtiva = aoMudarCompetencia ? competencia : competenciaInterna
    const definirCompetencia = (nova: CompetenciaInscricao) => {
        if (aoMudarCompetencia) aoMudarCompetencia(nova)
        else setCompetenciaInterna(nova)
    }

    const todasSelecionadas = disciplinasSelecionadas ?? disciplinasInternas
    const definirTodasSelecionadas = (novaLista: DisciplinaSelecionada[]) => {
        if (aoMudarDisciplinas) aoMudarDisciplinas(novaLista)
        else setDisciplinasInternas(novaLista)
    }

    const disciplinas = useMemo(
        () => todasSelecionadas.filter((d) => d.competencia === competenciaAtiva),
        [todasSelecionadas, competenciaAtiva],
    )

    const dataDocumento = useMemo(() => formatarDataHoje(), [aberto])

    useEffect(() => {
        setNomeCompleto(usuario.nome)
    }, [usuario.nome, usuario.email])

    useEffect(() => {
        setVinculo(vinculoInicial)
    }, [vinculoInicial])

    useEffect(() => {
        if (aberto) setErro(null)
    }, [aberto])

    const mudarVinculo = (novo: VinculoTipo) => {
        setVinculo(novo)
        aoMudarVinculo?.(novo)
    }

    const emailFinal = modoEmail === "gmail" ? usuario.email : outroEmail.trim()
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFinal)

    const orientadoresDisponiveis = useMemo(
        () => listaOrientadores.filter((o) => !orientadores.includes(o)),
        [listaOrientadores, orientadores],
    )

    const adicionarOrientador = (valor?: string) => {
        const alvo = valor ?? orientadorSelecionado
        if (!alvo || orientadores.length >= 2 || orientadores.includes(alvo)) return
        setOrientadores((atual) => [...atual, alvo])
        setOrientadorSelecionado("")
    }

    const removerOrientador = (nome: string) => {
        setOrientadores((atual) => atual.filter((o) => o !== nome))
    }

    const opcoesDisponiveis = useMemo(
        () =>
            DISCIPLINAS_COMPMAT.filter(
                (d) =>
                    d.competencia === competenciaAtiva &&
                    atendeFiltroNivelNatureza(d, vinculo, filtroNatureza) &&
                    !disciplinas.some((sel) => sel.codigo === d.codigo),
            ),
        [competenciaAtiva, vinculo, filtroNatureza, disciplinas],
    )

    const selecionarDisciplinaAutomaticamente = (codigo: string) => {
        if (!codigo || disciplinas.length >= MAX_DISCIPLINAS) return
        const item = DISCIPLINAS_COMPMAT.find(
            (d) => d.competencia === competenciaAtiva && d.codigo === codigo,
        )
        if (!item) return
        definirTodasSelecionadas([...todasSelecionadas, { ...item, aproveitamento: false }])
    }

    const removerDisciplina = (codigo: string) => {
        definirTodasSelecionadas(
            todasSelecionadas.filter(
                (d) => !(d.competencia === competenciaAtiva && d.codigo === codigo),
            ),
        )
    }

    const alternarAproveitamento = (codigo: string, valor: boolean) => {
        definirTodasSelecionadas(
            todasSelecionadas.map((d) =>
                d.competencia === competenciaAtiva && d.codigo === codigo
                    ? { ...d, aproveitamento: valor }
                    : d,
            ),
        )
    }

    const metaComp = METADADOS_COMPETENCIAS[competenciaAtiva]

    const formularioValido =
        metaComp.disponivel &&
        nomeCompleto.trim().length > 2 &&
        matricula.length === 7 &&
        telefone.replace(/\D/g, "").length >= 10 &&
        emailValido &&
        orientadores.length > 0 &&
        (!bolsista || !!agencia) &&
        disciplinas.length > 0

    const gerarDocumento = async () => {
        if (!formularioValido) return
        setErro(null)
        setGerando(true)
        try {
            await gerarPdfInscricao({
                nomeCompleto: nomeCompleto.trim(),
                vinculo,
                matricula: matricula.trim(),
                telefone: telefone.trim(),
                bolsista,
                agencia: bolsista ? agencia : undefined,
                email: emailFinal,
                orientadores: orientadores.join(" / "),
                disciplinas,
                dataDocumento,
                periodo: competenciaAtiva,
            })
            toast("Formulário de inscrição gerado com sucesso", "sucesso")
            aoFechar()
        } catch (e) {
            setErro(e instanceof Error ? e.message : "Não foi possível gerar o PDF.")
        } finally {
            setGerando(false)
        }
    }

    return (
        <Dialogo
            aberto={aberto}
            aoFechar={aoFechar}
            largura="max-w-xl"
            titulo="Inscrição em disciplinas"
            subtitulo={
                <span className="text-xs text-suave">
                    Competência {competenciaAtiva} · Emitido em {dataDocumento} (dados não são salvos no servidor)
                </span>
            }
            rodape={
                <div className="flex items-center justify-between gap-3">
                    <Botao variante="fantasma" onClick={aoFechar}>
                        Voltar às disciplinas
                    </Botao>
                    <Botao variante="primario" disabled={!formularioValido} carregando={gerando} onClick={gerarDocumento}>
                        Gerar Documento
                    </Botao>
                </div>
            }
        >
            <div className="space-y-4 pt-2">
                {erro && <Alerta tipo="erro">{erro}</Alerta>}

                <Campo rotulo="Competência da inscrição">
                    <Segmentado
                        id="competencia-inscricao-modal"
                        valor={competenciaAtiva}
                        aoMudar={definirCompetencia}
                        opcoes={COMPETENCIAS_INSCRICAO.map((c) => ({
                            valor: c,
                            rotulo: METADADOS_COMPETENCIAS[c].disponivel ? c : `${c} (em breve)`,
                        }))}
                    />
                </Campo>

                {!metaComp.disponivel && (
                    <Alerta tipo="aviso">
                        Ainda não há disciplinas publicadas pelo PPG-COMPMAT para{" "}
                        <strong>{competenciaAtiva}</strong>. Selecione <strong>2026/2</strong> para
                        preencher o formulário PDF.
                    </Alerta>
                )}

                <Campo rotulo="Nome completo" dica="Pré-preenchido com sua conta. Edite se precisar completar.">
                    <input
                        className={classeInput}
                        value={nomeCompleto}
                        onChange={(e) => setNomeCompleto(e.target.value)}
                        placeholder="Seu nome completo"
                    />
                </Campo>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Campo rotulo="Vínculo">
                        <Segmentado
                            id="vinculo-inscricao"
                            valor={vinculo}
                            aoMudar={mudarVinculo}
                            opcoes={[
                                { valor: "mestrado", rotulo: "Mestrado" },
                                { valor: "doutorado", rotulo: "Doutorado" },
                            ]}
                        />
                    </Campo>

                    <Campo
                        rotulo={`Matrícula (${vinculo === "mestrado" ? "ME" : "DO"})`}
                        dica="Informe os 7 números da matrícula."
                    >
                        <input
                            className={classeInput}
                            inputMode="numeric"
                            maxLength={7}
                            value={matricula}
                            onChange={(e) => setMatricula(e.target.value.replace(/\D/g, "").slice(0, 7))}
                            placeholder="Ex.: 1234567"
                        />
                    </Campo>
                </div>

                <Campo rotulo="Telefone">
                    <input
                        className={classeInput}
                        value={telefone}
                        onChange={(e) => setTelefone(formatarTelefone(e.target.value))}
                        placeholder="(21) 99999-9999"
                    />
                </Campo>

                <Campo
                    rotulo="E-mail"
                    dica={
                        modoEmail === "gmail"
                            ? `Será usado o e-mail cadastrado no COMPMAT (${usuario.email}).`
                            : "Informe o e-mail que deseja colocar no formulário."
                    }
                >
                    <div className="space-y-2">
                        <Segmentado
                            id="modo-email-inscricao"
                            valor={modoEmail}
                            aoMudar={setModoEmail}
                            opcoes={[
                                { valor: "gmail", rotulo: "Usar Gmail" },
                                { valor: "outro", rotulo: "Outro" },
                            ]}
                        />
                        {modoEmail === "outro" && (
                            <input
                                type="email"
                                className={classeInput}
                                value={outroEmail}
                                onChange={(e) => setOutroEmail(e.target.value)}
                                placeholder="seu.email@dominio.com"
                            />
                        )}
                    </div>
                </Campo>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Campo rotulo="Bolsista">
                        <Segmentado
                            id="bolsista-inscricao"
                            valor={bolsista ? "sim" : "nao"}
                            aoMudar={(v) => {
                                const ehBolsista = v === "sim"
                                setBolsista(ehBolsista)
                                if (!ehBolsista) setAgencia(undefined)
                            }}
                            opcoes={[
                                { valor: "nao", rotulo: "Não" },
                                { valor: "sim", rotulo: "Sim" },
                            ]}
                        />
                    </Campo>

                    {bolsista && (
                        <Campo rotulo="Agência de fomento">
                            <select
                                aria-label="Agência de fomento"
                                className={cx(classeInput, "cursor-pointer appearance-auto")}
                                value={agencia ?? ""}
                                onChange={(e) => setAgencia((e.target.value || undefined) as BolsistaAgencia | undefined)}
                            >
                                <option value="">Selecione...</option>
                                <option value="CAPES">CAPES</option>
                                <option value="FAPERJ">FAPERJ</option>
                            </select>
                        </Campo>
                    )}
                </div>

                <Campo
                    rotulo={`Orientador(es) (${orientadores.length}/2)`}
                    dica="Selecione para adicionar (caso tenha dois orientadores, selecione ambos)."
                >
                    {orientadoresQuery.isLoading ? (
                        <div className={cx(classeInput, "flex items-center text-suave")}>Carregando…</div>
                    ) : (
                        <div className="flex gap-2">
                            <select
                                aria-label="Selecionar orientador"
                                className={cx(classeInput, "flex-1 cursor-pointer appearance-auto")}
                                value={orientadorSelecionado}
                                disabled={orientadores.length >= 2}
                                onChange={(e) => {
                                    const val = e.target.value
                                    if (val) adicionarOrientador(val)
                                }}
                            >
                                <option value="">Selecione um orientador...</option>
                                {orientadoresDisponiveis.map((o) => (
                                    <option key={o} value={o}>
                                        {o}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {orientadores.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                            {orientadores.map((o) => (
                                <span
                                    key={o}
                                    className="inline-flex items-center gap-2 rounded-xl border border-borda bg-surface-2/60 px-3 py-1.5 text-sm"
                                >
                                    <span>{o}</span>
                                    <button
                                        type="button"
                                        onClick={() => removerOrientador(o)}
                                        className="cursor-pointer text-xs text-perigo hover:underline"
                                    >
                                        Remover
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}
                </Campo>

                <Campo
                    rotulo={`Disciplinas no PDF (${disciplinas.length}/${MAX_DISCIPLINAS})`}
                    dica="Ao selecionar uma disciplina abaixo (ou na tela de Inscrição), ela preenche o PDF automaticamente."
                >
                    {metaComp.disponivel && (
                        <div className="space-y-2">
                            <div className="flex flex-wrap gap-1">
                                {(
                                    [
                                        { valor: "todas", rotulo: "Todas" },
                                        { valor: "obrigatoria", rotulo: `Obrigatórias (${vinculo === "mestrado" ? "Mestrado" : "Doutorado"})` },
                                        { valor: "eletiva", rotulo: `Eletivas (${vinculo === "mestrado" ? "Mestrado" : "Doutorado"})` },
                                        { valor: "atividade", rotulo: "Atividades" },
                                    ] as const
                                ).map((f) => (
                                    <button
                                        key={f.valor}
                                        type="button"
                                        onClick={() => setFiltroNatureza(f.valor)}
                                        className={cx(
                                            "cursor-pointer rounded-full border px-2.5 py-0.5 text-xs font-medium transition",
                                            filtroNatureza === f.valor
                                                ? "border-destaque/35 bg-destaque-suave text-destaque"
                                                : "border-borda bg-surface text-suave hover:text-texto",
                                        )}
                                    >
                                        {f.rotulo}
                                    </button>
                                ))}
                            </div>

                            <select
                                aria-label="Adicionar disciplina ao PDF"
                                className={cx(classeInput, "cursor-pointer appearance-auto")}
                                value=""
                                disabled={disciplinas.length >= MAX_DISCIPLINAS || opcoesDisponiveis.length === 0}
                                onChange={(e) => selecionarDisciplinaAutomaticamente(e.target.value)}
                            >
                                <option value="">
                                    {disciplinas.length >= MAX_DISCIPLINAS
                                        ? "Limite de 7 disciplinas atingido"
                                        : "Selecione uma disciplina para adicionar automaticamente…"}
                                </option>
                                {opcoesDisponiveis.map((d) => (
                                    <option key={d.codigo} value={d.codigo}>
                                        {d.nome} · Sala {d.sala} ({d.turno} · {d.docente})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {disciplinas.length > 0 && (
                        <div className="mt-3 space-y-2">
                            {disciplinas.map((d) => (
                                <div
                                    key={d.codigo}
                                    className="rounded-xl border border-borda bg-surface-2/60 px-3 py-2.5 text-sm"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                            <div className="font-semibold leading-snug text-texto">
                                                {d.nome}
                                            </div>
                                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-suave">
                                                <span className="font-mono font-semibold">{d.codigo}</span>
                                                <span>·</span>
                                                <span>Sala {d.sala}</span>
                                                <span>·</span>
                                                <span>{d.turno} ({d.horario})</span>
                                                <span>·</span>
                                                <span>Prof. {d.docente}</span>
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => alternarAproveitamento(d.codigo, !d.aproveitamento)}
                                                className={cx(
                                                    "cursor-pointer rounded-lg px-2 py-0.5 text-xs font-semibold transition",
                                                    d.aproveitamento
                                                        ? "bg-destaque-suave text-destaque"
                                                        : "bg-surface text-suave ring-1 ring-borda hover:text-texto",
                                                )}
                                            >
                                                Aproveit.: {d.aproveitamento ? "Sim" : "Não"}
                                            </button>
                                            <button
                                                type="button"
                                                aria-label={`Remover ${d.codigo}`}
                                                onClick={() => removerDisciplina(d.codigo)}
                                                className="cursor-pointer rounded-lg px-1.5 py-0.5 text-xs text-perigo hover:bg-perigo-suave"
                                            >
                                                Remover
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </Campo>
            </div>
        </Dialogo>
    )
}
