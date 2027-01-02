import { useEffect, useMemo, useState } from "react"
import { DISCIPLINAS_COMPMAT } from "../config/disciplinas"
import {
    MAX_DISCIPLINAS,
    calcularPeriodoAtual,
    formatarDataHoje,
    formatarTelefone,
    type BolsistaAgencia,
    type DisciplinaSelecionada,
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
}: {
    aberto: boolean
    aoFechar: () => void
    usuario: Usuario
}) {
    const toast = useToast()
    const orientadoresQuery = useOrientadores(aberto)
    const listaOrientadores = orientadoresQuery.data ?? []

    const [nomeCompleto, setNomeCompleto] = useState(usuario.nome)
    const [vinculo, setVinculo] = useState<VinculoTipo>("mestrado")
    const [matricula, setMatricula] = useState("")
    const [telefone, setTelefone] = useState("")
    const [bolsista, setBolsista] = useState(false)
    const [agencia, setAgencia] = useState<BolsistaAgencia | undefined>(undefined)
    const [modoEmail, setModoEmail] = useState<ModoEmail>("gmail")
    const [outroEmail, setOutroEmail] = useState("")
    const [orientadorSelecionado, setOrientadorSelecionado] = useState("")
    const [orientadores, setOrientadores] = useState<string[]>([])
    const [codigoSelecionado, setCodigoSelecionado] = useState("")
    const [disciplinas, setDisciplinas] = useState<DisciplinaSelecionada[]>([])
    const [gerando, setGerando] = useState(false)
    const [erro, setErro] = useState<string | null>(null)

    const dataDocumento = useMemo(() => formatarDataHoje(), [aberto])
    const periodo = useMemo(() => calcularPeriodoAtual(), [aberto])

    useEffect(() => {
        if (!aberto) return
        setNomeCompleto(usuario.nome)
        setVinculo("mestrado")
        setMatricula("")
        setTelefone("")
        setBolsista(false)
        setAgencia(undefined)
        setModoEmail("gmail")
        setOutroEmail("")
        setOrientadorSelecionado("")
        setOrientadores([])
        setCodigoSelecionado("")
        setDisciplinas([])
        setErro(null)
    }, [aberto, usuario.nome])

    const emailFinal = modoEmail === "gmail" ? usuario.email : outroEmail.trim()
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFinal)

    const orientadoresDisponiveis = useMemo(
        () => listaOrientadores.filter((o) => !orientadores.includes(o)),
        [listaOrientadores, orientadores],
    )

    const adicionarOrientador = () => {
        if (!orientadorSelecionado || orientadores.length >= 2) return
        setOrientadores((atual) => [...atual, orientadorSelecionado])
        setOrientadorSelecionado("")
    }

    const removerOrientador = (nome: string) => {
        setOrientadores((atual) => atual.filter((o) => o !== nome))
    }

    const opcoesDisponiveis = useMemo(
        () => DISCIPLINAS_COMPMAT.filter((d) => !disciplinas.some((sel) => sel.codigo === d.codigo)),
        [disciplinas],
    )

    const adicionarDisciplina = () => {
        if (!codigoSelecionado || disciplinas.length >= MAX_DISCIPLINAS) return
        const item = DISCIPLINAS_COMPMAT.find((d) => d.codigo === codigoSelecionado)
        if (!item) return
        setDisciplinas((atual) => [...atual, { ...item, aproveitamento: false }])
        setCodigoSelecionado("")
    }

    const removerDisciplina = (codigo: string) => {
        setDisciplinas((atual) => atual.filter((d) => d.codigo !== codigo))
    }

    const alternarAproveitamento = (codigo: string, valor: boolean) => {
        setDisciplinas((atual) =>
            atual.map((d) => (d.codigo === codigo ? { ...d, aproveitamento: valor } : d)),
        )
    }

    const formularioValido =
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
                periodo,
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
                    Período {periodo} · Emitido em {dataDocumento} (dados não são salvos no servidor)
                </span>
            }
            rodape={
                <div className="flex items-center justify-between gap-3">
                    <Botao variante="fantasma" onClick={aoFechar}>
                        Cancelar
                    </Botao>
                    <Botao variante="primario" disabled={!formularioValido} carregando={gerando} onClick={gerarDocumento}>
                        Gerar Documento
                    </Botao>
                </div>
            }
        >
            <div className="space-y-4 pt-2">
                {erro && <Alerta tipo="erro">{erro}</Alerta>}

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
                            aoMudar={setVinculo}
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
                    dica="Caso tenha dois orientadores, adicione ambos."
                >
                    {orientadoresQuery.isLoading ? (
                        <div className={cx(classeInput, "flex items-center text-suave")}>Carregando…</div>
                    ) : (
                        <div className="flex gap-2">
                            <select
                                className={cx(classeInput, "flex-1 cursor-pointer appearance-auto")}
                                value={orientadorSelecionado}
                                disabled={orientadores.length >= 2}
                                onChange={(e) => setOrientadorSelecionado(e.target.value)}
                            >
                                <option value="">Selecione um orientador...</option>
                                {orientadoresDisponiveis.map((o) => (
                                    <option key={o} value={o}>
                                        {o}
                                    </option>
                                ))}
                            </select>
                            <Botao
                                variante="secundario"
                                disabled={!orientadorSelecionado || orientadores.length >= 2}
                                onClick={adicionarOrientador}
                            >
                                Adicionar
                            </Botao>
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
                    rotulo={`Disciplinas (${disciplinas.length}/${MAX_DISCIPLINAS})`}
                    dica="Selecione uma disciplina e clique em Adicionar. Aproveitamento inicia como Não."
                >
                    <div className="flex gap-2">
                        <select
                            className={cx(classeInput, "flex-1 cursor-pointer appearance-auto")}
                            value={codigoSelecionado}
                            disabled={disciplinas.length >= MAX_DISCIPLINAS}
                            onChange={(e) => setCodigoSelecionado(e.target.value)}
                        >
                            <option value="">Selecione uma disciplina...</option>
                            {opcoesDisponiveis.map((d) => (
                                <option key={d.codigo} value={d.codigo}>
                                    {d.codigo} — {d.nome}
                                </option>
                            ))}
                        </select>
                        <Botao
                            variante="secundario"
                            disabled={!codigoSelecionado || disciplinas.length >= MAX_DISCIPLINAS}
                            onClick={adicionarDisciplina}
                        >
                            Adicionar
                        </Botao>
                    </div>

                    {disciplinas.length > 0 && (
                        <div className="mt-3 space-y-2">
                            {disciplinas.map((d) => (
                                <div
                                    key={d.codigo}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-borda bg-surface-2/60 px-3 py-2 text-sm"
                                >
                                    <div className="min-w-0 flex-1">
                                        <span className="font-semibold tabular-nums">{d.codigo}</span>
                                        <span className="mx-1.5 text-suave">·</span>
                                        <span className="truncate">{d.nome}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs text-suave">Aproveit.:</span>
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
                                            {d.aproveitamento ? "Sim" : "Não"}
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
                            ))}
                        </div>
                    )}
                </Campo>
            </div>
        </Dialogo>
    )
}   