/**
 * Relógio da página. Na demonstração, `?agora=2027-03-16T14:32` simula um momento no horário de Brasília
 * e o relógio anda a partir dele, para testar o semestre de 2027 antes de ele começar.
 */
function lerDeslocamento(): number {
  try {
    const valor = new URLSearchParams(window.location.search).get("agora");
    if (!valor) return 0;
    const simulado = new Date(`${valor.length === 16 ? `${valor}:00` : valor}-03:00`);
    return Number.isNaN(simulado.getTime()) ? 0 : simulado.getTime() - Date.now();
  } catch {
    return 0;
  }
}

const deslocamento = typeof window === "undefined" ? 0 : lerDeslocamento();

export const relogioSimulado = deslocamento !== 0;

export function agora(): Date {
  return new Date(Date.now() + deslocamento);
}
