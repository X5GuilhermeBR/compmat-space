import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  extrairIdGoogleDrive,
  urlDownloadDocumento,
  urlExternaDocumento,
  urlVisualizacaoDocumento,
} from "../config/documentos";
import {
  MAX_CATEGORIA_ANEXO,
  MAX_DESCRICAO_ANEXO,
  MAX_TITULO_ANEXO,
  MAX_URL_ANEXO,
  validarAnexo,
} from "../domain/anexos";
import type { Anexo, Usuario } from "../domain/tipos";
import { useAnexos, useApagarAnexo, useSalvarAnexo } from "../lib/consultas";
import { Botao, Campo, classeInput, cx, Dialogo, IconeBusca, IconeMais, IconeSeta, IconeX, Spinner, useTelaEstreita, useToast } from "../components/ui";

function formatarAtualizacao(valor?: string): string | null {
  if (!valor) return null;
  if (/^\d{4}-\d{2}-\d{2}T/.test(valor)) {
    const d = new Date(valor);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
    }
  }
  return valor;
}

export function Documentos({
  usuario,
  documentoInicialId = null,
  aoSelecionarDocumento,
  aoVoltar,
}: {
  usuario: Usuario;
  documentoInicialId?: string | null;
  aoSelecionarDocumento?: (id: string | null) => void;
  aoVoltar: () => void;
}) {
  const consulta = useAnexos();
  const documentos = useMemo(() => consulta.data ?? [], [consulta.data]);
  const telaEstreita = useTelaEstreita();
  const [busca, setBusca] = useState("");
  const [selecionadoId, setSelecionadoId] = useState<string | null>(documentoInicialId);
  const [listaAbertaMobile, setListaAbertaMobile] = useState(() => !documentoInicialId);
  const [iframeCarregadoChave, setIframeCarregadoChave] = useState<string | null>(null);
  const [editando, setEditando] = useState<Anexo | "novo" | null>(null);
  const [apagando, setApagando] = useState<Anexo | null>(null);
  const autoSelecionou = useRef(false);

  // Quando só há 1 anexo cadastrado (ex.: Deliberação UERJ), abre direto no desktop para poupar um clique.
  useEffect(() => {
    if (autoSelecionou.current || documentoInicialId || telaEstreita || documentos.length !== 1) return;
    autoSelecionou.current = true;
    setSelecionadoId(documentos[0].id);
    aoSelecionarDocumento?.(documentos[0].id);
  }, [documentos, documentoInicialId, telaEstreita, aoSelecionarDocumento]);

  const ativo = useMemo(
    () => (selecionadoId ? documentos.find((d) => d.id === selecionadoId) ?? null : null),
    [documentos, selecionadoId],
  );

  const iframeChave = ativo ? `${ativo.id}:${ativo.url}` : null;
  const iframeCarregando = iframeChave !== null && iframeCarregadoChave !== iframeChave;

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return documentos;
    return documentos.filter(
      (d) =>
        d.titulo.toLowerCase().includes(termo) ||
        d.descricao?.toLowerCase().includes(termo) ||
        d.categoria?.toLowerCase().includes(termo),
    );
  }, [documentos, busca]);

  const temCategorias = useMemo(() => documentos.some((d) => d.categoria?.trim()), [documentos]);

  const grupos = useMemo(() => {
    if (!temCategorias) return [{ categoria: null as string | null, itens: filtrados }];
    const mapa = new Map<string, Anexo[]>();
    for (const doc of filtrados) {
      const cat = doc.categoria?.trim() || "Geral";
      const lista = mapa.get(cat);
      if (lista) lista.push(doc);
      else mapa.set(cat, [doc]);
    }
    return [...mapa.entries()].map(([categoria, itens]) => ({ categoria, itens }));
  }, [filtrados, temCategorias]);

  const escolher = (doc: Anexo) => {
    setSelecionadoId(doc.id);
    aoSelecionarDocumento?.(doc.id);
    if (telaEstreita) setListaAbertaMobile(false);
  };

  const limparSelecao = () => {
    setSelecionadoId(null);
    aoSelecionarDocumento?.(null);
  };

  const urlVisualizacao = ativo ? urlVisualizacaoDocumento(ativo) : null;
  const urlExterna = ativo ? urlExternaDocumento(ativo) : null;
  const urlDownload = ativo ? urlDownloadDocumento(ativo) : null;
  const ehDrive = ativo ? extrairIdGoogleDrive(ativo.url) !== null : false;
  const ativoAtualizado = formatarAtualizacao(ativo?.atualizadoEm);

  const totalTexto = documentos.length === 1 ? "1 anexo" : `${documentos.length} anexos`;

  const barraLateral = (
    <aside
      aria-label="Lista de anexos"
      className={cx(
        "flex min-h-0 flex-col bg-surface",
        telaEstreita ? "border-b border-borda" : "w-72 shrink-0 border-r border-borda lg:w-80",
      )}
    >
      {documentos.length >= 4 && (
        <div className="border-b border-borda p-3">
          <div className="relative">
            <IconeBusca className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-suave" />
            <input
              type="search"
              aria-label="Buscar anexo"
              placeholder="Buscar anexo"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className={cx(classeInput, "h-9 pl-9 pr-8 text-[13px]")}
            />
            {busca && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setBusca("")}
                className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-suave hover:bg-surface-2"
              >
                <IconeX className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div className={cx("min-h-0 flex-1 overflow-y-auto p-2.5", telaEstreita && "max-h-72")}>
        {consulta.isLoading ? (
          <div className="grid place-items-center py-10 text-suave">
            <Spinner />
          </div>
        ) : consulta.isError && !consulta.data ? (
          <div className="rounded-2xl bg-surface-2 p-4 text-center text-sm">
            <p>{consulta.error.message}</p>
            <Botao tamanho="sm" className="mt-3" onClick={() => consulta.refetch()}>
              Tentar de novo
            </Botao>
          </div>
        ) : documentos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-borda-forte p-5 text-center">
            <p className="text-sm font-medium">Nenhum anexo ainda</p>
            <p className="mt-1 text-xs text-suave">
              {usuario.admin
                ? "Clique em Novo anexo para adicionar o primeiro link."
                : "Quando a coordenação adicionar links ou PDFs, eles aparecerão aqui."}
            </p>
          </div>
        ) : filtrados.length === 0 ? (
          <p className="p-4 text-center text-sm text-suave">Nenhum anexo encontrado.</p>
        ) : (
          <div className="space-y-4">
            {grupos.map((grupo) => (
              <div key={grupo.categoria ?? "__todos"}>
                {grupo.categoria && (
                  <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wide text-suave">
                    {grupo.categoria}
                  </div>
                )}
                <ul className="space-y-1">
                  {grupo.itens.map((doc) => {
                    const selecionado = ativo?.id === doc.id;
                    const dataDoc = formatarAtualizacao(doc.atualizadoEm);
                    return (
                      <li key={doc.id}>
                        <button
                          type="button"
                          onClick={() => escolher(doc)}
                          aria-current={selecionado ? "true" : undefined}
                          className={cx(
                            "flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition",
                            selecionado
                              ? "bg-destaque-suave text-texto ring-1 ring-destaque/25"
                              : "hover:bg-surface-2",
                          )}
                        >
                          <span
                            className={cx(
                              "grid size-8 shrink-0 place-items-center rounded-xl",
                              selecionado ? "bg-destaque text-white" : "bg-surface-2 text-suave",
                            )}
                          >
                            <IconePdf className="size-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className={cx("block truncate text-sm font-medium leading-tight", selecionado && "text-destaque")}>
                              {doc.titulo}
                            </span>
                            {doc.descricao && (
                              <span title={doc.descricao} className="mt-0.5 block truncate text-xs leading-snug text-suave">
                                {doc.descricao}
                              </span>
                            )}
                            {dataDoc && (
                              <span className="mt-1 block text-[11px] text-suave/80">
                                Atualizado em {dataDoc}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <main className="mx-auto max-w-7xl space-y-4 px-4 pb-8 pt-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Botao tamanho="sm" onClick={aoVoltar}>
            <IconeSeta direcao="esquerda" className="size-3.5" />
            Voltar ao mapa
          </Botao>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight">Anexos</h1>
          </div>
          {!consulta.isLoading && (
            <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-suave tabular-nums">
              {totalTexto}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => consulta.refetch()}
            disabled={consulta.isFetching}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border border-borda bg-surface px-3 text-[13px] font-medium text-texto transition hover:bg-surface-2 disabled:cursor-default disabled:opacity-60"
          >
            {consulta.isFetching ? <Spinner className="size-3" /> : <IconeAtualizar className="size-3.5" />}
            <span className="hidden sm:inline">{consulta.isFetching ? "Atualizando…" : "Atualizar"}</span>
          </button>
          {usuario.admin && (
            <Botao variante="primario" tamanho="sm" onClick={() => setEditando("novo")}>
              <IconeMais className="size-3.5" />
              Novo anexo
            </Botao>
          )}
          {telaEstreita && documentos.length > 0 && (
            <Botao tamanho="sm" onClick={() => setListaAbertaMobile((a) => !a)}>
              <IconePdf className="size-3.5" />
              {listaAbertaMobile ? "Ocultar lista" : "Ver anexos"}
            </Botao>
          )}
        </div>
      </div>

      <section className="flex flex-col overflow-hidden rounded-3xl border border-borda bg-surface shadow-cartao md:h-[calc(100dvh-11rem)] md:min-h-[540px] md:flex-row">
        {telaEstreita ? (
          <AnimatePresence initial={false}>
            {listaAbertaMobile && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                {barraLateral}
              </motion.div>
            )}
          </AnimatePresence>
        ) : (
          barraLateral
        )}

        <div className="flex min-h-[460px] min-w-0 flex-1 flex-col bg-surface-2/40 md:min-h-0">
          {ativo && urlVisualizacao && urlExterna && urlDownload ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borda bg-surface px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-sm font-semibold sm:text-[15px]">{ativo.titulo}</h2>
                  {(ativo.descricao || ativo.categoria || ativoAtualizado) && (
                    <p title={ativo.descricao} className="mt-0.5 truncate text-xs text-suave">
                      {[ativo.descricao, ativo.categoria, ativoAtualizado && `Atualizado em ${ativoAtualizado}`].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {usuario.admin && (
                    <>
                      <Botao tamanho="sm" onClick={() => setEditando(ativo)} aria-label="Editar anexo">
                        <IconeLapis className="size-3.5" />
                        <span className="hidden sm:inline">Editar</span>
                      </Botao>
                      <Botao tamanho="sm" variante="perigo" onClick={() => setApagando(ativo)} aria-label="Apagar anexo">
                        <IconeLixeira className="size-3.5" />
                        <span className="hidden sm:inline">Apagar</span>
                      </Botao>
                    </>
                  )}
                  <a
                    href={urlExterna}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-borda bg-surface px-3 text-[13px] font-medium text-texto transition hover:border-borda-forte hover:bg-surface-2"
                  >
                    <IconeAbrirExterno className="size-3.5" />
                    Abrir
                  </a>
                  <a
                    href={urlDownload}
                    download={ehDrive ? undefined : true}
                    target={ehDrive ? "_blank" : undefined}
                    rel={ehDrive ? "noopener noreferrer" : undefined}
                    className="inline-flex h-8 items-center gap-1.5 rounded-xl bg-destaque px-3 text-[13px] font-medium text-white shadow-sm transition hover:brightness-110"
                  >
                    <IconeBaixar className="size-3.5" />
                    Baixar
                  </a>
                </div>
              </div>

              {telaEstreita && (
                <div className="border-b border-borda bg-destaque-suave/50 px-4 py-2 text-xs text-suave">
                  Se o PDF não aparecer abaixo neste celular, toque em <strong className="font-medium text-texto">Abrir</strong> ou <strong className="font-medium text-texto">Baixar</strong>.
                </div>
              )}

              <div className="relative min-h-[420px] flex-1 bg-surface-2 md:min-h-0">
                <AnimatePresence>
                  {iframeCarregando && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-surface-2/80 text-suave"
                    >
                      <div className="flex items-center gap-2 text-sm">
                        <Spinner />
                        Carregando anexo…
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <iframe
                  key={iframeChave}
                  title={ativo.titulo}
                  src={urlVisualizacao}
                  onLoad={() => setIframeCarregadoChave(iframeChave)}
                  className="h-full min-h-[420px] w-full border-0 bg-white md:min-h-0"
                />
              </div>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-8 text-center">
              <div className="max-w-sm">
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface text-suave shadow-sm ring-1 ring-borda">
                  <IconePdf className="size-6" />
                </span>
                {consulta.isLoading ? (
                  <p className="mt-4 text-sm text-suave">Carregando anexos…</p>
                ) : documentos.length === 0 ? (
                  <>
                    <h2 className="mt-4 text-base font-semibold">Nenhum anexo cadastrado</h2>
                    <p className="mt-1.5 text-sm text-suave">
                      {usuario.admin
                        ? "Adicione o primeiro link ou PDF para disponibilizá-lo para todos."
                        : "A coordenação ainda não cadastrou nenhum anexo na planilha."}
                    </p>
                    {usuario.admin && (
                      <Botao variante="primario" tamanho="sm" className="mt-4" onClick={() => setEditando("novo")}>
                        <IconeMais className="size-4" />
                        Novo anexo
                      </Botao>
                    )}
                  </>
                ) : (
                  <>
                    <h2 className="mt-4 text-base font-semibold">Selecione um anexo</h2>
                    <p className="mt-1.5 text-sm text-suave">
                      Escolha um arquivo na barra lateral para abrir a visualização aqui.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {usuario.admin && (
        <>
          <DialogoAnexo
            alvo={editando}
            aoFechar={() => setEditando(null)}
            aoSalvar={(salvo) => {
              setEditando(null);
              setSelecionadoId(salvo.id);
              aoSelecionarDocumento?.(salvo.id);
              if (telaEstreita) setListaAbertaMobile(false);
            }}
          />
          <DialogoApagarAnexo
            anexo={apagando}
            aoFechar={() => setApagando(null)}
            aoApagar={(id) => {
              setApagando(null);
              if (selecionadoId === id) limparSelecao();
            }}
          />
        </>
      )}
    </main>
  );
}

function DialogoAnexo({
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
      const salvo = await salvar.mutateAsync({ ...(existente ? { id: existente.id } : {}), ...dados });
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

function DialogoApagarAnexo({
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
          <Botao variante="perigo" className="bg-perigo text-white" carregando={apagar.isPending} onClick={confirmar}>
            Apagar
          </Botao>
        </div>
      }
    >
      {anexo && (
        <p className="text-sm">
          Remover <strong>{anexo.titulo}</strong> da lista de anexos? Essa ação remove a linha da planilha para todos os usuários.
        </p>
      )}
    </Dialogo>
  );
}

export function IconePdf({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
      <path d="M9 13h6M9 17h4" />
    </svg>
  );
}

function IconeAbrirExterno({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 5h5v5" />
      <path d="M10 14L19 5" />
      <path d="M19 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5" />
    </svg>
  );
}

function IconeBaixar({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 4v11" />
      <path d="M7.5 10.5L12 15l4.5-4.5" />
      <path d="M5 19h14" />
    </svg>
  );
}

function IconeLapis({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function IconeLixeira({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M6 6l1 14h10l1-14" />
    </svg>
  );
}

function IconeAtualizar({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 11a8 8 0 1 0-2.3 5.7" />
      <path d="M20 4v7h-7" />
    </svg>
  );
}
