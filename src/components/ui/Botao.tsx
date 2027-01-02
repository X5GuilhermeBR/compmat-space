import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";
import { IconeGoogleAgenda, IconeMais, IconeMenos } from "./icones";

type Variante = "primario" | "secundario" | "fantasma" | "perigo";

const VARIANTES: Record<Variante, string> = {
  primario: "bg-destaque text-white hover:brightness-110 shadow-sm",
  secundario: "bg-surface text-texto border border-borda hover:border-borda-forte hover:bg-surface-2",
  fantasma: "text-suave hover:text-texto hover:bg-surface-2",
  perigo: "bg-perigo-suave text-perigo hover:brightness-95",
};

export function Botao({
  variante = "secundario",
  tamanho = "md",
  carregando,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  tamanho?: "sm" | "md";
  carregando?: boolean;
}) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || carregando}
      className={cx(
        "inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 sm:gap-2",
        tamanho === "sm"
          ? "h-8 px-2.5 text-xs sm:px-3 sm:text-[13px]"
          : "h-9 px-3.5 text-[13px] sm:h-10 sm:px-4 sm:text-sm",
        VARIANTES[variante],
        className,
      )}
    >
      {carregando && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent",
        className,
      )}
      aria-hidden
    />
  );
}

/** Link para criar o evento no Google Agenda, com cara de botão. */
export function BotaoAgenda({
  rotulo,
  href,
  className,
  remover = false,
  onClick,
}: {
  rotulo: string;
  href: string;
  className?: string;
  /** Troca o "+" por "−": o link leva para apagar o evento. */
  remover?: boolean;
  onClick?: () => void;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className={cx(
        "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-destaque/30 bg-destaque-suave px-3.5 text-sm font-semibold text-destaque transition hover:border-destaque/60 hover:brightness-95 active:scale-[0.98]",
        className,
      )}
    >
      <span className="flex items-center gap-1">
        {remover ? <IconeMenos className="size-4" /> : <IconeMais className="size-4" />}
        <IconeGoogleAgenda className="size-5" />
      </span>
      {rotulo}
    </a>
  );
}
