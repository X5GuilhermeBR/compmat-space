import { useState } from "react";
import {
  descreverAgua,
  ehAgua,
  MAX_ITENS_ESTOQUE,
  MAX_NOME_ITEM,
  MAX_OBS_ITEM,
  MAX_QUANTIDADE,
  situacaoEstoque,
  validarEstoque,
} from "../domain/estoque";
import type { ItemEstoque } from "../domain/tipos";
import { useAvisarEstoque, useEstoque, useSalvarEstoque } from "../lib/consultas";
import {
  Botao,
  cx,
  IconeItem,
  IconeLapis,
  IconeMais,
  IconeMenos,
  IconePix,
  IconeX,
  useToast,
} from "./ui";

/** O que tem na sala (água, café...), com aviso de falta pelos discentes e edição inline pelo admin. */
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

  if (isLoading)
    return (
      <div className="mt-3 space-y-2.5">
        {[0, 1].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-surface-2" />
        ))}
      </div>
    );
  if (isError || !itens)
    return <p className="mt-3 text-sm text-suave">Não foi possível ver o que tem na sala agora.</p>;
  if (itens.length === 0) {
    return (
      <div className="mt-3 space-y-3">
        <p className="text-sm text-suave">
          {admin
            ? "Nada cadastrado. Toque no lápis para adicionar."
            : "A coordenação ainda não contou o que tem na sala."}
        </p>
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
        {admin
          ? "Toque no lápis para atualizar as quantidades (isso limpa avisos de falta)."
          : 'Viu que acabou na sala? Toque em "Avisar que acabou" para sinalizar à coordenação.'}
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
            {alerta && (
              <span className="rounded-full bg-perigo-suave px-2 py-0.5 text-[11px] font-medium text-perigo">
                {alerta}
              </span>
            )}
          </div>
          {detalhe && <div className="text-xs text-texto/80">{detalhe}</div>}
          {item.observacao && <div className="truncate text-xs text-suave">{item.observacao}</div>}
          {item.avisoFalta && (
            <div className="mt-0.5 text-[11px] font-medium text-perigo">{item.avisoFalta}</div>
          )}
        </div>
        <span
          className={cx(
            "text-2xl font-semibold tabular-nums tracking-tight",
            (q === 0 || item.avisoFalta) && "text-perigo",
          )}
          aria-label={q === null ? "sem contagem" : `${q}`}
        >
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

  const mudar = (chave: number, parcial: Partial<ItemEstoque>) =>
    setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...parcial } : l)));
  const remover = (chave: number) => setLinhas((ls) => ls.filter((l) => l.chave !== chave));
  const adicionar = () => setLinhas((ls) => [...ls, rascunhoDe({ item: "", quantidade: 0 })]);

  const enviar = async () => {
    try {
      const itens = validarEstoque(
        linhas.map(({ item, quantidade, observacao }) => ({ item, quantidade, observacao })),
      );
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
                <Contador
                  nome={l.item}
                  valor={l.quantidade}
                  aoMudar={(quantidade) => mudar(l.chave, { quantidade })}
                />
                <span className="min-w-0 text-xs text-suave">
                  {agua ?? (l.quantidade === 0 ? "Acabou" : "")}
                </span>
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

function Contador({
  nome,
  valor,
  aoMudar,
}: {
  nome: string;
  valor: number | null;
  aoMudar: (v: number | null) => void;
}) {
  const atual = valor ?? 0;
  const botao =
    "grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-texto transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex shrink-0 items-center rounded-xl border border-borda bg-surface">
      <button
        type="button"
        aria-label={`Menos ${nome}`}
        className={botao}
        disabled={atual <= 0}
        onClick={() => aoMudar(Math.max(0, atual - 1))}
      >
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
      <button
        type="button"
        aria-label={`Mais ${nome}`}
        className={botao}
        disabled={atual >= MAX_QUANTIDADE}
        onClick={() => aoMudar(atual + 1)}
      >
        <IconeMais className="size-3.5" />
      </button>
    </div>
  );
}
