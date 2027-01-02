import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { BotaoAgenda } from "./Botao";
import { cx } from "./cx";
import { IconeCheck, IconeX } from "./icones";

/** Link extra no aviso, como "Google Agenda". */
export interface AcaoToast {
  rotulo: string;
  href: string;
}

interface Toast {
  id: number;
  texto: string;
  tipo: "sucesso" | "erro";
  acoes?: AcaoToast[];
}

const ToastContexto = createContext<(texto: string, tipo?: Toast["tipo"], acoes?: AcaoToast[]) => void>(
  () => {},
);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const remover = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const mostrar = useCallback((texto: string, tipo: Toast["tipo"] = "sucesso", acoes?: AcaoToast[]) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, texto, tipo, acoes }]);
  }, []);
  return (
    <ToastContexto.Provider value={mostrar}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-4"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((t) => (
            <ItemToast key={t.id} toast={t} aoFechar={() => remover(t.id)} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContexto.Provider>
  );
}

function ItemToast({ toast: t, aoFechar }: { toast: Toast; aoFechar: () => void }) {
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    if (pausado) return;
    const timer = setTimeout(aoFechar, t.acoes?.length ? 10000 : 4500);
    return () => clearTimeout(timer);
  }, [pausado, aoFechar, t.acoes?.length]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className="pointer-events-auto max-w-md rounded-2xl border border-borda bg-surface px-4 py-3 text-sm font-medium shadow-cartao"
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cx(
            "grid size-5 shrink-0 place-items-center rounded-full text-white",
            t.tipo === "sucesso" ? "bg-mestrado" : "bg-perigo",
          )}
        >
          {t.tipo === "sucesso" ? <IconeCheck className="size-3" /> : "!"}
        </span>
        <span className="flex-1">{t.texto}</span>
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar aviso"
          className="-mr-1.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-suave transition hover:bg-surface-2 hover:text-texto"
        >
          <IconeX className="size-3" />
        </button>
      </div>
      {t.acoes?.length ? (
        <div className="mt-2.5 flex flex-wrap gap-2 pl-7">
          {t.acoes.map((a) => (
            <BotaoAgenda key={a.href} rotulo={a.rotulo} href={a.href} className="h-9 text-xs" />
          ))}
        </div>
      ) : null}
    </motion.div>
  );
}

export const useToast = () => useContext(ToastContexto);
