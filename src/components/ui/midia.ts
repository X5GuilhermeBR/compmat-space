import { useEffect, useState } from "react";

/** Acompanha uma media query (ex.: "(max-width: 767px)"). */
export function useMidia(consulta: string) {
  const [casa, setCasa] = useState(
    () => typeof window !== "undefined" && !!window.matchMedia?.(consulta).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.(consulta);
    if (!mq) return;
    const ouvir = () => setCasa(mq.matches);
    ouvir();
    mq.addEventListener("change", ouvir);
    return () => mq.removeEventListener("change", ouvir);
  }, [consulta]);
  return casa;
}

export const useEhCelular = () => useMidia("(max-width: 639px)");

/** Telefones: abaixo de 768px a planta vira botão e as baias aparecem em carrossel. */
export const useTelaEstreita = () => useMidia("(max-width: 767px)");
