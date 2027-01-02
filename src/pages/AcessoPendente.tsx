import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useState } from "react";
import { mockRepositorio, modoDemonstracao, repositorio } from "../data";
import type { Usuario } from "../domain/tipos";
import { Botao } from "../components/ui";
import { CHAVES, useSair } from "../lib/consultas";

export function AcessoPendente({ usuario }: { usuario: Usuario }) {
  const cliente = useQueryClient();
  const sair = useSair();
  const [verificando, setVerificando] = useState(false);
  const [aindaPendente, setAindaPendente] = useState(false);

  const verificar = async () => {
    setVerificando(true);
    setAindaPendente(false);
    const atual = await cliente.fetchQuery({
      queryKey: CHAVES.sessao,
      queryFn: () => repositorio.sessaoAtual(),
      staleTime: 0,
    });
    setVerificando(false);
    if (!atual?.habilitado) setAindaPendente(true);
  };

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md rounded-3xl border border-borda bg-surface p-8 text-center shadow-cartao"
      >
        <Ampulheta />
        <h1 className="mt-6 text-xl font-semibold tracking-tight">Seu acesso ainda não foi liberado</h1>
        <p className="mt-2 text-sm leading-relaxed text-suave">
          Fale com a coordenação do programa para liberar a sua conta. Depois disso, é só entrar de novo.
        </p>
        <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 text-sm">
          <span className="size-2 rounded-full bg-doutorado" />
          {usuario.email}
        </div>
        {aindaPendente && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mt-4 text-sm text-suave"
          >
            Ainda pendente. Tente de novo mais tarde.
          </motion.p>
        )}
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Botao variante="primario" onClick={verificar} carregando={verificando}>
            Verificar novamente
          </Botao>
          <Botao variante="secundario" onClick={() => sair.mutate()}>
            Sair
          </Botao>
        </div>
        {modoDemonstracao && (
          <button
            type="button"
            className="mt-6 cursor-pointer text-xs text-suave underline decoration-dotted underline-offset-4 hover:text-texto"
            onClick={() => {
              mockRepositorio.simularLiberacao();
              verificar();
            }}
          >
            Demonstração: simular liberação pelo admin
          </button>
        )}
      </motion.div>
    </main>
  );
}

function Ampulheta() {
  return (
    <motion.div
      className="mx-auto grid size-16 place-items-center rounded-2xl bg-doutorado-suave text-doutorado"
      animate={{ rotate: [0, 0, 180, 180] }}
      transition={{ duration: 3, times: [0, 0.6, 0.8, 1], repeat: Infinity, ease: "easeInOut" }}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" />
        <path d="M9.5 18.5h5l-2.5-2.5z" fill="currentColor" stroke="none" />
      </svg>
    </motion.div>
  );
}
