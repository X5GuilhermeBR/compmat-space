import { motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import qrPix from "../assets/pix-qrcode.png";
import { PIX_COPIA_E_COLA } from "../config/app";
import { descreverAgua, ehAgua, emEstoque, MAX_ITENS_ESTOQUE, MAX_NOME_ITEM, MAX_OBS_ITEM, MAX_QUANTIDADE, validarEstoque } from "../domain/estoque";
import type { ItemEstoque, Usuario } from "../domain/tipos";
import { useAvisarEstoque, useEstoque, useSalvarEstoque } from "../lib/consultas";
import { Botao, cx, IconeCheck, IconeMais, IconeMenos, IconeSeta, IconeX, useToast } from "./ui";

/** Pix da sala. O QR code é um arquivo fixo: para trocar, substitua src/assets/pix-qrcode.png. */
export const TEXTO_PIX = "Contribua com o espaço. O valor arrecadado é revertido mensalmente para água, café e outras necessidades. Esse espaço também é seu.";

const PAGINAS = [
  { id: "ocupacao", titulo: "Ocupação" },
  { id: "estoque", titulo: "Na sala" },
  { id: "pix", titulo: "Contribua" },
] as const;

export type AbaPainelSala = (typeof PAGINAS)[number]["id"];

/** "Acabou" sem nada; "Em falta" quando sinalizado por um discente; "Acabando" quando sobra só um. */
export function situacaoEstoque(item: ItemEstoque): "Acabou" | "Acabando" | "Em falta" | null {
  if (item.quantidade === 0) return "Acabou";
  if (item.avisoFalta) return "Em falta";
  if (item.quantidade === null) return null;
  if (ehAgua(item.item) ? emEstoque(item) === 0 : item.quantidade === 1) return "Acabando";
  return null;
}

/** Cartão da lateral com abas visíveis e carrossel: ocupação, o que tem na sala (água, café) e o Pix para contribuir. */
export function PainelSala({ usuario, ocupacao }: { usuario: Usuario; ocupacao: ReactNode }) {
  const [atual, setAtual] = useState(0);
  const [editando, setEditando] = useState(false);
  const { data: itensEstoque = [] } = useEstoque();
  const temAlertaEstoque = itensEstoque.some((it) => situacaoEstoque(it) !== null);
  const ir = (passo: number) => setAtual((i) => (i + passo + PAGINAS.length) % PAGINAS.length);
  const pagina = PAGINAS[atual].id;

  return (
    <section aria-roledescription="carrossel" aria-label="Sobre a sala" className="rounded-3xl border border-borda bg-surface p-5 shadow-cartao">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <div className="text-xs font-medium uppercase tracking-wide text-suave" aria-live="polite">
          {editando ? "Editar o que tem na sala" : PAGINAS[atual].titulo}
        </div>
        {!editando && (
          <div className="-my-1 -mr-2 flex items-center">
            {pagina === "estoque" && usuario.admin && (
              <button
                type="button"
                onClick={() => setEditando(true)}
                aria-label="Editar o que tem na sala"
                title="Editar"
                className="mr-1 grid size-7 cursor-pointer place-items-center rounded-full text-destaque transition hover:bg-destaque/10"
              >
                <IconeLapis className="size-3.5" />
              </button>
            )}
            <BotaoSeta direcao="esquerda" onClick={() => ir(-1)} />
            <BotaoSeta direcao="direita" onClick={() => ir(1)} />
          </div>
        )}
      </div>

      {!editando && (
        <div className="relative mt-2.5 grid grid-cols-3 rounded-2xl bg-surface-2 p-1">
          <motion.span
            aria-hidden
            initial={false}
            animate={{ x: `${atual * 100}%` }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            style={{ width: "calc((100% - 0.5rem) / 3)" }}
            className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-xl bg-surface shadow-sm ring-1 ring-borda"
          />
          {PAGINAS.map((p, i) => {
            const ativo = i === atual;
            return (
              <button
                key={p.id}
                type="button"
                aria-label={p.titulo}
                aria-current={ativo}
                onClick={() => setAtual(i)}
                className={cx(
                  "relative z-10 flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-destaque/45",
                  ativo ? "text-texto" : "text-suave hover:text-texto",
                )}
              >
                {p.id === "pix" && <IconePix className="size-3 shrink-0 text-mestrado" />}
                <span className="truncate">{p.titulo}</span>
                {p.id === "estoque" && temAlertaEstoque && (
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-perigo" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {editando ? (
        <EditorEstoque aoFechar={() => setEditando(false)} />
      ) : (
        /* As páginas ficam sobrepostas na mesma célula: o cartão tem sempre a altura da maior e não pula ao trocar. */
        <motion.div
          className="grid"
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.15}
          dragSnapToOrigin
          onDragEnd={(_, info) => Math.abs(info.offset.x) > 50 && ir(info.offset.x < 0 ? 1 : -1)}
        >
          {PAGINAS.map((p, i) => (
            <motion.div
              key={p.id}
              role="group"
              aria-roledescription="página"
              aria-label={`${i + 1} de ${PAGINAS.length}: ${p.titulo}`}
              aria-hidden={i !== atual}
              initial={false}
              animate={{ opacity: i === atual ? 1 : 0, y: i === atual ? 0 : 4 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className={cx("col-start-1 row-start-1 min-w-0", i !== atual && "pointer-events-none invisible")}
            >
              {p.id === "ocupacao" ? (
                ocupacao
              ) : p.id === "estoque" ? (
                <ConteudoEstoque admin={usuario.admin} aoIrParaPix={() => setAtual(2)} />
              ) : (
                <ConteudoPix />
              )}
            </motion.div>
          ))}
        </motion.div>
      )}
    </section>
  );
}

function BotaoSeta({ direcao, onClick }: { direcao: "esquerda" | "direita"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={direcao === "esquerda" ? "Anterior" : "Próximo"}
      className="grid size-7 cursor-pointer place-items-center rounded-full text-suave transition hover:bg-surface-2 hover:text-texto"
    >
      <IconeSeta direcao={direcao} className="size-3.5" />
    </button>
  );
}

export function ConteudoEstoque({
  admin,
  aoIrParaPix,
  permitirEdicaoInline = false,
}: {
  admin: boolean;
  aoIrParaPix?: () => void;
  permitirEdicaoInline?: boolean;
}) {
  const { data: itens, isLoading, isError } = useEstoque();
  const [editandoLocal, setEditandoLocal] = useState(false);

  if (permitirEdicaoInline && editandoLocal) {
    return <EditorEstoque aoFechar={() => setEditandoLocal(false)} />;
  }

  if (isLoading) return <div className="mt-3 space-y-2.5">{[0, 1].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-surface-2" />)}</div>;
  if (isError || !itens) return <p className="mt-3 text-sm text-suave">Não foi possível ver o que tem na sala agora.</p>;
  if (itens.length === 0) {
    return (
      <div className="mt-3 space-y-3">
        <p className="text-sm text-suave">{admin ? "Nada cadastrado. Toque no lápis para adicionar." : "A coordenação ainda não contou o que tem na sala."}</p>
        {permitirEdicaoInline && admin && (
          <Botao tamanho="sm" onClick={() => setEditandoLocal(true)}>
            <IconeLapis className="size-3.5" />
            Adicionar itens
          </Botao>
        )}
      </div>
    );
  }

  const algumEmFalta = itens.some((it) => situacaoEstoque(it) !== null);

  return (
    <div className="mt-3">
      {permitirEdicaoInline && admin && (
        <div className="mb-2.5 flex justify-end">
          <Botao tamanho="sm" onClick={() => setEditandoLocal(true)}>
            <IconeLapis className="size-3.5" />
            Atualizar quantidades
          </Botao>
        </div>
      )}
      <ul className="space-y-2.5">
        {itens.map((it) => (
          <LinhaEstoque key={it.item} item={it} admin={admin} />
        ))}
      </ul>
      {algumEmFalta && aoIrParaPix && (
        <button
          type="button"
          onClick={aoIrParaPix}
          className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-mestrado/30 bg-mestrado-suave/60 px-3 py-2 text-xs font-semibold text-mestrado transition hover:brightness-95"
        >
          <IconePix className="size-3.5" />
          Item acabando? Contribua via Pix para repor
        </button>
      )}
      <p className="mt-3 text-xs text-suave">
        {admin ? "Toque no lápis para atualizar as quantidades (isso limpa avisos de falta)." : "Viu que acabou na sala? Toque em \"Avisar que acabou\" para sinalizar à coordenação."}
      </p>
    </div>
  );
}

function LinhaEstoque({ item, admin }: { item: ItemEstoque; admin: boolean }) {
  const { quantidade: q } = item;
  const alerta = situacaoEstoque(item);
  const detalhe = ehAgua(item.item) ? descreverAgua(q) : null;
  const avisar = useAvisarEstoque();
  const toast = useToast();

  const sinalizarFalta = async () => {
    try {
      await avisar.mutateAsync(item.item);
      toast(`Falta de ${item.item.toLowerCase()} sinalizada para a coordenação!`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível registrar o aviso.", "erro");
    }
  };

  return (
    <li className="rounded-2xl bg-surface-2/70 p-3">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-destaque shadow-cartao">
          <IconeItem nome={item.item} className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-sm font-medium">{item.item}</span>
            {alerta && <span className="rounded-full bg-perigo-suave px-2 py-0.5 text-[11px] font-medium text-perigo">{alerta}</span>}
          </div>
          {detalhe && <div className="text-xs text-texto/80">{detalhe}</div>}
          {item.observacao && <div className="truncate text-xs text-suave">{item.observacao}</div>}
          {item.avisoFalta && <div className="mt-0.5 text-[11px] font-medium text-perigo">{item.avisoFalta}</div>}
        </div>
        <span className={cx("text-2xl font-semibold tabular-nums tracking-tight", (q === 0 || item.avisoFalta) && "text-perigo")} aria-label={q === null ? "sem contagem" : `${q}`}>
          {q ?? "–"}
        </span>
      </div>
      {!admin && q !== 0 && !item.avisoFalta && (
        <div className="mt-2 flex justify-end border-t border-borda/70 pt-2">
          <button
            type="button"
            disabled={avisar.isPending}
            onClick={sinalizarFalta}
            aria-label={`Avisar que ${item.item} acabou`}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-perigo/30 bg-surface px-2.5 py-1 text-[11px] font-medium text-perigo transition hover:bg-perigo-suave disabled:opacity-50"
          >
            <span className="size-1.5 rounded-full bg-perigo" aria-hidden />
            Avisar que acabou
          </button>
        </div>
      )}
    </li>
  );
}

interface Rascunho extends ItemEstoque {
  chave: number;
}

let proximaChave = 0;
const rascunhoDe = (it: ItemEstoque): Rascunho => ({ ...it, chave: proximaChave++ });

/** Edição pelo admin: nome, quantidade (com − e +) e observação de cada item; salva a lista inteira. */
function EditorEstoque({ aoFechar }: { aoFechar: () => void }) {
  const { data: atuais = [] } = useEstoque();
  const salvar = useSalvarEstoque();
  const toast = useToast();
  const [linhas, setLinhas] = useState<Rascunho[]>(() => atuais.map(rascunhoDe));

  const mudar = (chave: number, parcial: Partial<ItemEstoque>) => setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...parcial } : l)));
  const remover = (chave: number) => setLinhas((ls) => ls.filter((l) => l.chave !== chave));
  const adicionar = () => setLinhas((ls) => [...ls, rascunhoDe({ item: "", quantidade: 0 })]);

  const enviar = async () => {
    try {
      const itens = validarEstoque(linhas.map(({ item, quantidade, observacao }) => ({ item, quantidade, observacao })));
      await salvar.mutateAsync(itens);
      toast("Atualizado: o que tem na sala");
      aoFechar();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível salvar.", "erro");
    }
  };

  const classeCampo =
    "h-9 w-full min-w-0 rounded-lg border border-borda bg-surface px-2.5 text-sm outline-none transition placeholder:text-suave/70 focus:border-destaque focus:ring-4 focus:ring-destaque/15";

  return (
    <div className="mt-3">
      <ul className="space-y-2.5">
        {linhas.map((l) => {
          const agua = ehAgua(l.item) ? descreverAgua(l.quantidade) : null;
          return (
            <li key={l.chave} className="space-y-2 rounded-2xl bg-surface-2/70 p-3">
              <div className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-destaque">
                  <IconeItem nome={l.item} className="size-4" />
                </span>
                <input
                  aria-label="Nome do item"
                  className={cx(classeCampo, "font-medium")}
                  placeholder="Ex.: Pacotes de café"
                  maxLength={MAX_NOME_ITEM}
                  value={l.item}
                  onChange={(e) => mudar(l.chave, { item: e.target.value })}
                />
                <button
                  type="button"
                  aria-label={`Remover ${l.item || "item"}`}
                  onClick={() => remover(l.chave)}
                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-suave transition hover:bg-perigo-suave hover:text-perigo"
                >
                  <IconeX className="size-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <Contador nome={l.item} valor={l.quantidade} aoMudar={(quantidade) => mudar(l.chave, { quantidade })} />
                <span className="min-w-0 text-xs text-suave">{agua ?? (l.quantidade === 0 ? "Acabou" : "")}</span>
              </div>
              <input
                aria-label={`Observação de ${l.item || "item"}`}
                className={cx(classeCampo, "h-8 text-xs")}
                placeholder="Observação (opcional)"
                maxLength={MAX_OBS_ITEM}
                value={l.observacao ?? ""}
                onChange={(e) => mudar(l.chave, { observacao: e.target.value })}
              />
            </li>
          );
        })}
      </ul>
      {linhas.length < MAX_ITENS_ESTOQUE && (
        <button
          type="button"
          onClick={adicionar}
          className="mt-2.5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-dashed border-borda-forte p-2.5 text-sm text-suave transition hover:bg-surface-2 hover:text-texto"
        >
          <IconeMais className="size-3.5" />
          Adicionar item
        </button>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Botao tamanho="sm" variante="fantasma" onClick={aoFechar} disabled={salvar.isPending}>
          Cancelar
        </Botao>
        <Botao tamanho="sm" variante="primario" carregando={salvar.isPending} onClick={enviar}>
          Salvar
        </Botao>
      </div>
    </div>
  );
}

function Contador({ nome, valor, aoMudar }: { nome: string; valor: number | null; aoMudar: (v: number | null) => void }) {
  const atual = valor ?? 0;
  const botao = "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-texto transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex shrink-0 items-center rounded-xl border border-borda bg-surface">
      <button type="button" aria-label={`Menos ${nome}`} className={botao} disabled={atual <= 0} onClick={() => aoMudar(Math.max(0, atual - 1))}>
        <IconeMenos className="size-3.5" />
      </button>
      <input
        aria-label={`Quantidade de ${nome || "item"}`}
        inputMode="numeric"
        className="h-8 w-10 bg-transparent text-center text-sm font-semibold tabular-nums outline-none"
        value={valor ?? ""}
        onChange={(e) => {
          const digitos = e.target.value.replace(/\D+/g, "");
          aoMudar(digitos === "" ? null : Math.min(MAX_QUANTIDADE, Number(digitos)));
        }}
      />
      <button type="button" aria-label={`Mais ${nome}`} className={botao} disabled={atual >= MAX_QUANTIDADE} onClick={() => aoMudar(atual + 1)}>
        <IconeMais className="size-3.5" />
      </button>
    </div>
  );
}

interface DetectorQrNativo {
  detect(fonte: HTMLImageElement): Promise<{ rawValue?: string }[]>;
}

/** Tenta extrair o payload EMVCo direto do PNG do QR code quando o navegador suporta BarcodeDetector. */
function useCodigoPix(imgRef: React.RefObject<HTMLImageElement | null>) {
  const [codigo, setCodigo] = useState<string>(PIX_COPIA_E_COLA.trim());

  const detectar = async () => {
    if (codigo || !imgRef.current || typeof window === "undefined") return;
    const Construtor = (window as unknown as { BarcodeDetector?: new (opcoes: { formats: string[] }) => DetectorQrNativo }).BarcodeDetector;
    if (!Construtor) return;
    try {
      const detector = new Construtor({ formats: ["qr_code"] });
      const achados = await detector.detect(imgRef.current);
      const valor = achados[0]?.rawValue?.trim();
      if (valor) setCodigo(valor);
    } catch {
      // navegador sem suporte a qr_code
    }
  };

  useEffect(() => {
    if (imgRef.current?.complete) void detectar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { codigo, aoCarregarImagem: () => void detectar() };
}

export function ConteudoPix({ tamanhoQr = "size-40" }: { tamanhoQr?: string }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const { codigo, aoCarregarImagem } = useCodigoPix(imgRef);
  const [copiado, setCopiado] = useState(false);
  const toast = useToast();

  const copiar = async () => {
    if (!codigo) return;
    let sucesso = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(codigo);
        sucesso = true;
      }
    } catch {
      // tenta fallback abaixo
    }
    if (!sucesso) {
      try {
        const el = document.createElement("textarea");
        el.value = codigo;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        sucesso = document.execCommand("copy");
        document.body.removeChild(el);
      } catch {
        sucesso = false;
      }
    }
    if (sucesso) {
      setCopiado(true);
      toast("Código Pix copiado! Cole no app do seu banco.");
      setTimeout(() => setCopiado(false), 3000);
    } else {
      toast("Não foi possível copiar automaticamente.", "erro");
    }
  };

  return (
    <div className="mt-3 text-center">
      <div className="mx-auto w-fit rounded-2xl border border-borda bg-white p-3 shadow-sm">
        <img
          ref={imgRef}
          src={qrPix}
          onLoad={aoCarregarImagem}
          alt="QR code do Pix para contribuir com a sala"
          className={tamanhoQr}
        />
      </div>

      {codigo && (
        <div className="mx-auto mt-3 max-w-xs rounded-xl border border-borda bg-surface-2/70 px-3 py-1.5">
          <div className="text-[10px] font-medium uppercase tracking-wider text-suave">Pix Copia e Cola</div>
          <div className="mt-0.5 select-all truncate font-mono text-[11px] text-texto/85" title={codigo}>
            {codigo}
          </div>
        </div>
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
        {codigo && (
          <Botao tamanho="sm" variante="primario" onClick={copiar}>
            {copiado ? <IconeCheck className="size-3.5" /> : <IconeCopiar className="size-3.5" />}
            {copiado ? "Código copiado!" : "Copiar Pix Copia e Cola"}
          </Botao>
        )}
        <a
          href={qrPix}
          download="pix-compmat-space.png"
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-xl border border-borda bg-surface px-3 text-[13px] font-medium text-texto transition hover:border-borda-forte hover:bg-surface-2"
        >
          <IconeBaixarSimples className="size-3.5" />
          Salvar QR Code
        </a>
      </div>

      <p className="mt-2.5 text-xs font-medium text-texto">No celular, copie o Pix Copia e Cola — ou abra o app do seu banco em Pix → Ler QR code.</p>
      <p className="text-[11px] text-suave">Funciona em qualquer banco. A câmera do celular sozinha não paga.</p>
      <p className="mt-2.5 text-sm leading-relaxed text-suave">{TEXTO_PIX}</p>
    </div>
  );
}

function IconeLapis({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
      <path d="M13.5 6.5l4 4" />
    </svg>
  );
}

function IconeCopiar({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function IconeBaixarSimples({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 4v11m0 0-4-4m4 4 4-4M4 19h16" />
    </svg>
  );
}

export function IconePix({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3 21 12 12 21 3 12Z" />
      <path d="m8.5 12 3.5-3.5 3.5 3.5-3.5 3.5Z" />
    </svg>
  );
}

/** Ícone pelo nome do item: gota para água, xícara para café, caixa para o resto. */
export function IconeItem({ nome, className }: { nome: string; className?: string }) {
  const n = nome.toLowerCase();
  const props = { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, className, "aria-hidden": true };
  if (ehAgua(n))
    return (
      <svg {...props}>
        <path d="M12 3s-6 6.6-6 11a6 6 0 0 0 12 0c0-4.4-6-11-6-11z" />
        <path d="M9 14.5a3 3 0 0 0 3 3" />
      </svg>
    );
  if (/caf[ée]/.test(n))
    return (
      <svg {...props}>
        <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z" />
        <path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" />
        <path d="M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5" />
      </svg>
    );
  return (
    <svg {...props}>
      <path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z" />
      <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" />
    </svg>
  );
}
