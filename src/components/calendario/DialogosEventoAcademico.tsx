import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { SEMESTRE } from "../../config/app";
import {
  MAX_DESCRICAO_EVENTO,
  MAX_DISCIPLINA_EVENTO,
  MAX_HORARIO_EVENTO,
  MAX_TITULO_EVENTO,
  validarEventoAcademico,
} from "../../domain/calendarioAcademico";
import { formatarDataCurta } from "../../domain/datas";
import {
  TIPOS_EVENTO_ACADEMICO,
  TIPO_EVENTO_ROTULO,
  type DadosEventoAcademico,
  type DataISO,
  type EventoAcademico,
  type TipoEventoAcademico,
} from "../../domain/tipos";
import { useApagarEventoAcademico, useSalvarEventoAcademico } from "../../lib/consultas";
import { Botao, Campo, classeInput, cx, Dialogo, useToast } from "../ui";

export function DialogoFormularioEvento({
  alvo,
  aoFechar,
}: {
  alvo: EventoAcademico | "novo" | null;
  aoFechar: () => void;
}) {
  const existente = alvo && alvo !== "novo" ? alvo : null;
  return (
    <Dialogo
      aberto={alvo !== null}
      aoFechar={aoFechar}
      titulo={existente ? "Editar atividade acadêmica" : "Nova atividade acadêmica"}
      subtitulo="Visível para todos os discentes no Calendário Acadêmico"
      largura="max-w-lg"
    >
      {alvo !== null && (
        <FormularioEvento key={existente?.id ?? "novo"} existente={existente} aoFechar={aoFechar} />
      )}
    </Dialogo>
  );
}

function FormularioEvento({
  existente,
  aoFechar,
}: {
  existente: EventoAcademico | null;
  aoFechar: () => void;
}) {
  const salvar = useSalvarEventoAcademico();
  const toast = useToast();

  const [titulo, setTitulo] = useState(existente?.titulo ?? "");
  const [tipo, setTipo] = useState<TipoEventoAcademico>(existente?.tipo ?? "prova");
  const [data, setData] = useState<DataISO>(existente?.data ?? SEMESTRE.inicio);
  const [dataFim, setDataFim] = useState<DataISO>(existente?.dataFim ?? "");
  const [disciplina, setDisciplina] = useState(existente?.disciplina ?? "");
  const [horario, setHorario] = useState(existente?.horario ?? "");
  const [descricao, setDescricao] = useState(existente?.descricao ?? "");
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    const rascunho: DadosEventoAcademico = {
      ...(existente ? { id: existente.id } : {}),
      titulo,
      tipo,
      data,
      ...(dataFim ? { dataFim } : {}),
      ...(disciplina ? { disciplina } : {}),
      ...(horario ? { horario } : {}),
      ...(descricao ? { descricao } : {}),
    };
    try {
      validarEventoAcademico(rascunho);
      await salvar.mutateAsync(rascunho);
      toast(existente ? "Atividade atualizada" : "Atividade adicionada ao calendário");
      aoFechar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-4 pt-1">
      <Campo rotulo="Categoria pedagógica">
        <div className="flex flex-wrap gap-1.5">
          {TIPOS_EVENTO_ACADEMICO.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTipo(t)}
              className={cx(
                "cursor-pointer rounded-full px-3 py-1.5 text-xs font-medium transition",
                tipo === t ? "bg-destaque text-white" : "bg-surface-2 text-suave hover:text-texto",
              )}
            >
              {TIPO_EVENTO_ROTULO[t]}
            </button>
          ))}
        </div>
      </Campo>

      <Campo rotulo="Título">
        <input
          className={classeInput}
          maxLength={MAX_TITULO_EVENTO}
          placeholder="Ex.: Prova P1 de Métodos Numéricos"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          required
        />
      </Campo>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Data inicial">
          <input
            type="date"
            className={classeInput}
            value={data}
            onChange={(e) => setData(e.target.value)}
            required
          />
        </Campo>
        <Campo rotulo="Data final" opcional>
          <input
            type="date"
            className={classeInput}
            min={data}
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
          />
        </Campo>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Campo rotulo="Disciplina ou área" opcional>
          <input
            className={classeInput}
            maxLength={MAX_DISCIPLINA_EVENTO}
            placeholder="Ex.: Métodos Numéricos"
            value={disciplina}
            onChange={(e) => setDisciplina(e.target.value)}
          />
        </Campo>
        <Campo rotulo="Horário ou prazo" opcional>
          <input
            className={classeInput}
            maxLength={MAX_HORARIO_EVENTO}
            placeholder="Ex.: 14h – 16h ou Até 23h59"
            value={horario}
            onChange={(e) => setHorario(e.target.value)}
          />
        </Campo>
      </div>

      <Campo rotulo="Descrição pedagógica" opcional>
        <textarea
          rows={3}
          maxLength={MAX_DESCRICAO_EVENTO}
          placeholder="Conteúdo cobrado, formato de entrega ou orientações…"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          className="w-full resize-none rounded-xl border border-borda bg-surface px-3.5 py-2.5 text-sm outline-none transition placeholder:text-suave/70 focus:border-destaque focus:ring-4 focus:ring-destaque/15"
        />
      </Campo>

      <AnimatePresence>
        {erro && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-xs font-medium text-perigo"
          >
            {erro}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="flex justify-end gap-2 pt-2">
        <Botao variante="fantasma" onClick={aoFechar} disabled={salvar.isPending}>
          Cancelar
        </Botao>
        <Botao type="submit" variante="primario" carregando={salvar.isPending}>
          Salvar
        </Botao>
      </div>
    </form>
  );
}

export function DialogoConfirmarExclusao({
  evento,
  aoFechar,
}: {
  evento: EventoAcademico | null;
  aoFechar: () => void;
}) {
  const apagar = useApagarEventoAcademico();
  const toast = useToast();

  const confirmar = async () => {
    if (!evento) return;
    try {
      await apagar.mutateAsync(evento.id);
      toast("Atividade removida do calendário");
      aoFechar();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível apagar.", "erro");
    }
  };

  return (
    <Dialogo
      aberto={evento !== null}
      aoFechar={aoFechar}
      titulo="Apagar atividade acadêmica?"
      largura="max-w-md"
      rodape={
        evento && (
          <div className="flex justify-end gap-2">
            <Botao variante="fantasma" onClick={aoFechar} disabled={apagar.isPending}>
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              className="bg-perigo text-white"
              carregando={apagar.isPending}
              onClick={confirmar}
            >
              Apagar
            </Botao>
          </div>
        )
      }
    >
      {evento && (
        <p className="text-sm text-suave">
          Tem certeza de que deseja remover <strong className="text-texto">{evento.titulo}</strong> (
          {formatarDataCurta(evento.data)}) do calendário acadêmico?
        </p>
      )}
    </Dialogo>
  );
}
