import { descreverAgua, ehAgua, situacaoEstoque } from "../domain/estoque";
import type { ItemEstoque } from "../domain/tipos";
import type { AbaDialogoSala } from "./DialogoSala";
import { cx, IconeItem } from "./ui";

/** Faixa de acesso rápido que traz à tona os itens úteis da sala: estoque (água/café) e regulamento no mobile. */
export function FaixaDestaquesSala({
  itensEstoque,
  aoAbrirSala,
  aoAbrirAnexos,
}: {
  itensEstoque: ItemEstoque[];
  aoAbrirSala: (aba: AbaDialogoSala) => void;
  aoAbrirAnexos: () => void;
}) {
  const classeChip =
    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition sm:px-3 sm:py-1.5 sm:text-xs";

  return (
    <div className="-mx-3 flex items-center gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:gap-2 sm:px-0 [&::-webkit-scrollbar]:hidden">
      {itensEstoque.slice(0, 3).map((item) => {
        const alerta = situacaoEstoque(item);
        const resumo = ehAgua(item.item)
          ? (descreverAgua(item.quantidade) ?? `${item.quantidade ?? "–"}`)
          : item.quantidade !== null
            ? `${item.quantidade}`
            : "–";
        return (
          <button
            key={item.item}
            type="button"
            onClick={() => aoAbrirSala("estoque")}
            className={cx(
              classeChip,
              alerta
                ? "border-perigo/35 bg-perigo-suave/70 text-perigo hover:brightness-95"
                : "border-borda bg-surface text-texto hover:bg-surface-2",
            )}
          >
            <IconeItem nome={item.item} className="size-3.5 shrink-0" />
            <span>{item.item}:</span>
            <span className="font-semibold">{alerta ?? resumo}</span>
          </button>
        );
      })}

      <button
        type="button"
        onClick={aoAbrirAnexos}
        className={cx(
          classeChip,
          "border-borda bg-surface text-suave hover:bg-surface-2 hover:text-texto md:hidden",
        )}
      >
        <span>Regulamento (PDF)</span>
      </button>
    </div>
  );
}
