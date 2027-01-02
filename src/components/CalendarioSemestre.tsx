import { motion } from "framer-motion";
import { useState } from "react";
import { SEMESTRE } from "../config/app";
import { ehDiaLetivo, feriadoEm } from "../domain/calendario";
import { diaSemana, formatarMes, formatarMesCurto, intervaloDeDatas, paraUTC } from "../domain/datas";
import type { DataISO } from "../domain/tipos";
import { cx, IconeSeta } from "./ui";

export type EstadoDia = "marcado" | "ocupado" | "selecionado" | "disponivel" | "inativo";

function mesesDoSemestre(inicio: DataISO, fim: DataISO) {
  const meses = new Map<string, DataISO[]>();
  for (const d of intervaloDeDatas(inicio, fim)) {
    const dia = diaSemana(d);
    if (dia === 0 || dia === 6) continue;
    const chave = d.slice(0, 7);
    meses.set(chave, [...(meses.get(chave) ?? []), d]);
  }
  return [...meses.entries()];
}

const ESTILO: Record<EstadoDia, string> = {
  marcado: "bg-destaque text-white",
  ocupado: "bg-perigo-suave text-perigo line-through decoration-1",
  selecionado: "bg-perigo text-white",
  disponivel: "bg-surface-2 text-texto hover:bg-destaque-suave hover:text-destaque",
  inativo: "text-suave/40",
};

const DIAS_UTEIS = ["Seg", "Ter", "Qua", "Qui", "Sex"];

/**
 * Os meses do semestre em colunas de segunda a sexta. Serve para escolher datas avulsas,
 * mostrar a prévia da reserva e escolher dias a cancelar. Com `umMesPorVez`, mostra um mês
 * por vez com setas de navegação (ideal para painéis estreitos).
 */
export function CalendarioSemestre({
  estado,
  aoClicar,
  inicio = SEMESTRE.inicio,
  fim = SEMESTRE.fim,
  umMesPorVez = false,
  mesInicial,
}: {
  estado: (data: DataISO) => EstadoDia;
  aoClicar?: (data: DataISO) => void;
  inicio?: DataISO;
  fim?: DataISO;
  umMesPorVez?: boolean;
  /** Chave "AAAA-MM" exibida inicialmente quando `umMesPorVez` está ativo. */
  mesInicial?: string;
}) {
  const meses = mesesDoSemestre(inicio.slice(0, 8) + "01", fim);
  const [indice, setIndice] = useState(() => {
    if (!mesInicial) return 0;
    const i = meses.findIndex(([chave]) => chave === mesInicial.slice(0, 7));
    return i >= 0 ? i : 0;
  });

  if (umMesPorVez && meses.length > 0) {
    const indiceSeguro = Math.min(Math.max(indice, 0), meses.length - 1);
    const [chave, dias] = meses[indiceSeguro];
    const deslocamento = diaSemana(dias[0]) - 1;
    const podeVoltar = indiceSeguro > 0;
    const podeAvancar = indiceSeguro < meses.length - 1;

    return (
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Mês anterior"
            disabled={!podeVoltar}
            onClick={() => setIndice((i) => Math.max(0, i - 1))}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-xl border border-borda bg-surface text-texto transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <IconeSeta direcao="esquerda" className="size-4" />
          </button>
          <span className="truncate text-sm font-semibold capitalize text-texto">
            {formatarMes(`${chave}-01`)}
          </span>
          <button
            type="button"
            aria-label="Próximo mês"
            disabled={!podeAvancar}
            onClick={() => setIndice((i) => Math.min(meses.length - 1, i + 1))}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-xl border border-borda bg-surface text-texto transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <IconeSeta direcao="direita" className="size-4" />
          </button>
        </div>

        <div className="mb-1.5 grid grid-cols-5 gap-1.5 text-center text-[10px] font-semibold uppercase tracking-wide text-suave">
          {DIAS_UTEIS.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {Array.from({ length: deslocamento }, (_, i) => (
            <span key={`v${i}`} />
          ))}
          {dias.map((d) => {
            const e = ehDiaLetivo(SEMESTRE, d) ? estado(d) : "inativo";
            const clicavel = !!aoClicar && e !== "inativo" && e !== "ocupado";
            const feriado = feriadoEm(SEMESTRE, d);
            return (
              <motion.button
                key={d}
                type="button"
                layout
                disabled={!clicavel}
                onClick={() => aoClicar?.(d)}
                title={feriado?.descricao}
                aria-pressed={e === "marcado" || e === "selecionado"}
                aria-label={`${paraUTC(d).getUTCDate()}/${d.slice(5, 7)}`}
                className={cx(
                  "grid aspect-square w-full place-items-center rounded-lg text-xs font-medium tabular-nums transition-colors",
                  ESTILO[e],
                  clicavel ? "cursor-pointer" : "cursor-default",
                )}
              >
                {paraUTC(d).getUTCDate()}
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cx(
        "grid gap-x-5 gap-y-4 sm:grid-cols-3",
        aoClicar ? "grid-cols-1 min-[400px]:grid-cols-2" : "grid-cols-2",
      )}
    >
      {meses.map(([chave, dias]) => {
        const deslocamento = diaSemana(dias[0]) - 1;
        return (
          <div key={chave}>
            <div className="mb-1.5 text-xs font-semibold capitalize text-suave">
              {formatarMesCurto(`${chave}-01`)}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {Array.from({ length: deslocamento }, (_, i) => (
                <span key={`v${i}`} />
              ))}
              {dias.map((d) => {
                const e = ehDiaLetivo(SEMESTRE, d) ? estado(d) : "inativo";
                const clicavel = !!aoClicar && e !== "inativo" && e !== "ocupado";
                const feriado = feriadoEm(SEMESTRE, d);
                return (
                  <motion.button
                    key={d}
                    type="button"
                    layout
                    disabled={!clicavel}
                    onClick={() => aoClicar?.(d)}
                    title={feriado?.descricao}
                    aria-pressed={e === "marcado" || e === "selecionado"}
                    aria-label={`${paraUTC(d).getUTCDate()}/${d.slice(5, 7)}`}
                    className={cx(
                      "grid aspect-square place-items-center rounded-md text-[11px] font-medium tabular-nums transition-colors",
                      aoClicar && "min-h-8 sm:min-h-7",
                      ESTILO[e],
                      clicavel ? "cursor-pointer" : "cursor-default",
                    )}
                  >
                    {paraUTC(d).getUTCDate()}
                  </motion.button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
