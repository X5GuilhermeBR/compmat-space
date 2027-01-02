import { GRUPOS_COMPMAT } from "../../config/disciplinas";
import type {
  DisciplinaCatalogo,
  DisciplinaSelecionada,
  NaturezaDisciplina,
} from "../../domain/inscricao";
import { Botao, cx, IconeSala } from "../ui";

export function CardDisciplina({
  disciplina: disc,
  itemSelecionado,
  conflitoCom,
  lotado,
  aoAlternarDisciplina,
  aoAlternarAproveitamento,
}: {
  disciplina: DisciplinaCatalogo;
  itemSelecionado?: DisciplinaSelecionada;
  conflitoCom?: string[];
  lotado: boolean;
  aoAlternarDisciplina: (disc: DisciplinaCatalogo) => void;
  aoAlternarAproveitamento: (codigo: string) => void;
}) {
  const selecionada = Boolean(itemSelecionado);
  const ehSalaCompmat = disc.sala.includes("6145");

  return (
    <article
      aria-label={disc.nome}
      className={cx(
        "flex flex-col justify-between rounded-2xl border bg-surface p-3.5 shadow-cartao transition sm:p-4",
        selecionada
          ? "border-destaque ring-2 ring-destaque/20"
          : "border-borda hover:border-borda-forte",
      )}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="min-w-0 flex-1 text-sm font-semibold leading-snug text-texto sm:text-[15px]">
            {disc.nome}
          </h2>
          <span
            title="Sala vigente"
            className={cx(
              "inline-flex max-w-full shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold",
              ehSalaCompmat
                ? "border-destaque/35 bg-destaque-suave text-destaque"
                : "border-borda bg-surface-2 text-texto",
            )}
          >
            <IconeSala className="size-3 shrink-0" />
            <span className="truncate">Sala {disc.sala}</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-semibold text-suave">
            {disc.codigo}
          </span>
          {disc.mestrado && <BadgeNatureza nivel="Mestrado" natureza={disc.mestrado} />}
          {disc.doutorado && <BadgeNatureza nivel="Doutorado" natureza={disc.doutorado} />}
          {disc.grupo && (
            <span
              title={GRUPOS_COMPMAT[disc.grupo] ?? `Grupo ${disc.grupo}`}
              className="rounded-lg border border-borda px-1.5 py-0.5 text-[10px] font-medium text-suave"
            >
              Grupo {disc.grupo}
            </span>
          )}
        </div>

        <dl className="space-y-1.5 rounded-xl bg-surface-2/65 p-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <dt className="shrink-0 text-suave">Turno</dt>
            <dd className="text-right font-semibold text-texto">{disc.turno}</dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <dt className="shrink-0 text-suave">Horário</dt>
            <dd className="text-right font-medium text-texto">
              {disc.horario}
              {disc.diasHorarioCodigo && (
                <span className="ml-1 text-[11px] text-suave">({disc.diasHorarioCodigo})</span>
              )}
            </dd>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <dt className="shrink-0 text-suave">Professor(a)</dt>
            <dd className="text-right font-medium text-texto">{disc.docente}</dd>
          </div>
        </dl>

        {disc.observacao && (
          <p className="rounded-xl border border-borda bg-surface-2/40 px-2.5 py-1.5 text-[11px] leading-relaxed text-suave">
            {disc.observacao}
          </p>
        )}

        {conflitoCom && conflitoCom.length > 0 && (
          <p className="rounded-xl border border-perigo/30 bg-perigo-suave/70 px-2.5 py-1.5 text-[11px] font-medium text-perigo">
            Choque de horário com: {conflitoCom.join(", ")}
          </p>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-borda pt-3">
        {selecionada && itemSelecionado ? (
          <>
            <button
              type="button"
              onClick={() => aoAlternarAproveitamento(disc.codigo)}
              className={cx(
                "inline-flex h-8 flex-1 cursor-pointer items-center justify-center rounded-xl px-2.5 text-xs font-semibold transition",
                itemSelecionado.aproveitamento
                  ? "bg-destaque-suave text-destaque ring-1 ring-destaque/30"
                  : "bg-surface-2 text-suave hover:text-texto",
              )}
            >
              Aproveitamento: {itemSelecionado.aproveitamento ? "Sim" : "Não"}
            </button>
            <Botao tamanho="sm" variante="perigo" onClick={() => aoAlternarDisciplina(disc)}>
              Remover
            </Botao>
          </>
        ) : (
          <Botao
            tamanho="sm"
            variante="primario"
            disabled={lotado}
            onClick={() => aoAlternarDisciplina(disc)}
            className="w-full"
          >
            Selecionar disciplina
          </Botao>
        )}
      </div>
    </article>
  );
}

function BadgeNatureza({
  nivel,
  natureza,
}: {
  nivel: "Mestrado" | "Doutorado";
  natureza: NaturezaDisciplina;
}) {
  const rotulo =
    natureza === "obrigatoria"
      ? `Obrigatória ${nivel}`
      : natureza === "eletiva"
        ? `Eletiva ${nivel}`
        : `Atividade ${nivel}`;

  const classe =
    natureza === "obrigatoria"
      ? nivel === "Mestrado"
        ? "border-mestrado/35 bg-mestrado-suave text-mestrado"
        : "border-doutorado/35 bg-doutorado-suave text-doutorado"
      : natureza === "eletiva"
        ? "border-livre-borda/60 bg-livre-suave text-livre"
        : "border-borda bg-surface-2 text-suave";

  return (
    <span className={cx("rounded-lg border px-2 py-0.5 text-[11px] font-semibold", classe)}>
      {rotulo}
    </span>
  );
}
