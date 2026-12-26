import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { NOME_SALA, SEMESTRE } from "../config/app";
import { NUMEROS_BAIAS, PLANTA, TOTAL_BAIAS } from "../config/planta";
import { mockRepositorio, modoDemonstracao } from "../data";
import { ehDiaLetivo, feriadoEm, type Momento } from "../domain/calendario";
import { diaSemana, formatarData, formatarDataCurta, formatarDataExtenso } from "../domain/datas";
import { baiaDoDiscente, datasFuturas, descreverRegra, descreverTurnos, ocupacaoEm } from "../domain/reservas";
import { TURNOS, TURNO_INFO, type DataISO, type Reserva, type Turno, type Usuario } from "../domain/tipos";
import { MinhasReservas } from "../components/MinhasReservas";
import { ModalReserva, type InicioReserva } from "../components/ModalReserva";
import { AvisoSituacao, NavegacaoTempo } from "../components/NavegacaoTempo";
import { PainelBaia } from "../components/PainelBaia";
import { Planta, type EstadoBaia } from "../components/Planta";
import { Avatar, Botao, classeInput, cx, Dialogo, IconeBusca, IconeMais, IconeX, Logo, Spinner, useTelaEstreita } from "../components/ui";
import { CarrosselBaias } from "../components/CarrosselBaias";
import { GerenciarUsuarios } from "../components/GerenciarUsuarios";
import { GerenciarMural, MuralAvisos } from "../components/MuralAvisos";
import { PainelSala } from "../components/PainelSala";
import { Documentos } from "./Documentos";
import { CHAVES, useAgora, useAvisos, useEstoque, useOcupacao, useSair, useTodosUsuarios } from "../lib/consultas";
import { relogioSimulado } from "../lib/relogio";

type Secao = "mapa" | "anexos";

interface Selecao {
  data: DataISO;
  turno: Turno;
}

function lerUrl(): Selecao | null {
  const p = new URLSearchParams(window.location.search);
  const data = p.get("data");
  const turno = p.get("turno") as Turno | null;
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data) || data < SEMESTRE.inicio || data > SEMESTRE.fim) return null;
  return { data, turno: turno && TURNOS.includes(turno) ? turno : "manha" };
}

function lerSecaoUrl(): { secao: Secao; docId: string | null } {
  const p = new URLSearchParams(window.location.search);
  const secao: Secao = p.get("secao") === "anexos" ? "anexos" : "mapa";
  return { secao, docId: secao === "anexos" ? p.get("doc") : null };
}

function escreverUrl(selecao: Selecao | null, secao: Secao, docId: string | null) {
  const p = new URLSearchParams(window.location.search);
  if (selecao) {
    p.set("data", selecao.data);
    p.set("turno", selecao.turno);
  } else {
    p.delete("data");
    p.delete("turno");
  }
  if (secao === "anexos") {
    p.set("secao", "anexos");
    if (docId) p.set("doc", docId);
    else p.delete("doc");
  } else {
    p.delete("secao");
    p.delete("doc");
  }
  const qs = p.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
}

function textoSituacao(m: Momento): string | null {
  const alvo = `${formatarDataExtenso(m.data)}, ${TURNO_INFO[m.turno].rotulo.toLowerCase()}`;
  switch (m.situacao) {
    case "agora":
      return null;
    case "fora-horario":
      return `Fora do horário de uso (22h às 8h). Mostrando o próximo turno: ${alvo}.`;
    case "sem-expediente":
      return `Hoje não tem expediente. Mostrando o próximo dia letivo: ${alvo}.`;
    case "antes-semestre":
      return `O semestre ${SEMESTRE.rotulo} começa em ${formatarData(SEMESTRE.inicio)}. Mostrando o primeiro dia.`;
    case "apos-semestre":
      return `O semestre ${SEMESTRE.rotulo} terminou em ${formatarData(SEMESTRE.fim)}. Mostrando o último dia letivo.`;
  }
}

