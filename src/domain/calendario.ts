import { diaSemana, intervaloDeDatas, momentoNaSala, somarDias } from "./datas";
import { TURNOS, TURNO_INFO, type DataISO, type Semestre, type Turno } from "./tipos";

export function feriadoEm(semestre: Semestre, data: DataISO) {
  return semestre.feriados.find((f) => f.data === data);
}

export function dentroDoSemestre(semestre: Semestre, data: DataISO) {
  return data >= semestre.inicio && data <= semestre.fim;
}

export function ehDiaLetivo(semestre: Semestre, data: DataISO): boolean {
  return (
    dentroDoSemestre(semestre, data) &&
    semestre.diasLetivos.includes(diaSemana(data)) &&
    !feriadoEm(semestre, data)
  );
}

export function diasLetivos(
  semestre: Semestre,
  inicio: DataISO = semestre.inicio,
  fim: DataISO = semestre.fim,
): DataISO[] {
  const de = inicio < semestre.inicio ? semestre.inicio : inicio;
  const ate = fim > semestre.fim ? semestre.fim : fim;
  return [...intervaloDeDatas(de, ate)].filter((d) => ehDiaLetivo(semestre, d));
}

export function proximoDiaLetivo(semestre: Semestre, aPartirDe: DataISO): DataISO | null {
  const inicio = aPartirDe < semestre.inicio ? semestre.inicio : aPartirDe;
  for (const d of intervaloDeDatas(inicio, semestre.fim)) if (ehDiaLetivo(semestre, d)) return d;
  return null;
}

export function ultimoDiaLetivo(semestre: Semestre): DataISO {
  for (let d = semestre.fim; d >= semestre.inicio; d = somarDias(d, -1))
    if (ehDiaLetivo(semestre, d)) return d;
  return semestre.inicio;
}

export function turnoEm(minutos: number): Turno | null {
  return TURNOS.find((t) => minutos >= TURNO_INFO[t].inicio && minutos < TURNO_INFO[t].fim) ?? null;
}

export type Situacao = "agora" | "fora-horario" | "sem-expediente" | "antes-semestre" | "apos-semestre";

export interface Momento {
  data: DataISO;
  turno: Turno;
  situacao: Situacao;
  /** Data e hora reais na sala, para o indicador "Agora". */
  hoje: DataISO;
  minutos: number;
  turnoAtual: Turno | null;
}

/**
 * O que a planta mostra quando a página abre: o turno de agora, ou o próximo turno com expediente
 * (fora do horário, fim de semana, feriado ou fora do semestre).
 */
export function momentoPadrao(semestre: Semestre, agora: Date): Momento {
  const { data: hoje, minutos } = momentoNaSala(agora);
  const turnoAtual = turnoEm(minutos);
  const base = { hoje, minutos, turnoAtual };

  if (hoje < semestre.inicio) {
    return {
      ...base,
      data: proximoDiaLetivo(semestre, semestre.inicio)!,
      turno: "manha",
      situacao: "antes-semestre",
    };
  }
  if (hoje > semestre.fim) {
    return { ...base, data: ultimoDiaLetivo(semestre), turno: "manha", situacao: "apos-semestre" };
  }
  if (ehDiaLetivo(semestre, hoje)) {
    if (turnoAtual) return { ...base, data: hoje, turno: turnoAtual, situacao: "agora" };
    if (minutos < TURNO_INFO.manha.inicio)
      return { ...base, data: hoje, turno: "manha", situacao: "fora-horario" };
  }

  const proximo = proximoDiaLetivo(semestre, somarDias(hoje, 1));
  if (!proximo)
    return { ...base, data: ultimoDiaLetivo(semestre), turno: "noite", situacao: "apos-semestre" };
  return {
    ...base,
    data: proximo,
    turno: "manha",
    situacao: ehDiaLetivo(semestre, hoje) ? "fora-horario" : "sem-expediente",
  };
}
