import { useCallback, useEffect, useState } from "react";

export type Tema = "sistema" | "claro" | "escuro";
const CHAVE_TEMA = "compmat:tema";

export function lerTemaSalvo(): Tema {
  if (typeof window === "undefined") return "sistema";
  try {
    const salvo = window.localStorage.getItem(CHAVE_TEMA);
    return salvo === "claro" || salvo === "escuro" ? salvo : "sistema";
  } catch {
    return "sistema";
  }
}

export function aplicarTemaDom(tema: Tema) {
  if (typeof document === "undefined") return;
  const raiz = document.documentElement;
  if (tema === "claro" || tema === "escuro") raiz.dataset.tema = tema;
  else delete raiz.dataset.tema;
}

export function useTema() {
  const [tema, setTemaEstado] = useState<Tema>(lerTemaSalvo);

  useEffect(() => {
    aplicarTemaDom(tema);
  }, [tema]);

  const definirTema = useCallback((novo: Tema) => {
    setTemaEstado(novo);
    aplicarTemaDom(novo);
    try {
      if (novo === "sistema") window.localStorage.removeItem(CHAVE_TEMA);
      else window.localStorage.setItem(CHAVE_TEMA, novo);
    } catch {
      // ignora bloqueio de storage
    }
  }, []);

  return { tema, definirTema };
}
