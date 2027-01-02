import type { Semestre } from "../domain/tipos";

export const SEMESTRE: Semestre = {
  id: "2027-1",
  rotulo: "2027/1",
  inicio: "2027-03-01",
  fim: "2027-07-31",
  diasLetivos: [1, 2, 3, 4, 5],
  feriados: [
    { data: "2027-03-26", descricao: "Sexta-feira Santa" },
    { data: "2027-04-21", descricao: "Tiradentes" },
    { data: "2027-05-27", descricao: "Corpus Christi" },
  ],
};

export const DOMINIOS_PERMITIDOS = ["gmail.com"];

export const NOME_SALA = "COMPMAT Space";

export const NUMERO_SALA = "Sala 6145 · IME/UERJ";

/** Regras de convivência exibidas no app e na descrição dos eventos do Google Agenda. */
export const REGRAS_SALA = [
  "Confira se você tem acesso à sala dos alunos de Mestrado e Doutorado (sala 6145).",
  "Este é um ambiente compartilhado: cuide dele como se fosse seu.",
  "Ao sair, deixe a mesa limpa e organizada para a próxima pessoa.",
  "Respeite o horário do seu turno: tem gente chegando depois de você.",
  "Mantenha o silêncio e use fones de ouvido em chamadas e vídeos.",
] as const;

/** Endereço que vai no campo "local" dos eventos do Google Agenda. */
export const LOCAL_SALA =
  "Universidade do Estado do Rio de Janeiro, R. São Francisco Xavier, 524 - Maracanã, Rio de Janeiro - RJ, 20550-013, Brasil";

/** Código "Pix Copia e Cola" da sala (pode ser sobrescrito via VITE_PIX_COPIA_E_COLA). */
export const PIX_COPIA_E_COLA =
  import.meta.env.VITE_PIX_COPIA_E_COLA ||
  "00020126360014br.gov.bcb.pix0114+55219950195225204000053039865802BR5925SAMUEL HENRIQUE DE MOURA 6014RIO DE JANEIRO62070503***6304491E";

/** "mock" guarda tudo no navegador; "apps-script" usa a planilha pelo Apps Script. */
export const MODO_DADOS = import.meta.env.VITE_MODO_DADOS || "mock";

/** URL do App da Web do Apps Script (termina em /exec). Só no modo "apps-script". */
export const APPS_SCRIPT_URL = import.meta.env.VITE_APPS_SCRIPT_URL ?? "";

/** OAuth Client ID do "Entrar com Google". Só no modo "apps-script". */
export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";
