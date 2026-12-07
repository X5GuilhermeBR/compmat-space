import { motion } from "framer-motion";
import { useState, type ReactNode } from "react";
import qrPix from "../assets/pix-qrcode.png";
import { descreverAgua, ehAgua, emEstoque, MAX_ITENS_ESTOQUE, MAX_NOME_ITEM, MAX_OBS_ITEM, MAX_QUANTIDADE, validarEstoque } from "../domain/estoque";
import type { ItemEstoque, Usuario } from "../domain/tipos";
import { useEstoque, useSalvarEstoque } from "../lib/consultas";
import { Botao, cx, IconeMais, IconeMenos, IconeSeta, IconeX, useToast } from "./ui";

/** Pix da sala. O QR code é um arquivo fixo: para trocar, substitua src/assets/pix-qrcode.png. */
const TEXTO_PIX = "Contribua com o espaço. O valor arrecadado é revertido mensalmente para água, café e outras necessidades. Esse espaço também é seu.";

const PAGINAS = [
  { id: "ocupacao", titulo: "Ocupação" },
  { id: "estoque", titulo: "Na sala" },
  { id: "pix", titulo: "Contribua" },
] as const;

/** Cartão da lateral em carrossel: ocupação, o que tem na sala (água, café) e o Pix para contribuir. */
export function PainelSala({ usuario, ocupacao }: { usuario: Usuario; ocupacao: ReactNode }) {
  const [atual, setAtual] = useState(0);
  const [editando, setEditando] = useState(false);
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

      {editando ? (
        <EditorEstoque aoFechar={() => setEditando(false)} />
      ) : (
        <>
          {/* As páginas ficam sobrepostas na mesma célula: o cartão tem sempre a altura da maior e não pula ao trocar. */}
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
                animate={{ opacity: i === atual ? 1 : 0, x: i === atual ? 0 : i < atual ? -16 : 16 }}
                transition={{ duration: 0.22 }}
                className={cx("col-start-1 row-start-1 min-w-0", i !== atual && "pointer-events-none invisible")}
              >
                {p.id === "ocupacao" ? ocupacao : p.id === "estoque" ? <Estoque admin={usuario.admin} /> : <Pix />}
              </motion.div>
            ))}
          </motion.div>

          <div className="mt-4 flex justify-center gap-1.5">
            {PAGINAS.map((p, i) => (
              <button
                key={p.id}
                type="button"
                aria-label={p.titulo}
                aria-current={i === atual}
                onClick={() => setAtual(i)}
                className={cx("h-1.5 cursor-pointer rounded-full transition-all", i === atual ? "w-5 bg-destaque" : "w-1.5 bg-borda-forte hover:bg-suave")}
              />
            ))}
          </div>
        </>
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

function Estoque({ admin }: { admin: boolean }) {
  const { data: itens, isLoading, isError } = useEstoque();

  if (isLoading) return <div className="mt-3 space-y-2.5">{[0, 1].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-surface-2" />)}</div>;
  if (isError || !itens) return <p className="mt-3 text-sm text-suave">Não foi possível ver o que tem na sala agora.</p>;
  if (itens.length === 0) return <p className="mt-3 text-sm text-suave">{admin ? "Nada cadastrado. Toque no lápis para adicionar." : "A coordenação ainda não contou o que tem na sala."}</p>;

  return (
    <div className="mt-3">
      <ul className="space-y-2.5">
        {itens.map((it) => (
          <LinhaEstoque key={it.item} item={it} />
        ))}
      </ul>
      <p className="mt-3 text-xs text-suave">{admin ? "Toque no lápis para atualizar as quantidades." : "Quantidades atualizadas pela coordenação. Viu que acabou? Avise no grupo."}</p>
    </div>
  );
}

/** "Acabou" sem nada; "Acabando" quando sobra só um (na água, quando só resta o galão em uso). */
function situacao(item: ItemEstoque) {
  if (item.quantidade === null) return null;
  if (item.quantidade === 0) return "Acabou";
  if (ehAgua(item.item) ? emEstoque(item) === 0 : item.quantidade === 1) return "Acabando";
  return null;
}

function LinhaEstoque({ item }: { item: ItemEstoque }) {
  const { quantidade: q } = item;
  const alerta = situacao(item);
  const detalhe = ehAgua(item.item) ? descreverAgua(q) : null;
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-surface-2/70 p-3">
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
      </div>
      <span className={cx("text-2xl font-semibold tabular-nums tracking-tight", q === 0 && "text-perigo")} aria-label={q === null ? "sem contagem" : `${q}`}>
        {q ?? "–"}
      </span>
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

function Pix() {
  return (
    <div className="mt-3 text-center">
      <div className="mx-auto w-fit rounded-2xl border border-borda bg-white p-3">
        <img src={qrPix} alt="QR code do Pix para contribuir com a sala" className="size-40" />
      </div>
      <p className="mt-2 text-xs font-medium text-texto">Abra o app do seu banco, vá em Pix → Ler QR code e aponte para a imagem.</p>
      <p className="text-[11px] text-suave">Funciona em qualquer banco. A câmera do celular sozinha não paga.</p>
      <p className="mt-3 text-sm leading-relaxed text-suave">{TEXTO_PIX}</p>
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

/** Ícone pelo nome do item: gota para água, xícara para café, caixa para o resto. */
function IconeItem({ nome, className }: { nome: string; className?: string }) {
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
