import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cx } from "./cx";
import { IconeX } from "./icones";
import { useEhCelular } from "./midia";

/** Diálogo central no desktop e bottom sheet no celular; `lado="direita"` vira painel lateral. */
export function Dialogo({
  aberto,
  aoFechar,
  titulo,
  subtitulo,
  lado = "centro",
  largura = "max-w-lg",
  children,
  rodape,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: ReactNode;
  subtitulo?: ReactNode;
  lado?: "centro" | "direita";
  largura?: string;
  children: ReactNode;
  rodape?: ReactNode;
}) {
  const celular = useEhCelular();
  const folha = celular;
  const direita = !celular && lado === "direita";
  const idTitulo = useId();
  const painelRef = useRef<HTMLDivElement>(null);
  const aoFecharRef = useRef(aoFechar);
  useEffect(() => {
    aoFecharRef.current = aoFechar;
  }, [aoFechar]);

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const raf = requestAnimationFrame(() => {
      if (painelRef.current && !painelRef.current.contains(document.activeElement)) {
        painelRef.current.focus();
      }
    });

    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        aoFecharRef.current();
        return;
      }
      if (e.key === "Tab" && painelRef.current) {
        const focaveis = Array.from(
          painelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focaveis.length === 0) {
          e.preventDefault();
          return;
        }
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === primeiro || document.activeElement === painelRef.current) {
            e.preventDefault();
            ultimo.focus();
          }
        } else if (document.activeElement === ultimo) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    };

    window.addEventListener("keydown", tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
      anterior?.focus?.();
    };
  }, [aberto]);

  const animacao = folha
    ? { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } }
    : direita
      ? { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } }
      : {
          initial: { opacity: 0, y: 16, scale: 0.98 },
          animate: { opacity: 1, y: 0, scale: 1 },
          exit: { opacity: 0, y: 8, scale: 0.98 },
        };

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div
          className={cx(
            "fixed inset-0 z-50 flex",
            folha ? "items-end" : direita ? "justify-end" : "items-center justify-center p-4",
          )}
        >
          <motion.div
            className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={aoFechar}
          />
          <motion.div
            ref={painelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={idTitulo}
            {...animacao}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className={cx(
              "relative flex flex-col bg-surface shadow-2xl outline-none",
              folha && "max-h-[92dvh] w-full rounded-t-3xl pb-[env(safe-area-inset-bottom)]",
              direita && "h-full w-full max-w-md border-l border-borda",
              !folha && !direita && cx("max-h-[90dvh] w-full rounded-3xl border border-borda", largura),
            )}
          >
            {folha && <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-borda-forte" />}
            <div className="flex items-start justify-between gap-3 px-4 pb-2.5 pt-4 sm:gap-4 sm:px-6 sm:pb-3 sm:pt-5">
              <div className="min-w-0">
                <h2 id={idTitulo} className="text-base font-semibold tracking-tight sm:text-lg">
                  {titulo}
                </h2>
                {subtitulo && <div className="mt-0.5 text-xs text-suave sm:text-sm">{subtitulo}</div>}
              </div>
              <button
                type="button"
                onClick={aoFechar}
                aria-label="Fechar"
                className="-mr-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-suave transition hover:bg-surface-2 hover:text-texto sm:-mr-2 sm:size-9"
              >
                <IconeX />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 sm:px-6 sm:pb-6">{children}</div>
            {rodape && <div className="border-t border-borda px-4 py-3 sm:px-6 sm:py-4">{rodape}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
