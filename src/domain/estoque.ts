import { ErroRegra } from "./regras";
import type { ItemEstoque } from "./tipos";

/** Limites da lista "Na sala". Iguais aos de apps-script/Code.gs. */
export const MAX_ITENS_ESTOQUE = 8;
export const MAX_NOME_ITEM = 40;
export const MAX_OBS_ITEM = 80;
export const MAX_QUANTIDADE = 999;

/** Água fica num galão no bebedouro: um está sempre em uso e o resto é estoque. */
export function ehAgua(item: string) {
  return /[áa]gua|gal[ãa]o/i.test(item);
}

/** "1 em uso + 4 em estoque" para a água; null para os outros itens ou sem contagem. */
export function descreverAgua(quantidade: number | null): string | null {
  if (quantidade === null || quantidade === 0) return null;
  const estoque = quantidade - 1;
  return `1 em uso + ${estoque === 0 ? "nenhum" : estoque} em estoque`;
}

/** Quanto sobra fora de uso: para a água desconta o galão do bebedouro. */
export function emEstoque(item: ItemEstoque) {
  if (item.quantidade === null) return null;
  return ehAgua(item.item) ? Math.max(0, item.quantidade - 1) : item.quantidade;
}

/** Confere a lista inteira que o admin vai salvar. Igual a validarEstoque em Code.gs. */
export function validarEstoque(itens: ItemEstoque[]): ItemEstoque[] {
  if (itens.length > MAX_ITENS_ESTOQUE)
    throw new ErroRegra("dados-invalidos", `No máximo ${MAX_ITENS_ESTOQUE} itens.`);
  const vistos = new Set<string>();
  return itens.map((bruto) => {
    const item = bruto.item.trim();
    const observacao = (bruto.observacao ?? "").trim();
    const q = bruto.quantidade;
    if (!item) throw new ErroRegra("dados-invalidos", "Dê um nome a cada item.");
    if (item.length > MAX_NOME_ITEM)
      throw new ErroRegra(
        "dados-invalidos",
        `O nome do item pode ter no máximo ${MAX_NOME_ITEM} caracteres.`,
      );
    if (observacao.length > MAX_OBS_ITEM)
      throw new ErroRegra(
        "dados-invalidos",
        `A observação pode ter no máximo ${MAX_OBS_ITEM} caracteres.`,
      );
    if (q !== null && (!Number.isInteger(q) || q < 0 || q > MAX_QUANTIDADE))
      throw new ErroRegra("dados-invalidos", `Quantidade de "${item}" inválida.`);
    if (vistos.has(item.toLowerCase()))
      throw new ErroRegra("dados-invalidos", `"${item}" aparece duas vezes.`);
    vistos.add(item.toLowerCase());
    return { item, quantidade: q, ...(observacao ? { observacao } : {}) };
  });
}

/** "Acabou" sem nada; "Em falta" quando sinalizado por um discente; "Acabando" quando sobra só um. */
export function situacaoEstoque(item: ItemEstoque): "Acabou" | "Acabando" | "Em falta" | null {
  if (item.quantidade === 0) return "Acabou";
  if (item.avisoFalta) return "Em falta";
  if (item.quantidade === null) return null;
  if (ehAgua(item.item) ? emEstoque(item) === 0 : item.quantidade === 1) return "Acabando";
  return null;
}
