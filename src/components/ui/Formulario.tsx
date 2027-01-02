import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { cx } from "./cx";

export function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  id: _id,
  className,
}: {
  opcoes: { valor: T; rotulo: ReactNode; detalhe?: ReactNode }[];
  valor: T;
  aoMudar: (v: T) => void;
  id: string;
  className?: string;
}) {
  const indiceAtivo = opcoes.findIndex((o) => o.valor === valor);

  return (
    <div
      role="radiogroup"
      className={cx("relative grid rounded-2xl bg-surface-2 p-1", className)}
      style={{ gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))` }}
    >
      {indiceAtivo >= 0 && (
        <motion.span
          aria-hidden
          initial={false}
          animate={{ x: `${indiceAtivo * 100}%`, opacity: 1 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          style={{ width: `calc((100% - 0.5rem) / ${opcoes.length})` }}
          className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-xl bg-surface shadow-sm ring-1 ring-borda"
        />
      )}
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => aoMudar(o.valor)}
            className={cx(
              "relative z-10 cursor-pointer rounded-xl px-2 py-1.5 text-xs font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-destaque/45 sm:px-3 sm:py-2 sm:text-sm",
              ativo ? "text-texto" : "text-suave hover:text-texto",
            )}
          >
            <span className="block truncate leading-tight">{o.rotulo}</span>
            {o.detalhe && (
              <span className="block truncate text-[10px] font-normal leading-tight text-suave sm:text-[11px]">
                {o.detalhe}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Interruptor liga/desliga (role="switch"). */
export function Interruptor({
  ligado,
  aoMudar,
  rotulo,
  desabilitado,
}: {
  ligado: boolean;
  aoMudar: (v: boolean) => void;
  /** Lido por leitores de tela, ex.: "Acesso de Ana Souza". */
  rotulo: string;
  desabilitado?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      disabled={desabilitado}
      onClick={() => aoMudar(!ligado)}
      className={cx(
        "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        ligado ? "bg-mestrado" : "bg-borda-forte",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 600, damping: 35 }}
        className={cx("size-6 rounded-full bg-white shadow-sm", ligado ? "ml-auto" : "ml-0")}
      />
    </button>
  );
}

export function Campo({
  rotulo,
  dica,
  erro,
  children,
  opcional,
}: {
  rotulo: string;
  dica?: ReactNode;
  erro?: string;
  children: ReactNode;
  opcional?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline gap-1.5 text-sm font-medium">
        {rotulo}
        {opcional && <span className="text-xs font-normal text-suave">opcional</span>}
      </span>
      {children}
      {erro ? (
        <span className="mt-1 block text-xs text-perigo">{erro}</span>
      ) : (
        dica && <span className="mt-1 block text-xs text-suave">{dica}</span>
      )}
    </label>
  );
}

export const classeInput =
  "h-10 sm:h-11 w-full rounded-xl border border-borda bg-surface px-3.5 text-base sm:text-sm outline-none transition placeholder:text-suave/70 focus:border-destaque focus:ring-4 focus:ring-destaque/15";

/** Caixa de aviso/erro usada nos formulários (reserva, inscrição...). */
export function Alerta({ tipo, children }: { tipo: "erro" | "aviso"; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className={cx(
        "rounded-2xl px-4 py-3 text-sm leading-relaxed",
        tipo === "erro" ? "bg-perigo-suave text-perigo" : "bg-doutorado-suave text-texto",
      )}
    >
      {children}
    </motion.div>
  );
}
