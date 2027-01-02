import {
  MAX_DISCIPLINAS,
  type CompetenciaInscricao,
  type DisciplinaCatalogo,
  type DisciplinaSelecionada,
} from "../../domain/inscricao";
import { Botao, cx, Dialogo, Spinner } from "../ui";

export function ResumoPdfInscricao({
  competencia,
  selecionadas,
  temConflitos,
  carregandoPreview,
  aoAlternarDisciplina,
  aoAlternarAproveitamento,
  aoLimpar,
  aoPreVisualizar,
  aoAbrirFormularioPdf,
}: {
  competencia: CompetenciaInscricao;
  selecionadas: DisciplinaSelecionada[];
  temConflitos: boolean;
  carregandoPreview: boolean;
  aoAlternarDisciplina: (disc: DisciplinaCatalogo) => void;
  aoAlternarAproveitamento: (codigo: string) => void;
  aoLimpar: () => void;
  aoPreVisualizar: () => void;
  aoAbrirFormularioPdf: () => void;
}) {
  return (
    <aside aria-label="Resumo do PDF de inscrição" className="lg:sticky lg:top-20">
      <div className="rounded-2xl border border-borda bg-surface p-4 shadow-cartao sm:rounded-3xl sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-destaque">
              Formulário PDF · {competencia}
            </div>
            <h2 className="text-base font-semibold">Suas disciplinas</h2>
          </div>
          <span className="rounded-full bg-destaque-suave px-2.5 py-0.5 text-xs font-semibold text-destaque tabular-nums">
            {selecionadas.length}/{MAX_DISCIPLINAS}
          </span>
        </div>

        {selecionadas.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-borda-forte bg-surface-2/40 p-4 text-center">
            <p className="text-xs font-medium text-texto">Nenhuma disciplina selecionada</p>
            <p className="mt-1 text-xs text-suave">
              Toque em <strong>Selecionar disciplina</strong> nos cards para montar sua ficha de
              inscrição.
            </p>
          </div>
        ) : (
          <>
            <ul className="mt-3 space-y-2">
              {selecionadas.map((d) => (
                <li
                  key={d.codigo}
                  className="rounded-xl border border-borda bg-surface-2/60 p-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold leading-snug text-texto">{d.nome}</div>
                      <div className="mt-0.5 text-[11px] text-suave">
                        {d.codigo} · Sala {d.sala} · {d.turno}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remover ${d.nome}`}
                      onClick={() => aoAlternarDisciplina(d)}
                      className="shrink-0 cursor-pointer rounded-lg px-1.5 py-0.5 text-[11px] font-medium text-perigo hover:bg-perigo-suave"
                    >
                      Remover
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-borda/70 pt-1.5">
                    <span className="text-[11px] text-suave">{d.horario}</span>
                    <button
                      type="button"
                      onClick={() => aoAlternarAproveitamento(d.codigo)}
                      className={cx(
                        "cursor-pointer rounded-md px-2 py-0.5 text-[11px] font-semibold transition",
                        d.aproveitamento
                          ? "bg-destaque-suave text-destaque"
                          : "bg-surface text-suave ring-1 ring-borda hover:text-texto",
                      )}
                    >
                      Aproveit.: {d.aproveitamento ? "Sim" : "Não"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {temConflitos && (
              <div className="mt-3 rounded-xl border border-perigo/30 bg-perigo-suave/70 px-3 py-2 text-xs text-perigo">
                Há choque de horário entre disciplinas selecionadas. Verifique antes de enviar à
                secretaria.
              </div>
            )}

            <div className="mt-4 space-y-2">
              <Botao variante="primario" className="w-full" onClick={aoAbrirFormularioPdf}>
                Prosseguir com a Inscrição
              </Botao>
              <div className="flex gap-2">
                <Botao
                  tamanho="sm"
                  variante="secundario"
                  carregando={carregandoPreview}
                  onClick={aoPreVisualizar}
                  className="flex-1"
                >
                  Pré-visualizar PDF
                </Botao>
                <Botao tamanho="sm" variante="fantasma" onClick={aoLimpar}>
                  Limpar
                </Botao>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

export function BarraFlutuantePdfMobile({
  competencia,
  quantidade,
  aoAbrirFormularioPdf,
}: {
  competencia: CompetenciaInscricao;
  quantidade: number;
  aoAbrirFormularioPdf: () => void;
}) {
  if (quantidade <= 0) return null;
  return (
    <div className="fixed inset-x-3 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-destaque/35 bg-surface/95 px-3.5 py-2.5 shadow-cartao backdrop-blur-md md:bottom-4 lg:hidden">
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-texto">
          {quantidade}/{MAX_DISCIPLINAS} {quantidade === 1 ? "selecionada" : "selecionadas"}
        </div>
        <div className="truncate text-[11px] text-suave">Competência {competencia}</div>
      </div>
      <Botao tamanho="sm" variante="primario" onClick={aoAbrirFormularioPdf}>
        Prosseguir com a Inscrição
      </Botao>
    </div>
  );
}

export function DialogoPreviewPdfInscricao({
  competencia,
  urlPreviewPdf,
  aoFechar,
  aoContinuarFormulario,
}: {
  competencia: CompetenciaInscricao;
  urlPreviewPdf: string | null;
  aoFechar: () => void;
  aoContinuarFormulario: () => void;
}) {
  return (
    <Dialogo
      aberto={urlPreviewPdf !== null}
      aoFechar={aoFechar}
      largura="max-w-4xl"
      titulo={`Pré-visualização do PDF · ${competencia}`}
      subtitulo="Formulário oficial preenchido automaticamente com suas disciplinas selecionadas"
      rodape={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Botao variante="fantasma" onClick={aoFechar}>
            Fechar prévia
          </Botao>
          <Botao
            variante="primario"
            onClick={() => {
              aoFechar();
              aoContinuarFormulario();
            }}
          >
            Prosseguir com a Inscrição
          </Botao>
        </div>
      }
    >
      {urlPreviewPdf ? (
        <div className="h-[68dvh] min-h-[360px] overflow-hidden rounded-2xl border border-borda bg-white sm:min-h-[420px]">
          <iframe
            title="Pré-visualização do Formulário de Inscrição"
            src={urlPreviewPdf}
            className="h-full w-full border-0"
          />
        </div>
      ) : (
        <div className="grid h-60 place-items-center">
          <Spinner />
        </div>
      )}
    </Dialogo>
  );
}
