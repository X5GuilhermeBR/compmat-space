import type { DataISO, DiaSemana } from "./tipos";

export const FUSO = "America/Sao_Paulo";

const DIA_MS = 24 * 60 * 60 * 1000;

export function paraUTC(data: DataISO): Date {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

export function deUTC(date: Date): DataISO {
  return date.toISOString().slice(0, 10);
}

export function somarDias(data: DataISO, dias: number): DataISO {
  return deUTC(new Date(paraUTC(data).getTime() + dias * DIA_MS));
}

export function diaSemana(data: DataISO): DiaSemana {
  return paraUTC(data).getUTCDay() as DiaSemana;
}

/** Segunda-feira da semana da data. */
export function inicioDaSemana(data: DataISO): DataISO {
  const dia = diaSemana(data);
  return somarDias(data, dia === 0 ? -6 : 1 - dia);
}

export function* intervaloDeDatas(inicio: DataISO, fim: DataISO): Generator<DataISO> {
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) yield d;
}

const formatadorPartes = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSO,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Data e minuto do dia no fuso da sala, independente do fuso do navegador. */
export function momentoNaSala(agora: Date): { data: DataISO; minutos: number } {
  const partes = Object.fromEntries(formatadorPartes.formatToParts(agora).map((p) => [p.type, p.value]));
  return {
    data: `${partes.year}-${partes.month}-${partes.day}`,
    minutos: Number(partes.hour) * 60 + Number(partes.minute),
  };
}

export function formatarHora(minutos: number): string {
  const h = String(Math.floor(minutos / 60)).padStart(2, "0");
  const m = String(minutos % 60).padStart(2, "0");
  return `${h}:${m}`;
}

const fmtCurta = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
const fmtCompleta = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const fmtExtenso = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const fmtMes = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" });
const fmtMesCurto = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "short" });

export const formatarDataCurta = (d: DataISO) => fmtCurta.format(paraUTC(d));
export const formatarData = (d: DataISO) => fmtCompleta.format(paraUTC(d));
export const formatarDataExtenso = (d: DataISO) => fmtExtenso.format(paraUTC(d));
export const formatarMes = (d: DataISO) => {
  const texto = fmtMes.format(paraUTC(d));
  return texto[0].toUpperCase() + texto.slice(1);
};
export const formatarMesCurto = (d: DataISO) => fmtMesCurto.format(paraUTC(d)).replace(".", "");
