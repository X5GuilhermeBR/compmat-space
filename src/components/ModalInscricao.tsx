import { useMemo, useState } from "react";
import { METADADOS_COMPETENCIAS } from "../config/disciplinas";
import {
  COMPETENCIA_PADRAO,
  MAX_DISCIPLINAS,
  formatarDataHoje,
  formatarTelefone,
  type BolsistaAgencia,
  type CompetenciaInscricao,
  type DisciplinaSelecionada,
  type VinculoTipo,
} from "../domain/inscricao";
import type { Usuario } from "../domain/tipos";
import { useOrientadores } from "../lib/consultas";
import { gerarPdfInscricao } from "../lib/inscricaoPdf";
import { agora } from "../lib/relogio";
import { Alerta, Botao, Campo, classeInput, cx, Dialogo, Segmentado, useToast } from "./ui";

type ModoEmail = "gmail" | "outro";

export function ModalInscricao({
  aberto,
  aoFechar,
  usuario,
  competencia = COMPETENCIA_PADRAO,
  vinculoInicial = "mestrado",
  aoMudarVinculo,
  disciplinasSelecionadas = [],
  aoMudarDisciplinas,
}: {
  aberto: boolean;
  aoFechar: () => void;
  usuario: Usuario;
  competencia?: CompetenciaInscricao;
  aoMudarCompetencia?: (nova: CompetenciaInscricao) => void;
  vinculoInicial?: VinculoTipo;
  aoMudarVinculo?: (novo: VinculoTipo) => void;
  disciplinasSelecionadas?: DisciplinaSelecionada[];
  aoMudarDisciplinas?: (lista: DisciplinaSelecionada[]) => void;
}) {
  const toast = useToast();
  const orientadoresQuery = useOrientadores(aberto);
  const listaOrientadores = useMemo(() => orientadoresQuery.data ?? [], [orientadoresQuery.data]);

  const [nomeEditado, setNomeEditado] = useState<{ email: string; valor: string } | null>(null);
  const [vinculoInterno, setVinculoInterno] = useState<VinculoTipo>(vinculoInicial);
  const [matricula, setMatricula] = useState("");
  const [telefone, setTelefone] = useState("");
  const [bolsista, setBolsista] = useState(false);
  const [agencia, setAgencia] = useState<BolsistaAgencia | undefined>(undefined);
  const [modoEmail, setModoEmail] = useState<ModoEmail>("gmail");
  const [outroEmail, setOutroEmail] = useState("");
  const [orientadores, setOrientadores] = useState<string[]>([]);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const nomeCompleto = nomeEditado?.email === usuario.email ? nomeEditado.valor : usuario.nome;
  const vinculo = aoMudarVinculo ? vinculoInicial : vinculoInterno;

  const disciplinas = useMemo(
    () => disciplinasSelecionadas.filter((d) => d.competencia === competencia),
    [disciplinasSelecionadas, competencia],
  );

  const dataDocumento = formatarDataHoje(agora());

  const mudarVinculo = (novo: VinculoTipo) => {
    if (aoMudarVinculo) aoMudarVinculo(novo);
    else setVinculoInterno(novo);
  };

  const fecharModal = () => {
    setErro(null);
    aoFechar();
  };

  const emailFinal = modoEmail === "gmail" ? usuario.email : outroEmail.trim();
  const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFinal);

  const orientadoresDisponiveis = useMemo(
    () => listaOrientadores.filter((o) => !orientadores.includes(o)),
    [listaOrientadores, orientadores],
  );

  const adicionarOrientador = (alvo: string) => {
    if (!alvo || orientadores.length >= 2 || orientadores.includes(alvo)) return;
    setOrientadores((atual) => [...atual, alvo]);
  };

  const removerOrientador = (nome: string) => {
    setOrientadores((atual) => atual.filter((o) => o !== nome));
  };

  const alternarAproveitamento = (codigo: string, valor: boolean) => {
    if (!aoMudarDisciplinas) return;
    aoMudarDisciplinas(
      disciplinasSelecionadas.map((d) =>
        d.competencia === competencia && d.codigo === codigo ? { ...d, aproveitamento: valor } : d,
      ),
    );
  };

  const metaComp = METADADOS_COMPETENCIAS[competencia];

  const formularioValido =
    metaComp.disponivel &&
    nomeCompleto.trim().length > 2 &&
    matricula.length === 7 &&
    telefone.replace(/\D/g, "").length >= 10 &&
    emailValido &&
    orientadores.length > 0 &&
    (!bolsista || !!agencia) &&
    disciplinas.length > 0;

  const gerarDocumento = async () => {
    if (!formularioValido) return;
    setErro(null);
    setGerando(true);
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
        periodo: competencia,
      });
      toast("Formulário de inscrição gerado com sucesso", "sucesso");
      fecharModal();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o PDF.");
    } finally {
      setGerando(false);
    }
  };

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={fecharModal}
      largura="max-w-xl"
      titulo="Inscrição em disciplinas"
      subtitulo={
        <span className="text-xs text-suave">
          Competência {competencia} · Emitido em {dataDocumento} (dados não são salvos no servidor)
        </span>
      }
      rodape={
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <Botao variante="fantasma" onClick={fecharModal}>
            Voltar às disciplinas
          </Botao>
          <Botao
            variante="primario"
            disabled={!formularioValido}
            carregando={gerando}
            onClick={gerarDocumento}
          >
            Finalizar Inscrição
          </Botao>
        </div>
      }
    >
      <div className="space-y-4 pt-2">
        {erro && <Alerta tipo="erro">{erro}</Alerta>}

        <Campo
          rotulo={`Disciplinas selecionadas (${disciplinas.length}/${MAX_DISCIPLINAS})`}
          dica="Para adicionar ou trocar matérias, volte à tela anterior (sua seleção atual será mantida)."
        >
          {disciplinas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-borda-forte bg-surface-2/40 p-4 text-center">
              <p className="text-xs font-medium text-texto">Nenhuma disciplina selecionada.</p>
              <Botao tamanho="sm" className="mt-2.5" onClick={fecharModal}>
                Voltar para escolher disciplinas
              </Botao>
            </div>
          ) : (
            <ul className="space-y-2">
              {disciplinas.map((d) => (
                <li
                  key={d.codigo}
                  className="rounded-xl border border-borda bg-surface-2/60 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-texto sm:text-sm">
                      {d.nome}
                    </span>
                    <span className="shrink-0 rounded-lg border border-borda bg-surface px-2 py-0.5 text-[11px] font-semibold text-texto">
                      Sala {d.sala}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-suave">
                    <span className="font-mono font-semibold">{d.codigo}</span>
                    <span>·</span>
                    <span>
                      {d.turno} ({d.horario})
                    </span>
                    <span>·</span>
                    <span>Prof. {d.docente}</span>
                  </div>
                  {aoMudarDisciplinas && (
                    <div className="mt-2 flex items-center justify-between border-t border-borda/70 pt-2">
                      <span className="text-[11px] text-suave">Aproveitamento de estudos</span>
                      <button
                        type="button"
                        onClick={() => alternarAproveitamento(d.codigo, !d.aproveitamento)}
                        className={cx(
                          "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition",
                          d.aproveitamento
                            ? "bg-destaque-suave text-destaque ring-1 ring-destaque/30"
                            : "bg-surface text-suave ring-1 ring-borda hover:text-texto",
                        )}
                      >
                        {d.aproveitamento ? "Sim" : "Não"}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Campo>

        <Campo rotulo="Nome completo" dica="Pré-preenchido com sua conta. Edite se precisar completar.">
          <input
            className={classeInput}
            value={nomeCompleto}
            onChange={(e) => setNomeEditado({ email: usuario.email, valor: e.target.value })}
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
                const ehBolsista = v === "sim";
                setBolsista(ehBolsista);
                if (!ehBolsista) setAgencia(undefined);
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
                onChange={(e) =>
                  setAgencia((e.target.value || undefined) as BolsistaAgencia | undefined)
                }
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
            <select
              aria-label="Selecionar orientador"
              className={cx(classeInput, "cursor-pointer appearance-auto")}
              value=""
              disabled={orientadores.length >= 2}
              onChange={(e) => {
                if (e.target.value) adicionarOrientador(e.target.value);
              }}
            >
              <option value="">Selecione um orientador...</option>
              {orientadoresDisponiveis.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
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
      </div>
    </Dialogo>
  );
}
