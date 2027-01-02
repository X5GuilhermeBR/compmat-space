import { ErroRegra } from "./regras";
import {
  TIPOS_EVENTO_ACADEMICO,
  type DadosEventoAcademico,
  type EventoAcademico,
  type TipoEventoAcademico,
} from "./tipos";

export const MAX_EVENTOS_ACADEMICOS = 100;
export const MAX_TITULO_EVENTO = 120;
export const MAX_DISCIPLINA_EVENTO = 80;
export const MAX_DESCRICAO_EVENTO = 320;
export const MAX_HORARIO_EVENTO = 40;

export const EVENTOS_ACADEMICOS_INICIAIS: EventoAcademico[] = [
  {
    id: "cal_aula_inaugural",
    titulo: "Início das aulas e Aula Inaugural 2027/1",
    tipo: "evento",
    data: "2027-03-01",
    disciplina: "PPG-CompMat",
    descricao:
      "Boas-vindas aos ingressantes, apresentação das linhas de pesquisa, regras da Sala 6145 e estrutura curricular.",
    horario: "14h – 16h",
  },
  {
    id: "cal_ajuste_matricula",
    titulo: "Prazo final para ajuste de matrícula em disciplinas",
    tipo: "prazo",
    data: "2027-03-12",
    disciplina: "Secretaria Acadêmica",
    descricao:
      "Data-limite para inclusão, substituição ou cancelamento de disciplinas eletivas no semestre 2027/1.",
  },
  {
    id: "cal_entrega_lista1",
    titulo: "Entrega do Projeto Computacional 1",
    tipo: "entrega",
    data: "2027-04-09",
    disciplina: "Métodos Numéricos Aplicados",
    descricao: "Submissão do código-fonte reprodutível e relatório técnico com análise de convergência.",
    horario: "Até 23h59",
  },
  {
    id: "cal_semana_p1",
    titulo: "Semana de Avaliações Parciais (P1)",
    tipo: "prova",
    data: "2027-04-26",
    dataFim: "2027-04-30",
    disciplina: "Disciplinas 2027/1",
    descricao:
      "Primeira rodada de provas presenciais das disciplinas obrigatórias e eletivas do programa.",
  },
  {
    id: "cal_deposito_qualificacao",
    titulo: "Depósito de monografia para Exame de Qualificação",
    tipo: "defesa",
    data: "2027-05-14",
    disciplina: "Mestrado & Doutorado",
    descricao: "Envio do texto de qualificação e indicação da banca examinadora junto ao orientador.",
  },
  {
    id: "cal_entrega_modelagem",
    titulo: "Entrega de Artigo e Apresentação Parcial",
    tipo: "entrega",
    data: "2027-05-21",
    disciplina: "Modelagem Matemática e Computacional",
    descricao:
      "Entrega do manuscrito em formato de artigo científico e apresentação dos resultados preliminares.",
    horario: "14h – 18h",
  },
  {
    id: "cal_workshop_pesquisa",
    titulo: "Workshop de Pesquisa Discente do PPG-CompMat",
    tipo: "evento",
    data: "2027-06-11",
    disciplina: "Seminários Integrados",
    descricao:
      "Apresentações curtas sobre o andamento das dissertações e teses e integração entre grupos de pesquisa.",
    horario: "09h – 17h",
  },
  {
    id: "cal_trabalhos_finais",
    titulo: "Entrega dos Trabalhos Finais de Disciplina",
    tipo: "entrega",
    data: "2027-06-28",
    disciplina: "Disciplinas 2027/1",
    descricao:
      "Prazo unificado para envio dos projetos práticos, simulações e relatórios finais das disciplinas.",
    horario: "Até 23h59",
  },
  {
    id: "cal_semana_p2",
    titulo: "Semana de Avaliações Finais (P2)",
    tipo: "prova",
    data: "2027-07-05",
    dataFim: "2027-07-09",
    disciplina: "Disciplinas 2027/1",
    descricao: "Avaliações finais escritas e fechamento das notas das disciplinas ofertadas em 2027/1.",
  },
  {
    id: "cal_relatorio_defesas",
    titulo: "Relatório Semestral de Pesquisa e Bancas de Defesa",
    tipo: "defesa",
    data: "2027-07-23",
    disciplina: "Coordenação PPG-CompMat",
    descricao:
      "Prazo para entrega do relatório de atividades semestrais avaliado pelo orientador e realização das defesas do período.",
  },
];

function ehDataIso(d: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d);
}

export function validarEventoAcademico(bruto: DadosEventoAcademico): Omit<DadosEventoAcademico, "id"> {
  const titulo = (bruto.titulo ?? "").replace(/\s+/g, " ").trim();
  const tipo = bruto.tipo as TipoEventoAcademico;
  const data = (bruto.data ?? "").trim();
  const dataFim = (bruto.dataFim ?? "").trim();
  const disciplina = (bruto.disciplina ?? "").replace(/\s+/g, " ").trim();
  const descricao = (bruto.descricao ?? "").replace(/\r\n?/g, "\n").trim();
  const horario = (bruto.horario ?? "").replace(/\s+/g, " ").trim();

  if (!titulo) throw new ErroRegra("dados-invalidos", "Informe o título da atividade acadêmica.");
  if (titulo.length > MAX_TITULO_EVENTO)
    throw new ErroRegra(
      "dados-invalidos",
      `O título pode ter no máximo ${MAX_TITULO_EVENTO} caracteres.`,
    );
  if (!TIPOS_EVENTO_ACADEMICO.includes(tipo))
    throw new ErroRegra("dados-invalidos", "Escolha uma categoria pedagógica válida.");
  if (!ehDataIso(data)) throw new ErroRegra("dados-invalidos", "Informe uma data válida.");
  if (dataFim && !ehDataIso(dataFim)) throw new ErroRegra("dados-invalidos", "A data final é inválida.");
  if (dataFim && dataFim < data)
    throw new ErroRegra("dados-invalidos", "A data final não pode ser anterior à data inicial.");
  if (disciplina.length > MAX_DISCIPLINA_EVENTO)
    throw new ErroRegra(
      "dados-invalidos",
      `A disciplina pode ter no máximo ${MAX_DISCIPLINA_EVENTO} caracteres.`,
    );
  if (descricao.length > MAX_DESCRICAO_EVENTO)
    throw new ErroRegra(
      "dados-invalidos",
      `A descrição pode ter no máximo ${MAX_DESCRICAO_EVENTO} caracteres.`,
    );
  if (horario.length > MAX_HORARIO_EVENTO)
    throw new ErroRegra(
      "dados-invalidos",
      `O horário pode ter no máximo ${MAX_HORARIO_EVENTO} caracteres.`,
    );

  return {
    titulo,
    tipo,
    data,
    ...(dataFim && dataFim !== data ? { dataFim } : {}),
    ...(disciplina ? { disciplina } : {}),
    ...(descricao ? { descricao } : {}),
    ...(horario ? { horario } : {}),
  };
}
