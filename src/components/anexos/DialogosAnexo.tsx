import { useState } from "react";
import {
  MAX_CATEGORIA_ANEXO,
  MAX_DESCRICAO_ANEXO,
  MAX_TITULO_ANEXO,
  MAX_URL_ANEXO,
  validarAnexo,
} from "../../domain/anexos";
import type { Anexo } from "../../domain/tipos";
import { useApagarAnexo, useSalvarAnexo } from "../../lib/consultas";
import { Botao, Campo, classeInput, Dialogo, useToast } from "../ui";

export function DialogoAnexo({
  alvo,
  aoFechar,
  aoSalvar,
}: {
  alvo: Anexo | "novo" | null;
  aoFechar: () => void;
  aoSalvar: (salvo: Anexo) => void;
}) {
  const existente = alvo && alvo !== "novo" ? alvo : null;
  return (
    <Dialogo
      aberto={alvo !== null}
      aoFechar={aoFechar}
      titulo={existente ? "Editar anexo" : "Novo anexo"}
      subtitulo="Salvo na aba anexos da planilha para todos os usuários"
      largura="max-w-lg"
    >
      {alvo !== null && (
        <FormularioAnexo
          key={existente?.id ?? "novo"}
          existente={existente}
          aoFechar={aoFechar}
          aoSalvar={aoSalvar}
        />
      )}
    </Dialogo>
  );
}

function FormularioAnexo({
  existente,
  aoFechar,
  aoSalvar,
}: {
  existente: Anexo | null;
  aoFechar: () => void;
  aoSalvar: (salvo: Anexo) => void;
}) {
  const salvar = useSalvarAnexo();
  const toast = useToast();
  const [titulo, setTitulo] = useState(existente?.titulo ?? "");
  const [url, setUrl] = useState(existente?.url ?? "");
  const [descricao, setDescricao] = useState(existente?.descricao ?? "");
  const [categoria, setCategoria] = useState(existente?.categoria ?? "");
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    let dados;
    try {
      dados = validarAnexo({ titulo, url, descricao, categoria });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Verifique os dados informados.");
      return;
    }

    try {
      const salvo = await salvar.mutateAsync({
        ...(existente ? { id: existente.id } : {}),
        ...dados,
      });
      toast(existente ? "Anexo atualizado" : "Anexo adicionado");
      aoSalvar(salvo);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Não foi possível salvar o anexo.", "erro");
    }
  };

  const restante = MAX_DESCRICAO_ANEXO - descricao.length;

  return (
    <form onSubmit={enviar} className="space-y-4 pt-1">
      <Campo rotulo="Título">
        <input
          className={classeInput}
          maxLength={MAX_TITULO_ANEXO}
          value={titulo}
          onChange={(e) => {
            setTitulo(e.target.value);
            if (erro) setErro(null);
          }}
          placeholder="Ex.: Deliberação UERJ nº12/2023"
          required
          autoFocus
        />
      </Campo>

      <Campo
        rotulo="Link do PDF"
        dica="Aceita URL direta de PDF (https://...), link de compartilhamento do Google Drive ou ./documentos/arquivo.pdf."
      >
        <input
          className={classeInput}
          maxLength={MAX_URL_ANEXO}
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            if (erro) setErro(null);
          }}
          placeholder="https://..."
          required
        />
      </Campo>

      <Campo rotulo="Descrição" opcional dica={`${restante} caracteres`}>
        <textarea
          rows={3}
          maxLength={MAX_DESCRICAO_ANEXO}
          value={descricao}
          onChange={(e) => {
            setDescricao(e.target.value);
            if (erro) setErro(null);
          }}
          placeholder="Breve resumo exibido abaixo do título (hover mostra completo)."
          className="w-full resize-none rounded-xl border border-borda bg-surface px-3.5 py-2.5 text-sm outline-none transition placeholder:text-suave/70 focus:border-destaque focus:ring-4 focus:ring-destaque/15"
        />
      </Campo>

      <Campo rotulo="Categoria" opcional>
        <input
          className={classeInput}
          maxLength={MAX_CATEGORIA_ANEXO}
          value={categoria}
          onChange={(e) => {
            setCategoria(e.target.value);
            if (erro) setErro(null);
          }}
          placeholder="Ex.: Normas, Tutoriais"
        />
      </Campo>

      {erro && <p className="rounded-xl bg-perigo-suave px-3 py-2 text-xs text-perigo">{erro}</p>}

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

export function DialogoApagarAnexo({
  anexo,
  aoFechar,
  aoApagar,
}: {
  anexo: Anexo | null;
  aoFechar: () => void;
  aoApagar: (id: string) => void;
}) {
  const apagar = useApagarAnexo();
  const toast = useToast();

  const confirmar = async () => {
    if (!anexo) return;
    try {
      await apagar.mutateAsync(anexo.id);
      toast("Anexo apagado");
      aoApagar(anexo.id);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Não foi possível apagar o anexo.", "erro");
      aoFechar();
    }
  };

  return (
    <Dialogo
      aberto={anexo !== null}
      aoFechar={aoFechar}
      titulo="Apagar anexo?"
      largura="max-w-md"
      rodape={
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
      }
    >
      {anexo && (
        <p className="text-sm">
          Remover <strong>{anexo.titulo}</strong> da lista de anexos? Essa ação remove a linha da
          planilha para todos os usuários.
        </p>
      )}
    </Dialogo>
  );
}
