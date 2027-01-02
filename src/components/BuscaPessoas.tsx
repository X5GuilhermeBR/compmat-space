import { AnimatePresence, motion } from "framer-motion";
import { useMemo } from "react";
import { SEMESTRE } from "../config/app";
import { formatarDataCurta } from "../domain/datas";
import { datasFuturas, descreverRegra, descreverTurnos, ocupacaoEm } from "../domain/reservas";
import {
  TURNOS,
  TURNO_INFO,
  type DataISO,
  type Nivel,
  type Reserva,
  type Turno,
  type Usuario,
} from "../domain/tipos";
import { Avatar, classeInput, cx, IconeBusca, IconeX } from "./ui";

interface ResultadoPessoa {
  chave: string;
  nome: string;
  foto?: string;
  nivel: Nivel;
  baia: number;
  turnos: Turno[];
  resumoRegra: string;
  turnoNoDia?: Turno;
}

export function BuscaPessoas({
  busca,
  aoMudarBusca,
  data,
  hoje,
  turnoSelecionado,
  diaLetivo,
  reservas,
  usuario,
  aoEscolher,
}: {
  busca: string;
  aoMudarBusca: (valor: string) => void;
  data: DataISO;
  hoje: DataISO;
  turnoSelecionado: Turno;
  diaLetivo: boolean;
  reservas: Reserva[];
  usuario: Usuario;
  aoEscolher: (nome: string, turno: Turno) => void;
}) {
  const resultados = useMemo((): ResultadoPessoa[] | null => {
    const termo = busca.trim().toLowerCase();
    if (termo.length < 2) return null;

    const porTurnoHoje = Object.fromEntries(
      TURNOS.map((t) => [
        t,
        diaLetivo ? ocupacaoEm(reservas, SEMESTRE, data, t) : new Map<number, Reserva>(),
      ]),
    ) as Record<Turno, Map<number, Reserva>>;

    const mapa = new Map<string, ResultadoPessoa>();
    for (const r of reservas) {
      if (!r.nomeDiscente.toLowerCase().includes(termo)) continue;
      if (
        datasFuturas(r, SEMESTRE, hoje).length === 0 &&
        !TURNOS.some((t) => porTurnoHoje[t].get(r.baia)?.id === r.id)
      ) {
        continue;
      }
      const chave = `${r.baia}:${r.emailDiscente ?? r.nomeDiscente.toLowerCase()}`;
      const turnoPresente =
        porTurnoHoje[turnoSelecionado].get(r.baia)?.nomeDiscente === r.nomeDiscente
          ? turnoSelecionado
          : TURNOS.find((t) => porTurnoHoje[t].get(r.baia)?.nomeDiscente === r.nomeDiscente);

      const existente = mapa.get(chave);
      if (existente) {
        const turnosUnidos = TURNOS.filter((t) => existente.turnos.includes(t) || r.turnos.includes(t));
        existente.turnos = turnosUnidos;
        if (!existente.turnoNoDia && turnoPresente) existente.turnoNoDia = turnoPresente;
      } else {
        mapa.set(chave, {
          chave,
          nome: r.nomeDiscente,
          foto: r.fotoDiscente,
          nivel: r.nivel,
          baia: r.baia,
          turnos: [...r.turnos],
          resumoRegra: descreverRegra(r.regra),
          turnoNoDia: turnoPresente,
        });
      }
    }
    return [...mapa.values()].sort((a, b) => a.baia - b.baia);
  }, [busca, reservas, data, hoje, diaLetivo, turnoSelecionado]);

  return (
    <section className="rounded-3xl border border-borda bg-surface p-4 shadow-cartao sm:p-5">
      <label htmlFor="busca" className="text-xs font-medium uppercase tracking-wide text-suave">
        Encontrar pessoa
      </label>
      <div className="relative mt-2">
        <IconeBusca className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-suave" />
        <input
          id="busca"
          className={cx(classeInput, "pl-10 pr-9")}
          placeholder="Nome do discente"
          value={busca}
          onChange={(e) => aoMudarBusca(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && busca) {
              e.stopPropagation();
              aoMudarBusca("");
            }
          }}
        />
        {busca && (
          <button
            type="button"
            aria-label="Limpar busca"
            onClick={() => aoMudarBusca("")}
            className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-suave hover:bg-surface-2"
          >
            <IconeX className="size-3.5" />
          </button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {resultados && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            {resultados.length === 0 ? (
              <p className="mt-2.5 text-xs text-suave">Ninguém com esse nome neste semestre.</p>
            ) : (
              <ul className="mt-2.5 space-y-1.5">
                {resultados.map((p) => {
                  const turnoAlvo =
                    p.turnoNoDia ??
                    (p.turnos.includes(turnoSelecionado)
                      ? turnoSelecionado
                      : (p.turnos[0] ?? turnoSelecionado));
                  const noTurnoAtual = p.turnoNoDia === turnoSelecionado;
                  return (
                    <li key={p.chave}>
                      <button
                        type="button"
                        onClick={() => aoEscolher(p.nome, turnoAlvo)}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-destaque/25 bg-destaque-suave/40 px-2.5 py-2 text-left transition hover:bg-destaque-suave"
                      >
                        <Avatar nome={p.nome} foto={p.foto} cor={p.nivel} tamanho="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold">{p.nome}</div>
                          <div className="truncate text-[11px] text-suave">
                            {descreverTurnos(p.turnos)} · {p.resumoRegra}
                          </div>
                          {!noTurnoAtual && (
                            <div className="text-[11px] font-medium text-destaque">
                              {p.turnoNoDia
                                ? `Neste dia vem à ${TURNO_INFO[p.turnoNoDia].rotulo.toLowerCase()} (toque para ver)`
                                : "Sem reserva neste dia"}
                            </div>
                          )}
                        </div>
                        <span className="shrink-0 rounded-lg bg-surface px-2 py-1 text-xs font-semibold tabular-nums text-destaque ring-1 ring-destaque/20">
                          Mesa {p.baia}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <QuemEstaAqui
        data={data}
        hoje={hoje}
        turnoSelecionado={turnoSelecionado}
        diaLetivo={diaLetivo}
        reservas={reservas}
        usuario={usuario}
        aoEscolher={aoEscolher}
      />
    </section>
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
        pessoas: diaLetivo
          ? [...ocupacaoEm(reservas, SEMESTRE, data, turno).values()].sort((a, b) => a.baia - b.baia)
          : [],
      })),
    [reservas, data, diaLetivo],
  );
  const total = new Set(grupos.flatMap((g) => g.pessoas.map((r) => r.emailDiscente ?? r.nomeDiscente)))
    .size;
  const titulo = data === hoje ? "Quem está aqui hoje" : `Quem vem em ${formatarDataCurta(data)}`;

  return (
    <div className="mt-4 border-t border-borda pt-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-suave">{titulo}</span>
        {total > 0 && (
          <span className="text-xs tabular-nums text-suave">
            {total} {total === 1 ? "pessoa" : "pessoas"}
          </span>
        )}
      </div>
      {total === 0 ? (
        <p className="mt-2 text-sm text-suave">
          {diaLetivo ? "Ninguém reservou neste dia." : "Sem expediente neste dia."}
        </p>
      ) : (
        <div className="mt-2 max-h-80 space-y-3 overflow-y-auto pr-1 lg:max-h-[31rem]">
          {grupos
            .filter((g) => g.pessoas.length)
            .map((g) => (
              <div key={g.turno}>
                <div
                  className={cx(
                    "mb-1 text-[11px] font-medium",
                    g.turno === turnoSelecionado ? "text-destaque" : "text-suave",
                  )}
                >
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
                          {r.emailDiscente === usuario.email && (
                            <span className="ml-1.5 text-xs text-destaque">(você)</span>
                          )}
                        </span>
                        <span className="shrink-0 rounded-md bg-surface-2 px-1.5 py-0.5 text-xs tabular-nums text-suave">
                          Mesa {r.baia}
                        </span>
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
