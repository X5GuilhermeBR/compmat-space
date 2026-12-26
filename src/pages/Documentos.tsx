import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import {
  DOCUMENTOS,
  extrairIdGoogleDrive,
  urlDownloadDocumento,
  urlExternaDocumento,
  urlVisualizacaoDocumento,
  type Documento,
} from "../config/documentos";
import { Botao, classeInput, cx, IconeBusca, IconeSeta, IconeX, Spinner, useTelaEstreita } from "../components/ui";

export function Documentos({
  documentos = DOCUMENTOS,
  documentoInicialId = null,
  aoSelecionarDocumento,
  aoVoltar,
}: {
  documentos?: Documento[];
  documentoInicialId?: string | null;
  aoSelecionarDocumento?: (id: string | null) => void;
  aoVoltar: () => void;
}) {
  const telaEstreita = useTelaEstreita();
  const [busca, setBusca] = useState("");
  const [selecionadoId, setSelecionadoId] = useState<string | null>(() =>
    documentoInicialId && documentos.some((d) => d.id === documentoInicialId) ? documentoInicialId : null,
  );
  const [listaAbertaMobile, setListaAbertaMobile] = useState(() => !(documentoInicialId && documentos.some((d) => d.id === documentoInicialId)));
  const [iframeCarregando, setIframeCarregando] = useState(
    () => !!(documentoInicialId && documentos.some((d) => d.id === documentoInicialId)),
  );

  const ativo = useMemo(
    () => (selecionadoId ? documentos.find((d) => d.id === selecionadoId) ?? null : null),
    [documentos, selecionadoId],
  );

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
    const mapa = new Map<string, Documento[]>();
    for (const doc of filtrados) {
      const cat = doc.categoria?.trim() || "Geral";
      const lista = mapa.get(cat);
      if (lista) lista.push(doc);
      else mapa.set(cat, [doc]);
    }
    return [...mapa.entries()].map(([categoria, itens]) => ({ categoria, itens }));
  }, [filtrados, temCategorias]);

  const escolher = (doc: Documento) => {
    if (doc.id !== selecionadoId) setIframeCarregando(true);
    setSelecionadoId(doc.id);
    aoSelecionarDocumento?.(doc.id);
    if (telaEstreita) setListaAbertaMobile(false);
  };

  const urlVisualizacao = ativo ? urlVisualizacaoDocumento(ativo) : null;
  const urlExterna = ativo ? urlExternaDocumento(ativo) : null;
  const urlDownload = ativo ? urlDownloadDocumento(ativo) : null;
  const ehDrive = ativo ? extrairIdGoogleDrive(ativo.url) !== null : false;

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
        {documentos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-borda-forte p-5 text-center">
            <p className="text-sm font-medium">Nenhum anexo ainda</p>
            <p className="mt-1 text-xs text-suave">Adicione PDFs em public/documentos/ e cadastre-os em src/config/documentos.ts.</p>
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
                            {doc.atualizadoEm && (
                              <span className="mt-1 block text-[11px] text-suave/80">
                                Atualizado em {doc.atualizadoEm}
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
          <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-medium text-suave tabular-nums">
            {totalTexto}
          </span>
        </div>

        {telaEstreita && documentos.length > 0 && (
          <Botao tamanho="sm" onClick={() => setListaAbertaMobile((a) => !a)}>
            <IconePdf className="size-3.5" />
            {listaAbertaMobile ? "Ocultar lista" : "Ver anexos"}
          </Botao>
        )}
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
                  {(ativo.descricao || ativo.categoria || ativo.atualizadoEm) && (
                    <p title={ativo.descricao} className="mt-0.5 truncate text-xs text-suave">
                      {[ativo.descricao, ativo.categoria, ativo.atualizadoEm && `Atualizado em ${ativo.atualizadoEm}`].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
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
                  key={ativo.id}
                  title={ativo.titulo}
                  src={urlVisualizacao}
                  onLoad={() => setIframeCarregando(false)}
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
                {documentos.length === 0 ? (
                  <>
                    <h2 className="mt-4 text-base font-semibold">Nenhum anexo cadastrado</h2>
                    <p className="mt-1.5 text-sm text-suave">
                      Quando os PDFs forem colocados em <code className="rounded bg-surface px-1.5 py-0.5 text-xs">public/documentos/</code> e registrados em{" "}
                      <code className="rounded bg-surface px-1.5 py-0.5 text-xs">src/config/documentos.ts</code>, eles aparecerão aqui.
                    </p>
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
    </main>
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
