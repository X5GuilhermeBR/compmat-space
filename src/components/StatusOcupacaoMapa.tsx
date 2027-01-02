import { motion } from "framer-motion";
import { PLANTA, TOTAL_BAIAS } from "../config/planta";
import { CURVA_SUAVE } from "../lib/animacao";
import { cx } from "./ui";

export function StatusOcupacaoMapa({
  ocupadas,
  livres,
  qtdMestrado,
  qtdDoutorado,
  semExpediente,
  carregando,
}: {
  ocupadas: number;
  livres: number;
  qtdMestrado: number;
  qtdDoutorado: number;
  semExpediente?: string;
  carregando: boolean;
}) {
  if (carregando) {
    return (
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-borda px-1 pb-3">
        <div className="h-6 w-48 animate-pulse rounded-full bg-surface-2" />
        <div className="h-2 w-24 animate-pulse rounded-full bg-surface-2" />
      </div>
    );
  }

  const percentual = Math.round((ocupadas / TOTAL_BAIAS) * 100);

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
          <div
            className="h-1.5 w-16 overflow-hidden rounded-full bg-livre-suave sm:h-2 sm:w-32"
            aria-hidden
          >
            <motion.div
              className="h-full rounded-full bg-ocupado-borda"
              initial={false}
              animate={{ width: `${(ocupadas / TOTAL_BAIAS) * 100}%` }}
              transition={{ duration: 0.35, ease: CURVA_SUAVE }}
            />
          </div>
          <span className="font-semibold tabular-nums text-suave">{percentual}%</span>
        </div>
      )}
    </div>
  );
}

export function ItemLegendaCompacta({ cor, texto }: { cor: string; texto: string }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <span className={cx("h-3.5 w-5 rounded-md", cor)} />
      <span>{texto}</span>
    </li>
  );
}

export function EsqueletoCarrossel() {
  return (
    <div className="grid grid-cols-2 gap-2.5 pt-11">
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className="h-28 animate-pulse rounded-2xl bg-surface-2"
          style={{ animationDelay: `${i * 80}ms` }}
        />
      ))}
    </div>
  );
}

export function EsqueletoPlanta() {
  return (
    <div className="relative w-full" style={{ aspectRatio: `${PLANTA.largura} / ${PLANTA.altura}` }}>
      {Array.from({ length: 21 }, (_, i) => (
        <div
          key={i}
          className="absolute animate-pulse rounded-xl bg-surface-2"
          style={{
            left: `${12 + (i % 5) * 16}%`,
            top: `${8 + Math.floor(i / 5) * 18}%`,
            width: "13%",
            height: "10%",
            animationDelay: `${i * 60}ms`,
          }}
        />
      ))}
    </div>
  );
}
