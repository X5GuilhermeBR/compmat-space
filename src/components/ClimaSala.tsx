import { useQuery } from "@tanstack/react-query";
import type { DataISO } from "../domain/tipos";
import { cx } from "./ui";

/** Coordenadas do campus Maracanã da UERJ (Sala 6145). */
const UERJ_LAT = -22.9111;
const UERJ_LON = -43.2362;

export interface PrevisaoDia {
  tempAtual?: number;
  tempMin: number;
  tempMax: number;
  probChuva: number;
  codigoClima: number;
  estimado?: boolean;
  ehAgoraReal?: boolean;
}

interface RespostaOpenMeteo {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: (number | null)[];
    weather_code?: number[];
  };
}

/** Estimativa sazonal típica do Maracanã (RJ) quando offline ou para datas futuras fora da janela de 14 dias. */
export function climaEstimadoRio(data: DataISO): PrevisaoDia {
  const mes = Number(data.slice(5, 7)) || 3;
  const dia = Number(data.slice(8, 10)) || 1;
  // Médias sazonais aproximadas no RJ (março a julho: transição verão -> inverno)
  const basePorMes: Record<number, { min: number; max: number; chuva: number }> = {
    1: { min: 24, max: 32, chuva: 55 },
    2: { min: 24, max: 32, chuva: 50 },
    3: { min: 23, max: 30, chuva: 45 },
    4: { min: 21, max: 28, chuva: 35 },
    5: { min: 19, max: 26, chuva: 25 },
    6: { min: 18, max: 25, chuva: 20 },
    7: { min: 17, max: 25, chuva: 20 },
  };
  const b = basePorMes[mes] ?? { min: 21, max: 28, chuva: 30 };
  const variacao = ((dia * 7 + mes * 3) % 5) - 2; // -2 a +2 determinístico
  const probChuva = Math.max(5, Math.min(85, b.chuva + variacao * 8));
  const codigoClima = probChuva >= 55 ? 61 : probChuva >= 35 ? 2 : 0;
  return {
    tempMin: b.min + Math.trunc(variacao / 2),
    tempMax: b.max + variacao,
    probChuva,
    codigoClima,
    estimado: true,
  };
}

async function buscarPrevisaoUerj(): Promise<RespostaOpenMeteo | null> {
  if (typeof fetch === "undefined") return null;
  // Em ambiente de testes (jsdom), evita chamadas de rede externas.
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) return null;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${UERJ_LAT}&longitude=${UERJ_LON}` +
      `&current=temperature_2m,weather_code` +
      `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code` +
      `&timezone=America%2FSao_Paulo&forecast_days=14`;
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return null;
    return (await r.json()) as RespostaOpenMeteo;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function resolverClima(api: RespostaOpenMeteo | null | undefined, data: DataISO): PrevisaoDia {
  const tempos = api?.daily?.time ?? [];
  const idx = tempos.indexOf(data);
  if (api?.daily && idx >= 0) {
    const hojeReal = tempos[0];
    return {
      tempAtual: idx === 0 ? api.current?.temperature_2m : undefined,
      tempMin: Math.round(api.daily.temperature_2m_min?.[idx] ?? 21),
      tempMax: Math.round(api.daily.temperature_2m_max?.[idx] ?? 28),
      probChuva: Math.round(api.daily.precipitation_probability_max?.[idx] ?? 0),
      codigoClima:
        (idx === 0 ? api.current?.weather_code : undefined) ?? api.daily.weather_code?.[idx] ?? 0,
      ehAgoraReal: data === hojeReal,
    };
  }
  // Se a data consultada estiver fora da janela de 14 dias mas temos o tempo ao vivo do RJ hoje, mostra o clima atual da UERJ!
  if (api?.daily && tempos.length > 0 && api.current?.temperature_2m !== undefined) {
    return {
      tempAtual: Math.round(api.current.temperature_2m),
      tempMin: Math.round(api.daily.temperature_2m_min?.[0] ?? api.current.temperature_2m),
      tempMax: Math.round(api.daily.temperature_2m_max?.[0] ?? api.current.temperature_2m),
      probChuva: Math.round(api.daily.precipitation_probability_max?.[0] ?? 0),
      codigoClima: api.current.weather_code ?? api.daily.weather_code?.[0] ?? 0,
      ehAgoraReal: true,
    };
  }
  return climaEstimadoRio(data);
}

function descreverCodigoClima(codigo: number): { rotulo: string; chuvoso: boolean } {
  if (codigo >= 95) return { rotulo: "Tempestade", chuvoso: true };
  if (codigo >= 80) return { rotulo: "Pancadas de chuva", chuvoso: true };
  if (codigo >= 51) return { rotulo: "Chuva", chuvoso: true };
  if (codigo >= 45) return { rotulo: "Neblina", chuvoso: false };
  if (codigo >= 2) return { rotulo: "Parcialmente nublado", chuvoso: false };
  return { rotulo: "Tempo aberto", chuvoso: false };
}

/** Pill compacto exibindo temperatura e probabilidade de chuva no campus UERJ Maracanã. */
export function ClimaSala({ data }: { data: DataISO }) {
  const consulta = useQuery({
    queryKey: ["clima-uerj"],
    queryFn: buscarPrevisaoUerj,
    staleTime: 30 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const clima = resolverClima(consulta.data, data);
  const info = descreverCodigoClima(clima.codigoClima);
  const alertaChuva = clima.probChuva >= 50 || info.chuvoso;
  const textoTemp =
    clima.tempAtual !== undefined
      ? `${Math.round(clima.tempAtual)}°C (${clima.tempMin}°–${clima.tempMax}°)`
      : `${clima.tempMin}°–${clima.tempMax}°C`;

  const dica = clima.estimado
    ? `Média histórica para UERJ Maracanã (${info.rotulo})`
    : `Clima UERJ Maracanã: ${info.rotulo}${alertaChuva ? " · Leve guarda-chuva" : ""}`;

  return (
    <div
      role="region"
      aria-label="Clima e previsão de chuva na UERJ"
      title={dica}
      className={cx(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:gap-2 sm:px-3 sm:py-1 sm:text-xs",
        alertaChuva
          ? "border-destaque/30 bg-destaque-suave/55 text-texto"
          : "border-borda bg-surface text-texto",
      )}
    >
      <IconeClima
        chuvoso={alertaChuva}
        nublado={clima.codigoClima >= 2}
        className="size-3.5 shrink-0 text-doutorado"
      />
      <span className="tabular-nums font-semibold">{textoTemp}</span>
      <span className="text-borda-forte" aria-hidden>
        ·
      </span>
      <span
        className={cx(
          "inline-flex items-center gap-1 tabular-nums",
          alertaChuva ? "font-semibold text-destaque" : "text-suave",
        )}
      >
        <IconeGotaChuva className="size-3 shrink-0" />
        {clima.probChuva}% chuva
      </span>
    </div>
  );
}

function IconeClima({
  chuvoso,
  nublado,
  className,
}: {
  chuvoso: boolean;
  nublado: boolean;
  className?: string;
}) {
  if (chuvoso) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={cx(className, "text-destaque")}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2" />
        <path d="M16 14v6M8 14v6M12 16v6" />
      </svg>
    );
  }
  if (nublado) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M12 2v2M4.9 4.9l1.4 1.4M20 12h2M19.1 4.9l-1.4 1.4M16 8a4 4 0 0 0-8 0" />
        <path d="M6 19h11a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7 10a4 4 0 0 0-1 9Z" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function IconeGotaChuva({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11Z" />
    </svg>
  );
}
