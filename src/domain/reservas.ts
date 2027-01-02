import { diasLetivos, ehDiaLetivo } from "./calendario";
import { diaSemana, formatarDataCurta } from "./datas";
import {
  DIA_SEMANA_CURTO,
  TURNO_INFO,
  type DataISO,
  type Regra,
  type Reserva,
  type Semestre,
  type Turno,
} from "./tipos";

/** Dias letivos que uma regra cobre, ordenados e sem repetição. */
export function expandirRegra(regra: Regra, semestre: Semestre): DataISO[] {
  switch (regra.modo) {
    case "unico":
      return ehDiaLetivo(semestre, regra.data) ? [regra.data] : [];
    case "avulsas":
      return [...new Set(regra.datas)].filter((d) => ehDiaLetivo(semestre, d)).sort();
    case "periodo":
      return diasLetivos(semestre, regra.inicio, regra.fim);
    case "semana":
      return diasLetivos(semestre, regra.inicio, regra.fim).filter((d) =>
        regra.diasSemana.includes(diaSemana(d)),
      );
    case "intervalo": {
      const passo = Math.max(1, Math.floor(regra.intervalo));
      return diasLetivos(semestre, regra.inicio, regra.fim).filter((_, i) => i % passo === 0);
    }
  }
}

export function datasDaReserva(reserva: Reserva, semestre: Semestre): DataISO[] {
  if (reserva.status !== "ativa") return [];
  const excecoes = new Set(reserva.excecoes);
  return expandirRegra(reserva.regra, semestre).filter((d) => !excecoes.has(d));
}

export function reservaCobre(
  reserva: Reserva,
  semestre: Semestre,
  data: DataISO,
  turno: Turno,
): boolean {
  return (
    reserva.status === "ativa" &&
    reserva.turnos.includes(turno) &&
    datasDaReserva(reserva, semestre).includes(data)
  );
}

/** Quem ocupa cada baia numa data e turno. */
export function ocupacaoEm(
  reservas: Reserva[],
  semestre: Semestre,
  data: DataISO,
  turno: Turno,
): Map<number, Reserva> {
  const mapa = new Map<number, Reserva>();
  for (const r of reservas) if (reservaCobre(r, semestre, data, turno)) mapa.set(r.baia, r);
  return mapa;
}

export interface Conflito {
  data: DataISO;
  turno: Turno;
  reserva: Reserva;
}

export function conflitos(
  pedido: { baia: number; turnos: Turno[]; datas: DataISO[] },
  reservas: Reserva[],
  semestre: Semestre,
): Conflito[] {
  const lista: Conflito[] = [];
  const datas = new Set(pedido.datas);
  for (const r of reservas) {
    if (r.status !== "ativa" || r.baia !== pedido.baia) continue;
    const turnos = r.turnos.filter((t) => pedido.turnos.includes(t));
    if (!turnos.length) continue;
    for (const d of datasDaReserva(r, semestre)) {
      if (datas.has(d)) for (const t of turnos) lista.push({ data: d, turno: t, reserva: r });
    }
  }
  return lista.sort((a, b) => a.data.localeCompare(b.data));
}

export function datasFuturas(reserva: Reserva, semestre: Semestre, hoje: DataISO): DataISO[] {
  return datasDaReserva(reserva, semestre).filter((d) => d >= hoje);
}

/** Reservas do discente que ainda têm dias a partir de hoje. */
export function reservasAtivasDe(
  reservas: Reserva[],
  email: string,
  semestre: Semestre,
  hoje: DataISO,
): Reserva[] {
  return reservas.filter((r) => r.emailDiscente === email && datasFuturas(r, semestre, hoje).length > 0);
}

/** A baia que o discente já usa no semestre, considerando só reservas com dias a partir de hoje. */
export function baiaDoDiscente(
  reservas: Reserva[],
  email: string,
  semestre: Semestre,
  hoje: DataISO,
): number | null {
  const r = reservas.find(
    (x) => x.emailDiscente === email && datasFuturas(x, semestre, hoje).length > 0,
  );
  return r?.baia ?? null;
}

export function descreverRegra(regra: Regra): string {
  switch (regra.modo) {
    case "unico":
      return `Só em ${formatarDataCurta(regra.data)}`;
    case "avulsas":
      return `${regra.datas.length} ${regra.datas.length === 1 ? "data avulsa" : "datas avulsas"}`;
    case "periodo":
      return `Todo dia letivo, ${formatarDataCurta(regra.inicio)} a ${formatarDataCurta(regra.fim)}`;
    case "semana":
      return `${[...regra.diasSemana]
        .sort()
        .map((d) => DIA_SEMANA_CURTO[d])
        .join(", ")} · ${formatarDataCurta(regra.inicio)} a ${formatarDataCurta(regra.fim)}`;
    case "intervalo":
      return `${regra.intervalo === 2 ? "Dia sim, dia não" : `A cada ${regra.intervalo} dias letivos`} · ${formatarDataCurta(regra.inicio)} a ${formatarDataCurta(regra.fim)}`;
  }
}

export function descreverTurnos(turnos: Turno[]): string {
  return turnos.map((t) => TURNO_INFO[t].rotulo).join(" + ");
}

export function iniciais(nome: string): string {
  const partes = nome
    .trim()
    .split(/\s+/)
    .filter((p) => !/^(da|de|do|das|dos|e)$/i.test(p));
  const primeira = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}
