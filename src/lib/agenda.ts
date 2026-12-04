import { LOCAL_SALA, NOME_SALA } from "../config/app";
import { diaSemana, somarDias } from "../domain/datas";
import { TURNO_INFO, type DataISO, type DiaSemana, type Turno } from "../domain/tipos";

const FUSO = "America/Sao_Paulo";
const DIA_RRULE: Record<DiaSemana, string> = { 0: "SU", 1: "MO", 2: "TU", 3: "WE", 4: "TH", 5: "FR", 6: "SA" };

/** "2027-03-17" + 480 min → "20270317T080000" (hora local da sala). */
function dataHora(data: DataISO, minutos: number): string {
  const hh = String(Math.floor(minutos / 60)).padStart(2, "0");
  const mm = String(minutos % 60).padStart(2, "0");
  return `${data.replace(/-/g, "")}T${hh}${mm}00`;
}

export function tituloDoEvento(mesa: number, turno: Turno): string {
  const { rotulo, horario } = TURNO_INFO[turno];
  return `${NOME_SALA} - Mesa ${mesa}, turno da ${rotulo.toLowerCase()} (${horario})`;
}

/**
 * Regra de repetição do evento: semanal nos dias da semana usados, até a última data,
 * tirando (EXDATE) os dias desse intervalo que não fazem parte da reserva, como feriados.
 */
export function recorrencia(datas: DataISO[], turno: Turno): string | null {
  if (datas.length < 2) return null;
  const ordenadas = [...new Set(datas)].sort();
  const primeira = ordenadas[0];
  const ultima = ordenadas[ordenadas.length - 1];
  const dias = [...new Set(ordenadas.map(diaSemana))].sort((a, b) => a - b);
  const incluidas = new Set(ordenadas);

  const excluidas: DataISO[] = [];
  for (let d = primeira; d <= ultima; d = somarDias(d, 1)) {
    if (dias.includes(diaSemana(d)) && !incluidas.has(d)) excluidas.push(d);
  }

  // UNTIL em UTC: 02:59Z do dia seguinte é 23:59 do último dia em Brasília (UTC-3).
  const ate = `${somarDias(ultima, 1).replace(/-/g, "")}T025959Z`;
  const linhas = [`RRULE:FREQ=WEEKLY;BYDAY=${dias.map((d) => DIA_RRULE[d]).join(",")};UNTIL=${ate}`];
  if (excluidas.length) linhas.push(`EXDATE;TZID=${FUSO}:${excluidas.map((d) => dataHora(d, TURNO_INFO[turno].inicio)).join(",")}`);
  return linhas.join("\n");
}

/** Texto da descrição do evento: confirmação, regrinhas da sala e o link para gerenciar a reserva. */
export function descricaoDoEvento(url: string): string {
  return [
    "Sua reserva foi feita com sucesso! 🎉",
    "",
    "Se desistir de algum dia, cancele no site o quanto antes para liberar a mesa para outra pessoa.",
    "",
    "Algumas regrinhas:",
    "• Confira se você tem acesso à sala dos alunos de Mestrado e Doutorado (sala 6145).",
    "• Este é um ambiente compartilhado: cuide dele como se fosse seu.",
    "• Ao sair, deixe a mesa limpa e organizada para a próxima pessoa.",
    "• Respeite o horário do seu turno: tem gente chegando depois de você.",
    "• Mantenha o silêncio e use fones de ouvido em chamadas e vídeos.",
    ...(url ? ["", `Ver ou cancelar suas reservas: ${url}`] : []),
  ].join("\n");
}

/** Link "Adicionar ao Google Agenda" com um evento (repetido) para um turno da reserva. */
export function linkGoogleAgenda({ mesa, turno, datas, url = "" }: { mesa: number; turno: Turno; datas: DataISO[]; url?: string }): string {
  const ordenadas = [...new Set(datas)].sort();
  const primeira = ordenadas[0];
  const { inicio, fim } = TURNO_INFO[turno];
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: tituloDoEvento(mesa, turno),
    dates: `${dataHora(primeira, inicio)}/${dataHora(primeira, fim)}`,
    ctz: FUSO,
    details: descricaoDoEvento(url),
    location: LOCAL_SALA,
  });
  const recur = recorrencia(ordenadas, turno);
  if (recur) p.set("recur", recur);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** Um link por turno: o Google Agenda cria um evento por vez. */
export function linksDaReserva(mesa: number, turnos: Turno[], datas: DataISO[]): { rotulo: string; href: string }[] {
  if (!datas.length) return [];
  const url = typeof window === "undefined" ? "" : `${window.location.origin}${window.location.pathname}`;
  return turnos.map((turno) => ({
    rotulo: turnos.length === 1 ? "Adicionar ao Google Agenda" : `Google Agenda · ${TURNO_INFO[turno].rotulo}`,
    href: linkGoogleAgenda({ mesa, turno, datas, url }),
  }));
}

/**
 * O app não tem acesso à agenda da pessoa, então não dá para apagar o evento direto.
 * Este link abre a busca do Google Agenda já filtrando pelos eventos dessa mesa.
 */
export function linkRemoverDaAgenda(mesa: number): string {
  return `https://calendar.google.com/calendar/r/search?q=${encodeURIComponent(`"${NOME_SALA} - Mesa ${mesa}"`)}`;
}