export function Mapa({ usuario }: { usuario: Usuario }) {
  const momento = useAgora();
  const ocupacao = useOcupacao();
  const reservas = useMemo(() => ocupacao.data ?? [], [ocupacao.data]);

  const [selecao, setSelecao] = useState<Selecao | null>(lerUrl);
  const [secaoInicial] = useState(lerSecaoUrl);
  const [secao, setSecao] = useState<Secao>(secaoInicial.secao);
  const [docId, setDocId] = useState<string | null>(secaoInicial.docId);
  const atual: Selecao = selecao ?? { data: momento.data, turno: momento.turno };
  const seguindoAgora = selecao === null;

  const [busca, setBusca] = useState("");
  const [baiaAberta, setBaiaAberta] = useState<number | null>(null);
  const [reservando, setReservando] = useState<InicioReserva | null>(null);
  const [minhasAbertas, setMinhasAbertas] = useState(false);
  const [plantaAberta, setPlantaAberta] = useState(false);
  const [usuariosAbertos, setUsuariosAbertos] = useState(false);
  const [muralAberto, setMuralAberto] = useState(false);
  const avisos = useAvisos();
  const estoque = useEstoque();
  const telaEstreita = useTelaEstreita();

  useEffect(() => escreverUrl(selecao, secao, docId), [selecao, secao, docId]);

  const hoje = momento.hoje;
  const minhaBaia = baiaDoDiscente(reservas, usuario.email, SEMESTRE, hoje);
  const diaLetivo = ehDiaLetivo(SEMESTRE, atual.data);
  const feriado = feriadoEm(SEMESTRE, atual.data);
  const semExpediente = diaLetivo ? undefined : feriado ? `Feriado: ${feriado.descricao}` : [0, 6].includes(diaSemana(atual.data)) ? "Fim de semana" : "Fora do semestre";

  const baiasBuscadas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (termo.length < 2) return null;
    return new Set(reservas.filter((r) => r.nomeDiscente.toLowerCase().includes(termo)).map((r) => r.baia));
  }, [busca, reservas]);

  const estados = useMemo(() => {
    const porTurno = Object.fromEntries(TURNOS.map((t) => [t, ocupacaoEm(reservas, SEMESTRE, atual.data, t)])) as Record<Turno, Map<number, Reserva>>;
    const mapa = new Map<number, EstadoBaia>();
    for (const n of NUMEROS_BAIAS) {
      mapa.set(n, {
        ocupante: diaLetivo ? porTurno[atual.turno].get(n) : undefined,
        turnosDoDia: Object.fromEntries(TURNOS.map((t) => [t, diaLetivo && porTurno[t].has(n)])) as Record<Turno, boolean>,
        minha: minhaBaia === n,
        destacada: !!baiasBuscadas?.has(n),
        esmaecida: !!baiasBuscadas && !baiasBuscadas.has(n),
      });
    }
    return mapa;
  }, [reservas, atual.data, atual.turno, diaLetivo, minhaBaia, baiasBuscadas]);

  const ocupadas = [...estados.values()].filter((e) => e.ocupante).length;
  const minhaReserva = reservas.find((r) => r.emailDiscente === usuario.email && r.baia === minhaBaia && datasFuturas(r, SEMESTRE, hoje).length);

  const planta = (
    <Planta
      estados={estados}
      turno={atual.turno}
      semExpediente={semExpediente}
      chaveAnimacao={`${atual.data}-${atual.turno}`}
      aoEscolher={(baia) => {
        setPlantaAberta(false);
        setBaiaAberta(baia);
      }}
    />
  );

  const abrirReserva = (inicio: InicioReserva = {}) => {
    setBaiaAberta(null);
    setMinhasAbertas(false);
    setReservando({ data: atual.data, ...inicio });
  };

  return (
    <div className={cx("min-h-dvh", secao === "mapa" ? "pb-16" : "pb-4")}>
      <Cabecalho
        usuario={usuario}
        aoInicio={() => setSecao("mapa")}
        aoReservar={() => abrirReserva({ turno: atual.turno })}
        aoMinhas={() => setMinhasAbertas(true)}
        aoDocumentos={() => setSecao("anexos")}
        aoUsuarios={() => setUsuariosAbertos(true)}
        aoMural={() => setMuralAberto(true)}
      />

      {secao === "anexos" ? (
        <Documentos
          usuario={usuario}
          documentoInicialId={docId}
          aoSelecionarDocumento={setDocId}
          aoVoltar={() => setSecao("mapa")}
        />
      ) : (
      <main className="mx-auto max-w-7xl space-y-4 px-4 pt-4 sm:px-6">
        <MuralAvisos usuario={usuario} aoGerenciar={() => setMuralAberto(true)} />

        <section className="rounded-3xl border border-borda bg-surface p-4 shadow-cartao sm:p-5">
          <NavegacaoTempo
            data={atual.data}
            turno={atual.turno}
            hoje={hoje}
            aoMudarData={(data) => setSelecao({ data, turno: atual.turno })}
            aoMudarTurno={(turno) => setSelecao({ data: atual.data, turno })}
          />
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.h1
                key={`${atual.data}-${atual.turno}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="text-lg font-semibold tracking-tight first-letter:uppercase"
              >
                {formatarDataExtenso(atual.data)} · {TURNO_INFO[atual.turno].rotulo}
              </motion.h1>
            </AnimatePresence>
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

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="relative overflow-hidden rounded-3xl border border-borda bg-surface p-3 shadow-cartao sm:p-5">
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
                <div className="min-w-[560px]">{planta}</div>
              </div>
            )}
            <div className="mt-2 flex items-center justify-end gap-3 px-1 text-xs text-suave">
              {telaEstreita && (
                <button
                  type="button"
                  onClick={() => setPlantaAberta(true)}
                  className="mr-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-borda px-2.5 py-1 font-medium text-texto transition hover:bg-surface-2"
                >
                  <IconePlanta className="size-3.5" />
                  Ver planta da sala
                </button>
              )}
              {ocupacao.dataUpdatedAt > 0 && (
                <span className={cx(telaEstreita && "hidden min-[400px]:inline")}>
                  {`Atualizado às ${new Date(ocupacao.dataUpdatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  ocupacao.refetch();
                  avisos.refetch();
                  estoque.refetch();
                }}
                disabled={ocupacao.isFetching}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-borda px-2.5 py-1 font-medium text-texto transition hover:bg-surface-2 disabled:cursor-default disabled:opacity-60"
              >
                {ocupacao.isFetching ? <Spinner className="size-3" /> : <IconeAtualizar className="size-3.5" />}
                {ocupacao.isFetching ? "Atualizando…" : "Atualizar"}
              </button>
            </div>
          </section>

          <aside className="space-y-4">
            {minhaReserva ? (
              <motion.section layout className="rounded-3xl border border-destaque/30 bg-destaque-suave/50 p-5">
                <div className="text-xs font-medium uppercase tracking-wide text-destaque">Sua mesa</div>
                <div className="mt-1 flex items-center gap-3">
                  <span className="text-4xl font-semibold tracking-tight">{minhaReserva.baia}</span>
                  <div className="min-w-0 text-sm">
                    <div className="font-medium">{descreverTurnos(minhaReserva.turnos)}</div>
                    <div className="truncate text-xs text-suave">{descreverRegra(minhaReserva.regra)}</div>
                  </div>
                </div>
                <Botao tamanho="sm" className="mt-4 w-full" onClick={() => setMinhasAbertas(true)}>
                  Ver minhas reservas
                </Botao>
              </motion.section>
            ) : (
              <section className="rounded-3xl border border-dashed border-borda-forte p-5 text-center">
                <p className="text-sm font-medium">Você ainda não tem mesa</p>
                <p className="mt-1 text-xs text-suave">Toque numa mesa livre ou use o botão abaixo.</p>
                <Botao variante="primario" tamanho="sm" className="mt-3" onClick={() => abrirReserva({ turno: atual.turno })}>
                  <IconeMais className="size-3.5" />
                  Reservar mesa
                </Botao>
              </section>
            )}
            <PainelSala
              usuario={usuario}
              ocupacao={
                <>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <motion.span key={ocupadas} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-4xl font-semibold tabular-nums tracking-tight">
                      {ocupadas}
                    </motion.span>
                    <span className="text-suave">de {TOTAL_BAIAS} mesas ocupadas</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
                    <motion.div className="h-full rounded-full bg-destaque" animate={{ width: `${(ocupadas / TOTAL_BAIAS) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
                  </div>
                  <ul className="mt-5 space-y-2 text-sm">
                    <ItemLegenda cor="border border-borda-forte bg-surface" texto="Livre" />
                    <ItemLegenda cor="border-2 border-mestrado bg-mestrado-suave" texto="Mestrado" />
                    <ItemLegenda cor="border-2 border-doutorado bg-doutorado-suave" texto="Doutorado" />
                    <ItemLegenda cor="border-2 border-dashed border-destaque" texto="Sua mesa" />
                  </ul>
                  <p className="mt-4 flex items-center gap-2 text-xs text-suave">
                    <span className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <span key={i} className="size-1.5 rounded-full bg-suave" />
                      ))}
                    </span>
                    Pontos na mesa: manhã, tarde e noite do dia
                  </p>
                </>
              }
            />

            <section className="rounded-3xl border border-borda bg-surface p-5 shadow-cartao">
              <label htmlFor="busca" className="text-xs font-medium uppercase tracking-wide text-suave">
                Encontrar pessoa
              </label>
              <div className="relative mt-2">
                <IconeBusca className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-suave" />
                <input id="busca" className={cx(classeInput, "pl-10 pr-9")} placeholder="Nome do discente" value={busca} onChange={(e) => setBusca(e.target.value)} />
                {busca && (
                  <button type="button" aria-label="Limpar busca" onClick={() => setBusca("")} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-suave hover:bg-surface-2">
                    <IconeX className="size-3.5" />
                  </button>
                )}
              </div>
              <AnimatePresence>
                {baiasBuscadas && (
                  <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-2 text-xs text-suave">
                    {baiasBuscadas.size === 0 ? "Ninguém com esse nome neste semestre." : `Mesa ${[...baiasBuscadas].sort((a, b) => a - b).join(", ")}`}
                  </motion.p>
                )}
              </AnimatePresence>

              <QuemEstaAqui
                data={atual.data}
                hoje={hoje}
                turnoSelecionado={atual.turno}
                diaLetivo={diaLetivo}
                reservas={reservas}
                usuario={usuario}
                aoEscolher={(nome, turno) => {
                  setBusca(nome);
                  setSelecao({ data: atual.data, turno });
                  // no telefone as baias ficam acima da lista: sobe até o carrossel
                  if (telaEstreita) window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            </section>

          </aside>
        </div>
      </main>
      )}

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
          <p className="mb-3 text-xs text-suave">Arraste para o lado para ver a sala inteira. Toque numa mesa para ver os detalhes.</p>
          <div className="-mx-6 overflow-x-auto px-6 pb-2">
            <div className="w-[640px]">{planta}</div>
          </div>
        </Dialogo>
      )}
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
  );
}

/** Todos que têm reserva no dia selecionado, por turno. Tocar num nome destaca a baia na planta. */
function QuemEstaAqui({
  data,
  hoje,
  turnoSelecionado,
  diaLetivo,
  reservas,
  usuario,
  aoEscolher,
}: {
  data: DataISO;
  hoje: DataISO;
  turnoSelecionado: Turno;
  diaLetivo: boolean;
  reservas: Reserva[];
  usuario: Usuario;
  aoEscolher: (nome: string, turno: Turno) => void;
}) {
  const grupos = useMemo(
    () =>
      TURNOS.map((turno) => ({
        turno,
        pessoas: diaLetivo ? [...ocupacaoEm(reservas, SEMESTRE, data, turno).values()].sort((a, b) => a.baia - b.baia) : [],
      })),
    [reservas, data, diaLetivo],
  );
  const total = new Set(grupos.flatMap((g) => g.pessoas.map((r) => r.emailDiscente ?? r.nomeDiscente))).size;
  const titulo = data === hoje ? "Quem está aqui hoje" : `Quem vem em ${formatarDataCurta(data)}`;

  return (
    <div className="mt-5 border-t border-borda pt-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-suave">{titulo}</span>
        {total > 0 && (
          <span className="text-xs tabular-nums text-suave">
            {total} {total === 1 ? "pessoa" : "pessoas"}
          </span>
        )}
      </div>
      {total === 0 ? (
        <p className="mt-2 text-sm text-suave">{diaLetivo ? "Ninguém reservou neste dia." : "Sem expediente neste dia."}</p>
      ) : (
        <div className="mt-2 max-h-80 space-y-3 overflow-y-auto pr-1">
          {grupos
            .filter((g) => g.pessoas.length)
            .map((g) => (
              <div key={g.turno}>
                <div className={cx("mb-1 text-[11px] font-medium", g.turno === turnoSelecionado ? "text-destaque" : "text-suave")}>
                  {TURNO_INFO[g.turno].rotulo} · {TURNO_INFO[g.turno].horario}
                </div>
                <ul className="space-y-0.5">
                  {g.pessoas.map((r) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        onClick={() => aoEscolher(r.nomeDiscente, g.turno)}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition hover:bg-surface-2"
                      >
                        <Avatar nome={r.nomeDiscente} foto={r.fotoDiscente} cor={r.nivel} tamanho="sm" />
                        <span className="min-w-0 flex-1 truncate text-sm">
                          {r.nomeDiscente}
                          {r.emailDiscente === usuario.email && <span className="ml-1.5 text-xs text-destaque">(você)</span>}
                        </span>
                        <span className="shrink-0 rounded-md bg-surface-2 px-1.5 py-0.5 text-xs tabular-nums text-suave">Mesa {r.baia}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

function IconeAtualizar({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}

function IconePlanta({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h7v10M14 4v6h7" />
    </svg>
  );
}

function EsqueletoCarrossel() {
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-11">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-2xl bg-surface-2" style={{ animationDelay: `${i * 80}ms` }} />
      ))}
    </div>
  );
}

function ItemLegenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className={cx("h-4 w-6 rounded-md", cor)} />
      {texto}
    </li>
  );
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
  );
}

function Cabecalho({
  usuario,
  aoInicio,
  aoReservar,
  aoMinhas,
  aoDocumentos,
  aoUsuarios,
  aoMural,
}: {
  usuario: Usuario;
  aoInicio: () => void;
  aoReservar: () => void;
  aoMinhas: () => void;
  aoDocumentos: () => void;
  aoUsuarios: () => void;
  aoMural: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-borda bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={aoInicio}
          className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl text-left transition hover:opacity-85"
        >
          <Logo className="h-6" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[15px] font-semibold leading-tight tracking-tight">{NOME_SALA}</span>
              <span
                title="Versão de testes: ainda não é a versão oficial"
                className="shrink-0 rounded-md border border-[#F7A21B]/40 bg-[#F7A21B]/15 px-1.5 py-px text-[10px] font-bold leading-4 tracking-wider text-[#B86E00] dark:text-[#F7A21B]"
              >
                BETA
              </span>
            </div>
            <div className="mt-1 text-xs text-suave">Semestre {SEMESTRE.rotulo}</div>
          </div>
        </button>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden sm:block">
            <Botao variante="fantasma" onClick={aoMinhas}>
              Minhas reservas
            </Botao>
          </div>
          <Botao variante="primario" onClick={aoReservar} aria-label="Reservar mesa">
            <IconeMais />
            <span className="hidden sm:inline">Reservar mesa</span>
          </Botao>
          <MenuUsuario usuario={usuario} aoMinhas={aoMinhas} aoDocumentos={aoDocumentos} aoUsuarios={aoUsuarios} aoMural={aoMural} />
        </div>
      </div>
    </header>
  );
}

function MenuUsuario({
  usuario,
  aoMinhas,
  aoDocumentos,
  aoUsuarios,
  aoMural,
}: {
  usuario: Usuario;
  aoMinhas: () => void;
  aoDocumentos: () => void;
  aoUsuarios: () => void;
  aoMural: () => void;
}) {
  // admins veem quantas pessoas esperam liberação (bolinha na foto e no item do menu)
  const todos = useTodosUsuarios(usuario.admin);
  const pendentes = (todos.data ?? []).filter((u) => !u.habilitado).length;
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const sair = useSair();
  const cliente = useQueryClient();

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAberto(false);
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  const simular = (valor: string | null) => {
    const p = new URLSearchParams(window.location.search);
    p.delete("data");
    p.delete("turno");
    p.delete("secao");
    p.delete("doc");
    if (valor) p.set("agora", valor);
    else p.delete("agora");
    window.location.search = p.toString();
  };

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setAberto((a) => !a)} aria-label="Conta" aria-expanded={aberto} className="relative cursor-pointer rounded-full ring-offset-2 ring-offset-bg transition hover:ring-2 hover:ring-borda-forte">
        <Avatar nome={usuario.nome} foto={usuario.foto} />
        {pendentes > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-destaque text-[9px] font-bold text-white ring-2 ring-bg" aria-label={`${pendentes} pendentes`}>
            {pendentes}
          </span>
        )}
      </button>
      <AnimatePresence>
        {aberto && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 w-72 origin-top-right rounded-2xl border border-borda bg-surface p-2 shadow-cartao"
          >
            <div className="flex items-center gap-3 px-3 py-2.5">
              <Avatar nome={usuario.nome} foto={usuario.foto} />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{usuario.nome}</div>
                <div className="truncate text-xs text-suave">{usuario.email}</div>
              </div>
            </div>
            <div className="px-3 pb-2">
              <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-medium", usuario.admin ? "bg-doutorado-suave text-doutorado" : "bg-mestrado-suave text-mestrado")}>
                {usuario.admin ? "Administrador" : "Discente"}
              </span>
            </div>
            <div className="my-1 h-px bg-borda" />
            <ItemMenu
              onClick={() => {
                setAberto(false);
                aoMinhas();
              }}
            >
              Minhas reservas
            </ItemMenu>
            <ItemMenu
              onClick={() => {
                setAberto(false);
                aoDocumentos();
              }}
            >
              Anexos
            </ItemMenu>
            {usuario.admin && (
              <ItemMenu
                onClick={() => {
                  setAberto(false);
                  aoUsuarios();
                }}
              >
                <span className="flex items-center justify-between gap-2">
                  Gerenciar usuários
                  {pendentes > 0 && <span className="rounded-full bg-destaque px-1.5 py-px text-[11px] font-semibold text-white tabular-nums">{pendentes}</span>}
                </span>
              </ItemMenu>
            )}
            {usuario.admin && (
              <ItemMenu
                onClick={() => {
                  setAberto(false);
                  aoMural();
                }}
              >
                Mural de avisos
              </ItemMenu>
            )}
            {modoDemonstracao && (
              <>
                <div className="my-1 h-px bg-borda" />
                <div className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-suave">Demonstração</div>
                <ItemMenu onClick={() => simular("2027-03-16T14:32")}>Simular terça 16/03 às 14:32</ItemMenu>
                <ItemMenu onClick={() => simular("2027-03-16T23:10")}>Simular terça 16/03 às 23:10</ItemMenu>
                {relogioSimulado && <ItemMenu onClick={() => simular(null)}>Usar o horário real</ItemMenu>}
                <ItemMenu
                  onClick={() => {
                    mockRepositorio.restaurar();
                    cliente.invalidateQueries({ queryKey: CHAVES.ocupacao });
                    setAberto(false);
                  }}
                >
                  Restaurar dados fictícios
                </ItemMenu>
              </>
            )}
            <div className="my-1 h-px bg-borda" />
            <ItemMenu onClick={() => sair.mutate()}>Sair</ItemMenu>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ItemMenu({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="block w-full cursor-pointer rounded-xl px-3 py-2 text-left text-sm transition hover:bg-surface-2">
      {children}
    </button>
  );
}
