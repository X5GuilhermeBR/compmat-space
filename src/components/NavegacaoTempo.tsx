import { AnimatePresence, motion } from "framer-motion";
import { SEMESTRE } from "../config/app";
import { dentroDoSemestre, feriadoEm, proximoDiaLetivo } from "../domain/calendario";
import { diaSemana, formatarMes, inicioDaSemana, paraUTC, somarDias } from "../domain/datas";
import { DIA_SEMANA_CURTO, TURNOS, TURNO_INFO, type DataISO, type Turno } from "../domain/tipos";
import { cx, IconeSeta, Segmentado } from "./ui";

const MESES = (() => {
  const lista: DataISO[] = [];
  for (let d = SEMESTRE.inicio.slice(0, 8) + "01"; d <= SEMESTRE.fim;) {
    lista.push(d);
    const dt = paraUTC(d);
    d = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
  }
  return lista;
})();

export function NavegacaoTempo({
  data,
  turno,
  hoje,
  aoMudarData,
  aoMudarTurno,
}: {
  data: DataISO;
  turno: Turno;
  hoje: DataISO;
  aoMudarData: (d: DataISO) => void;
  aoMudarTurno: (t: Turno) => void;
}) {
  const segunda = inicioDaSemana(data);
  const dias = [0, 1, 2, 3, 4].map((i) => somarDias(segunda, i));
  const semanaAnterior = somarDias(segunda, -7);
  const proximaSemana = somarDias(segunda, 7);
  const podeVoltar = somarDias(semanaAnterior, 4) >= SEMESTRE.inicio;
  const podeAvancar = proximaSemana <= SEMESTRE.fim;

  const irParaSemana = (inicio: DataISO) => {
    const destino = proximoDiaLetivo(SEMESTRE, inicio) ?? inicio;
    aoMudarData(destino);
  };

  const mesAtual = data.slice(0, 8) + "01";

  return (
    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1">
          <select
            aria-label="Mês"
            value={mesAtual}
            onChange={(e) =>
              irParaSemana(e.target.value < SEMESTRE.inicio ? SEMESTRE.inicio : e.target.value)
            }
            className="cursor-pointer appearance-none rounded-lg bg-transparent py-0.5 pl-1 pr-1 text-base font-semibold outline-none hover:bg-surface-2 sm:py-1 sm:text-[15px]"
          >
            {MESES.map((m) => (
              <option key={m} value={m}>
                {formatarMes(m)}
              </option>
            ))}
          </select>
          <svg
            viewBox="0 0 20 20"
            className="-ml-1 size-4 text-suave"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="flex items-center gap-1 sm:gap-1.5">
          <BotaoSeta
            direcao="esquerda"
            desabilitado={!podeVoltar}
            aoClicar={() =>
              irParaSemana(semanaAnterior < SEMESTRE.inicio ? SEMESTRE.inicio : semanaAnterior)
            }
          />
          <div className="grid flex-1 grid-cols-5 gap-1 sm:flex-none sm:gap-1.5">
            {dias.map((d) => {
              const feriado = feriadoEm(SEMESTRE, d);
              const fora = !dentroDoSemestre(SEMESTRE, d);
              const ativo = d === data;
              const ehHoje = d === hoje;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={fora}
                  onClick={() => aoMudarData(d)}
                  title={feriado ? `Feriado: ${feriado.descricao}` : undefined}
                  aria-pressed={ativo}
                  aria-label={`${DIA_SEMANA_CURTO[diaSemana(d)]} ${Number(d.slice(8))}${feriado ? `, feriado: ${feriado.descricao}` : ""}`}
                  className={cx(
                    "relative z-0 flex h-11 cursor-pointer flex-col items-center justify-center rounded-xl px-1 transition-colors sm:h-14 sm:w-14 sm:rounded-2xl disabled:cursor-not-allowed disabled:opacity-30",
                    ativo ? "text-white" : "text-texto hover:bg-surface-2",
                  )}
                >
                  {ativo && (
                    <motion.span
                      layoutId="dia-ativo"
                      className="absolute inset-0 -z-10 rounded-xl bg-destaque shadow-md sm:rounded-2xl"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    />
                  )}
                  <span
                    className={cx(
                      "text-[10px] font-medium uppercase tracking-wide sm:text-[11px]",
                      ativo ? "text-white/80" : "text-suave",
                    )}
                  >
                    {DIA_SEMANA_CURTO[diaSemana(d)]}
                  </span>
                  <span
                    className={cx(
                      "text-sm font-semibold leading-tight sm:text-base",
                      feriado && !ativo && "text-suave line-through decoration-1",
                    )}
                  >
                    {Number(d.slice(8))}
                  </span>
                  {ehHoje && (
                    <span
                      className={cx(
                        "absolute bottom-1 size-1 rounded-full sm:bottom-1.5",
                        ativo ? "bg-white" : "bg-destaque",
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <BotaoSeta
            direcao="direita"
            desabilitado={!podeAvancar}
            aoClicar={() => irParaSemana(proximaSemana)}
          />
        </div>
      </div>

      <Segmentado
        id="turno"
        className="w-full lg:w-[380px]"
        valor={turno}
        aoMudar={aoMudarTurno}
        opcoes={TURNOS.map((t) => ({
          valor: t,
          rotulo: TURNO_INFO[t].rotulo,
          detalhe: TURNO_INFO[t].horario,
        }))}
      />
    </div>
  );
}

function BotaoSeta({
  direcao,
  desabilitado,
  aoClicar,
}: {
  direcao: "esquerda" | "direita";
  desabilitado: boolean;
  aoClicar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      disabled={desabilitado}
      aria-label={direcao === "esquerda" ? "Semana anterior" : "Próxima semana"}
      className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-suave transition hover:bg-surface-2 hover:text-texto sm:size-9 disabled:cursor-not-allowed disabled:opacity-30"
    >
      <IconeSeta direcao={direcao} />
    </button>
  );
}

export function AvisoSituacao({ texto }: { texto: string | null }) {
  return (
    <AnimatePresence initial={false}>
      {texto && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden"
        >
          <div className="flex items-center gap-2 rounded-xl bg-destaque-suave px-3 py-2 text-xs text-texto sm:gap-2.5 sm:rounded-2xl sm:px-4 sm:py-2.5 sm:text-sm">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-destaque text-[11px] font-bold text-white">
              i
            </span>
            {texto}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
