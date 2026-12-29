import { motion } from "framer-motion";
import { SEMESTRE } from "../config/app";
import { ehDiaLetivo, feriadoEm } from "../domain/calendario";
import { diaSemana, formatarMesCurto, intervaloDeDatas, paraUTC } from "../domain/datas";
import type { DataISO } from "../domain/tipos";
import { cx } from "./ui";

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

/**
 * Os meses do semestre em colunas de segunda a sexta. Serve para escolher datas avulsas,
 * mostrar a prévia da reserva e escolher dias a cancelar.
 */
export function CalendarioSemestre({
  estado,
  aoClicar,
  inicio = SEMESTRE.inicio,
  fim = SEMESTRE.fim,
}: {
  estado: (data: DataISO) => EstadoDia;
  aoClicar?: (data: DataISO) => void;
  inicio?: DataISO;
  fim?: DataISO;
}) {
  const meses = mesesDoSemestre(inicio.slice(0, 8) + "01", fim);
  return (
    <div className={cx("grid gap-x-5 gap-y-4 sm:grid-cols-3", aoClicar ? "grid-cols-1 min-[400px]:grid-cols-2" : "grid-cols-2")}>
      {meses.map(([chave, dias]) => {
        const deslocamento = diaSemana(dias[0]) - 1;
        return (
          <div key={chave}>
            <div className="mb-1.5 text-xs font-semibold capitalize text-suave">{formatarMesCurto(`${chave}-01`)}</div>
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
