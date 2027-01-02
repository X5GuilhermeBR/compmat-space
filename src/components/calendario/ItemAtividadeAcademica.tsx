import { LOCAL_SALA, NOME_SALA } from "../../config/app";
import { diaSemana, formatarDataCurta, paraUTC, somarDias } from "../../domain/datas";
import {
  DIA_SEMANA_CURTO,
  TIPO_EVENTO_ROTULO,
  type DataISO,
  type EventoAcademico,
  type TipoEventoAcademico,
} from "../../domain/tipos";
import { Botao, BotaoAgenda, cx, IconeLapis, IconeLixeira } from "../ui";

export interface ItemLinhaDoTempo {
  id: string;
  titulo: string;
  tipo: TipoEventoAcademico | "feriado";
  data: DataISO;
  dataFim?: DataISO;
  disciplina?: string;
  descricao?: string;
  horario?: string;
  original?: EventoAcademico;
}

const ESTILO_TIPO: Record<TipoEventoAcademico | "feriado", { badge: string; borda: string }> = {
  prova: {
    badge: "bg-ocupado-suave text-ocupado border border-ocupado-borda/60",
    borda: "border-l-4 border-l-ocupado-borda",
  },
  entrega: {
    badge: "bg-doutorado-suave text-doutorado border border-doutorado/30",
    borda: "border-l-4 border-l-doutorado",
  },
  defesa: {
    badge: "bg-destaque-suave text-destaque border border-destaque/30",
    borda: "border-l-4 border-l-destaque",
  },
  prazo: {
    badge: "bg-mestrado-suave text-mestrado border border-mestrado/30",
    borda: "border-l-4 border-l-mestrado",
  },
  evento: {
    badge: "bg-livre-suave text-livre border border-livre-borda/60",
    borda: "border-l-4 border-l-livre-borda",
  },
  feriado: {
    badge: "bg-surface-2 text-suave border border-borda",
    borda: "border-l-4 border-l-borda-forte",
  },
};

function diferencaEmDias(de: DataISO, ate: DataISO): number {
  return Math.round((paraUTC(ate).getTime() - paraUTC(de).getTime()) / 86_400_000);
}

export function textoContagemRegressiva(hoje: DataISO, inicio: DataISO, fim?: DataISO): string | null {
  const ultimo = fim ?? inicio;
  if (hoje > ultimo) return "Concluído";
  if (hoje >= inicio && hoje <= ultimo) return "Em andamento";
  const dias = diferencaEmDias(hoje, inicio);
  if (dias === 0) return "Hoje";
  if (dias === 1) return "Amanhã";
  if (dias <= 45) return `Em ${dias} dias`;
  return null;
}

function linkAgendaEvento(item: ItemLinhaDoTempo): string {
  const inicioCompacto = item.data.replace(/-/g, "");
  const fimExclusivo = somarDias(item.dataFim ?? item.data, 1).replace(/-/g, "");
  const rotuloTipo = item.tipo === "feriado" ? "Feriado" : TIPO_EVENTO_ROTULO[item.tipo];
  const detalhes = [
    `Categoria: ${rotuloTipo}`,
    item.disciplina ? `Disciplina / Área: ${item.disciplina}` : "",
    item.horario ? `Horário / Prazo: ${item.horario}` : "",
    item.descricao ? `\n${item.descricao}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: `${NOME_SALA} · ${item.titulo}`,
    dates: `${inicioCompacto}/${fimExclusivo}`,
    details: detalhes,
    location: LOCAL_SALA,
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

export function CartaoResumoPedagogico({
  titulo,
  valor,
  ativo,
  classeCor,
  aoClicar,
}: {
  titulo: string;
  valor: number;
  ativo: boolean;
  classeCor: string;
  aoClicar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-pressed={ativo}
      className={cx(
        "flex cursor-pointer flex-col justify-between rounded-2xl border p-2.5 text-left transition active:scale-[0.99] sm:p-3.5",
        classeCor,
        ativo && "ring-2 ring-destaque",
      )}
    >
      <span className="text-xl font-bold tabular-nums leading-none sm:text-2xl">{valor}</span>
      <span className="mt-1.5 text-[11px] font-semibold leading-tight sm:mt-2 sm:text-xs">{titulo}</span>
    </button>
  );
}

export function CartaoAtividadeAcademica({
  item,
  hoje,
  admin,
  aoEditar,
  aoApagar,
}: {
  item: ItemLinhaDoTempo;
  hoje: DataISO;
  admin: boolean;
  aoEditar: (ev: EventoAcademico) => void;
  aoApagar: (ev: EventoAcademico) => void;
}) {
  const estilo = ESTILO_TIPO[item.tipo];
  const rotuloTipo = item.tipo === "feriado" ? "Feriado / Recesso" : TIPO_EVENTO_ROTULO[item.tipo];
  const contagem = textoContagemRegressiva(hoje, item.data, item.dataFim);

  return (
    <article
      className={cx(
        "rounded-2xl border border-borda bg-surface p-4 shadow-cartao transition",
        estilo.borda,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <div className="flex w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-surface-2 px-2 py-2 text-center">
            <span className="text-[10px] font-semibold uppercase text-suave">
              {DIA_SEMANA_CURTO[diaSemana(item.data)]}
            </span>
            <span className="text-base font-bold tabular-nums leading-tight">
              {formatarDataCurta(item.data)}
            </span>
            {item.dataFim && (
              <span className="mt-0.5 text-[10px] tabular-nums text-suave">
                até {formatarDataCurta(item.dataFim)}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={cx("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", estilo.badge)}>
                {rotuloTipo}
              </span>
              {item.disciplina && (
                <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-texto/85">
                  {item.disciplina}
                </span>
              )}
              {item.horario && <span className="text-xs text-suave">· {item.horario}</span>}
              {contagem && (
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-suave">
                  {contagem}
                </span>
              )}
            </div>

            <h3 className="mt-1.5 text-[15px] font-semibold leading-snug">{item.titulo}</h3>
            {item.descricao && (
              <p className="mt-1 text-xs leading-relaxed text-suave">{item.descricao}</p>
            )}

            {item.tipo !== "feriado" && (
              <div className="mt-3">
                <BotaoAgenda
                  rotulo="Adicionar ao Google Agenda"
                  href={linkAgendaEvento(item)}
                  className="h-8 px-2.5 text-xs"
                />
              </div>
            )}
          </div>
        </div>

        {admin && item.original && (
          <div className="flex shrink-0 items-center gap-1">
            <Botao
              tamanho="sm"
              variante="fantasma"
              aria-label={`Editar ${item.titulo}`}
              title="Editar"
              onClick={() => aoEditar(item.original!)}
              className="size-8 px-0"
            >
              <IconeLapis className="size-3.5" />
            </Botao>
            <Botao
              tamanho="sm"
              variante="perigo"
              aria-label={`Apagar ${item.titulo}`}
              title="Apagar"
              onClick={() => aoApagar(item.original!)}
              className="size-8 px-0"
            >
              <IconeLixeira className="size-3.5" />
            </Botao>
          </div>
        )}
      </div>
    </article>
  );
}
