import type { DisciplinaCatalogo } from "../domain/inscricao";

export const URL_TEMPLATE_INSCRICAO = `${import.meta.env.BASE_URL}documentos/Formulario_Inscricao-em-disciplinas.pdf`;

export const DISCIPLINAS_COMPMAT: DisciplinaCatalogo[] = [
  { codigo: "ME02701", nome: "Álgebra Linear" },
  { codigo: "ME02702", nome: "Análise Numérica" },
  { codigo: "ME02703", nome: "Estruturas de Dados e Algoritmos" },
  { codigo: "ME02704", nome: "Inteligência Artificial" },
  { codigo: "ME02705", nome: "Processamento de Linguagem Natural" },
  { codigo: "ME02706", nome: "Redes Neurais Artificiais" },
  { codigo: "ME02707", nome: "Estágio em Docência I" },
];