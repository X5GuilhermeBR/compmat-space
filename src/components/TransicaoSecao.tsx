import { motion } from "framer-motion";
import { Suspense, type ReactNode } from "react";
import { TRANSICAO_SECAO } from "../lib/animacao";
import { Spinner } from "./ui";

export function TransicaoSecao({ chave, children }: { chave: string; children: ReactNode }) {
  return (
    <motion.div
      key={chave}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={TRANSICAO_SECAO}
    >
      <Suspense
        fallback={
          <div className="grid min-h-[50dvh] place-items-center text-suave">
            <Spinner />
          </div>
        }
      >
        {children}
      </Suspense>
    </motion.div>
  );
}
