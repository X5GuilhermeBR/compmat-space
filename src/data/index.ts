import { APPS_SCRIPT_URL, MODO_DADOS } from "../config/app";
import { desativarSelecaoAutomatica } from "../lib/google";
import { AppsScriptRepositorio } from "./appsScriptRepositorio";
import { MockRepositorio } from "./mockRepositorio";
import { EVENTO_SESSAO_EXPIRADA, type Repositorio } from "./repositorio";

if (MODO_DADOS !== "mock" && MODO_DADOS !== "apps-script") {
  console.warn(
    `Modo de dados "${MODO_DADOS}" desconhecido; usando a demonstração local. Use "mock" ou "apps-script".`,
  );
}

/** Verdadeiro no modo "mock": login simulado, dados fictícios no navegador e atalhos de demonstração. */
export const modoDemonstracao = MODO_DADOS !== "apps-script";

/** Usado só pelos atalhos de demonstração, que aparecem apenas quando `modoDemonstracao` é verdadeiro. */
export const mockRepositorio = new MockRepositorio();

export const repositorio: Repositorio = modoDemonstracao
  ? mockRepositorio
  : new AppsScriptRepositorio({
      url: APPS_SCRIPT_URL,
      aoExpirar: () => window.dispatchEvent(new Event(EVENTO_SESSAO_EXPIRADA)),
      aoSair: desativarSelecaoAutomatica,
    });
