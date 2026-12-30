import { AnimatePresence, motion } from "framer-motion";
import { Component, createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ErrorInfo, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type Tema = "sistema" | "claro" | "escuro";
const CHAVE_TEMA = "compmat:tema";

export function lerTemaSalvo(): Tema {
  if (typeof window === "undefined") return "sistema";
  try {
    const salvo = window.localStorage.getItem(CHAVE_TEMA);
    return salvo === "claro" || salvo === "escuro" ? salvo : "sistema";
  } catch {
    return "sistema";
  }
}

export function aplicarTemaDom(tema: Tema) {
  if (typeof document === "undefined") return;
  const raiz = document.documentElement;
  if (tema === "claro" || tema === "escuro") raiz.dataset.tema = tema;
  else delete raiz.dataset.tema;
}

export function useTema() {
  const [tema, setTemaEstado] = useState<Tema>(lerTemaSalvo);

  useEffect(() => {
    aplicarTemaDom(tema);
  }, [tema]);

  const definirTema = useCallback((novo: Tema) => {
    setTemaEstado(novo);
    aplicarTemaDom(novo);
    try {
      if (novo === "sistema") window.localStorage.removeItem(CHAVE_TEMA);
      else window.localStorage.setItem(CHAVE_TEMA, novo);
    } catch {
      // ignora bloqueio de storage
    }
  }, []);

  return { tema, definirTema };
}

export class ErrorBoundary extends Component<{ children: ReactNode }, { erro: Error | null }> {
  state: { erro: Error | null } = { erro: null };

  static getDerivedStateFromError(erro: Error) {
    return { erro };
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    console.error("Erro inesperado na interface:", erro, info);
  }

  render() {
    if (this.state.erro) {
      return (
        <main className="grid min-h-dvh place-items-center px-4">
          <div className="w-full max-w-md rounded-3xl border border-borda bg-surface p-8 text-center shadow-cartao">
            <Logo className="mx-auto h-9" />
            <h1 className="mt-5 text-lg font-semibold tracking-tight">Algo deu errado ao exibir a página</h1>
            <p className="mt-2 text-sm text-suave">{this.state.erro.message || "Ocorreu um erro inesperado."}</p>
            <div className="mt-6 flex justify-center gap-2">
              <Botao variante="primario" onClick={() => window.location.reload()}>
                Recarregar página
              </Botao>
            </div>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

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
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tamanho?: "sm" | "md"; carregando?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={disabled || carregando}
      className={cx(
        "inline-flex shrink-0 cursor-pointer select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 sm:gap-2",
        tamanho === "sm" ? "h-8 px-2.5 text-xs sm:px-3 sm:text-[13px]" : "h-9 px-3.5 text-[13px] sm:h-10 sm:px-4 sm:text-sm",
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
  return <span className={cx("inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)} aria-hidden />;
}

/** Acompanha uma media query (ex.: "(max-width: 767px)"). */
export function useMidia(consulta: string) {
  const [casa, setCasa] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(consulta).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(consulta);
    if (!mq) return;
    const ouvir = () => setCasa(mq.matches);
    ouvir();
    mq.addEventListener("change", ouvir);
    return () => mq.removeEventListener("change", ouvir);
  }, [consulta]);
  return casa;
}

export const useEhCelular = () => useMidia("(max-width: 639px)");

/** Telefones: abaixo de 768px a planta vira botão e as baias aparecem em carrossel. */
export const useTelaEstreita = () => useMidia("(max-width: 767px)");

/** Diálogo central no desktop e bottom sheet no celular; `lado="direita"` vira painel lateral. */
export function Dialogo({
  aberto,
  aoFechar,
  titulo,
  subtitulo,
  lado = "centro",
  largura = "max-w-lg",
  children,
  rodape,
}: {
  aberto: boolean;
  aoFechar: () => void;
  titulo: ReactNode;
  subtitulo?: ReactNode;
  lado?: "centro" | "direita";
  largura?: string;
  children: ReactNode;
  rodape?: ReactNode;
}) {
  const celular = useEhCelular();
  const folha = celular;
  const direita = !celular && lado === "direita";
  const idTitulo = useId();
  const painelRef = useRef<HTMLDivElement>(null);
  const aoFecharRef = useRef(aoFechar);
  aoFecharRef.current = aoFechar;

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const raf = requestAnimationFrame(() => {
      if (painelRef.current && !painelRef.current.contains(document.activeElement)) {
        painelRef.current.focus();
      }
    });

    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        aoFecharRef.current();
        return;
      }
      if (e.key === "Tab" && painelRef.current) {
        const focaveis = Array.from(
          painelRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focaveis.length === 0) {
          e.preventDefault();
          return;
        }
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === primeiro || document.activeElement === painelRef.current) {
            e.preventDefault();
            ultimo.focus();
          }
        } else if (document.activeElement === ultimo) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    };

    window.addEventListener("keydown", tecla);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
      anterior?.focus?.();
    };
  }, [aberto]);

  const animacao = folha
    ? { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } }
    : direita
      ? { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } }
      : { initial: { opacity: 0, y: 16, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 8, scale: 0.98 } };

  return createPortal(
    <AnimatePresence>
      {aberto && (
        <div className={cx("fixed inset-0 z-50 flex", folha ? "items-end" : direita ? "justify-end" : "items-center justify-center p-4")}>
          <motion.div
            className="absolute inset-0 bg-black/30 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={aoFechar}
          />
          <motion.div
            ref={painelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={idTitulo}
            {...animacao}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
            className={cx(
              "relative flex flex-col bg-surface shadow-2xl outline-none",
              folha && "max-h-[92dvh] w-full rounded-t-3xl pb-[env(safe-area-inset-bottom)]",
              direita && "h-full w-full max-w-md border-l border-borda",
              !folha && !direita && cx("max-h-[90dvh] w-full rounded-3xl border border-borda", largura),
            )}
          >
            {folha && <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-borda-forte" />}
            <div className="flex items-start justify-between gap-3 px-4 pb-2.5 pt-4 sm:gap-4 sm:px-6 sm:pb-3 sm:pt-5">
              <div className="min-w-0">
                <h2 id={idTitulo} className="text-base font-semibold tracking-tight sm:text-lg">{titulo}</h2>
                {subtitulo && <div className="mt-0.5 text-xs text-suave sm:text-sm">{subtitulo}</div>}
              </div>
              <button
                type="button"
                onClick={aoFechar}
                aria-label="Fechar"
                className="-mr-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-suave transition hover:bg-surface-2 hover:text-texto sm:-mr-2 sm:size-9"
              >
                <IconeX />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 sm:px-6 sm:pb-6">{children}</div>
            {rodape && <div className="border-t border-borda px-4 py-3 sm:px-6 sm:py-4">{rodape}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/** Link extra no aviso, como "Google Agenda". */
export interface AcaoToast {
  rotulo: string;
  href: string;
}

interface Toast {
  id: number;
  texto: string;
  tipo: "sucesso" | "erro";
  acoes?: AcaoToast[];
}

const ToastContexto = createContext<(texto: string, tipo?: Toast["tipo"], acoes?: AcaoToast[]) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const remover = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const mostrar = useCallback((texto: string, tipo: Toast["tipo"] = "sucesso", acoes?: AcaoToast[]) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, texto, tipo, acoes }]);
  }, []);
  return (
    <ToastContexto.Provider value={mostrar}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-4" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <ItemToast key={t.id} toast={t} aoFechar={() => remover(t.id)} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContexto.Provider>
  );
}

function ItemToast({ toast: t, aoFechar }: { toast: Toast; aoFechar: () => void }) {
  const [pausado, setPausado] = useState(false);

  useEffect(() => {
    if (pausado) return;
    const timer = setTimeout(aoFechar, t.acoes?.length ? 10000 : 4500);
    return () => clearTimeout(timer);
  }, [pausado, aoFechar, t.acoes?.length]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className="pointer-events-auto max-w-md rounded-2xl border border-borda bg-surface px-4 py-3 text-sm font-medium shadow-cartao"
    >
      <div className="flex items-center gap-2.5">
        <span className={cx("grid size-5 shrink-0 place-items-center rounded-full text-white", t.tipo === "sucesso" ? "bg-mestrado" : "bg-perigo")}>
          {t.tipo === "sucesso" ? <IconeCheck className="size-3" /> : "!"}
        </span>
        <span className="flex-1">{t.texto}</span>
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar aviso"
          className="-mr-1.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-suave transition hover:bg-surface-2 hover:text-texto"
        >
          <IconeX className="size-3" />
        </button>
      </div>
      {t.acoes?.length ? (
        <div className="mt-2.5 flex flex-wrap gap-2 pl-7">
          {t.acoes.map((a) => (
            <BotaoAgenda key={a.href} rotulo={a.rotulo} href={a.href} className="h-9 text-xs" />
          ))}
        </div>
      ) : null}
    </motion.div>
  );
}

export const useToast = () => useContext(ToastContexto);

export function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  id: _id,
  className,
}: {
  opcoes: { valor: T; rotulo: ReactNode; detalhe?: ReactNode }[];
  valor: T;
  aoMudar: (v: T) => void;
  id: string;
  className?: string;
}) {
  const indiceAtivo = opcoes.findIndex((o) => o.valor === valor);

  return (
    <div
      role="radiogroup"
      className={cx("relative grid rounded-2xl bg-surface-2 p-1", className)}
      style={{ gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))` }}
    >
      {indiceAtivo >= 0 && (
        <motion.span
          aria-hidden
          initial={false}
          animate={{ x: `${indiceAtivo * 100}%`, opacity: 1 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          style={{ width: `calc((100% - 0.5rem) / ${opcoes.length})` }}
          className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-xl bg-surface shadow-sm ring-1 ring-borda"
        />
      )}
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => aoMudar(o.valor)}
            className={cx(
              "relative z-10 cursor-pointer rounded-xl px-2 py-1.5 text-xs font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-destaque/45 sm:px-3 sm:py-2 sm:text-sm",
              ativo ? "text-texto" : "text-suave hover:text-texto",
            )}
          >
            <span className="block truncate leading-tight">{o.rotulo}</span>
            {o.detalhe && <span className="block truncate text-[10px] font-normal leading-tight text-suave sm:text-[11px]">{o.detalhe}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Interruptor liga/desliga (role="switch"). */
export function Interruptor({
  ligado,
  aoMudar,
  rotulo,
  desabilitado,
}: {
  ligado: boolean;
  aoMudar: (v: boolean) => void;
  /** Lido por leitores de tela, ex.: "Acesso de Ana Souza". */
  rotulo: string;
  desabilitado?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      disabled={desabilitado}
      onClick={() => aoMudar(!ligado)}
      className={cx(
        "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        ligado ? "bg-mestrado" : "bg-borda-forte",
      )}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 600, damping: 35 }}
        className={cx("size-6 rounded-full bg-white shadow-sm", ligado ? "ml-auto" : "ml-0")}
      />
    </button>
  );
}

export function Campo({ rotulo, dica, erro, children, opcional }: { rotulo: string; dica?: ReactNode; erro?: string; children: ReactNode; opcional?: boolean }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline gap-1.5 text-sm font-medium">
        {rotulo}
        {opcional && <span className="text-xs font-normal text-suave">opcional</span>}
      </span>
      {children}
      {erro ? <span className="mt-1 block text-xs text-perigo">{erro}</span> : dica && <span className="mt-1 block text-xs text-suave">{dica}</span>}
    </label>
  );
}

export const classeInput =
  "h-10 sm:h-11 w-full rounded-xl border border-borda bg-surface px-3 sm:px-3.5 text-base sm:text-sm outline-none transition placeholder:text-suave/70 focus:border-destaque focus:ring-4 focus:ring-destaque/15";

/** Foto da conta Google quando houver (e carregar); senão, as iniciais na cor do nível. */
export function Avatar({
  nome,
  foto,
  cor = "destaque",
  tamanho = "md",
}: {
  nome: string;
  foto?: string;
  cor?: "destaque" | "mestrado" | "doutorado" | "ocupado" | "livre";
  tamanho?: "sm" | "md" | "lg";
}) {
  const [falhou, setFalhou] = useState(false);
  useEffect(() => setFalhou(false), [foto]);
  const iniciais = nome
    .split(/\s+/)
    .filter((p) => !/^(da|de|do|das|dos|e)$/i.test(p))
    .map((p) => p[0])
    .filter(Boolean);
  const texto = ((iniciais[0] ?? "") + (iniciais.length > 1 ? iniciais[iniciais.length - 1] : "")).toUpperCase();
  const cores = {
    destaque: "bg-destaque-suave text-destaque",
    mestrado: "bg-mestrado-suave text-mestrado",
    doutorado: "bg-doutorado-suave text-doutorado",
    ocupado: "bg-surface/80 text-ocupado ring-1 ring-ocupado-borda/60",
    livre: "bg-livre-suave text-livre",
  };
  const tamanhos = { sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-12 text-sm" };
  const aneis = {
    destaque: "ring-destaque/40",
    mestrado: "ring-mestrado",
    doutorado: "ring-doutorado",
    ocupado: "ring-ocupado-borda",
    livre: "ring-livre-borda",
  };
  if (foto && !falhou) {
    return (
      <img
        src={foto}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFalhou(true)}
        className={cx("shrink-0 rounded-full object-cover ring-2", aneis[cor], tamanhos[tamanho])}
      />
    );
  }
  return <span className={cx("grid shrink-0 place-items-center rounded-full font-semibold", cores[cor], tamanhos[tamanho])}>{texto}</span>;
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

/** Ícone no estilo do Google Agenda (calendário com o "31"). */
export function IconeGoogleAgenda({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <rect x="2.5" y="3.5" width="19" height="18" rx="3" fill="#fff" stroke="#4285F4" strokeWidth="1.5" />
      <path d="M2.5 6.5a3 3 0 0 1 3-3h13a3 3 0 0 1 3 3V9h-19z" fill="#4285F4" />
      <text x="12" y="18.6" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#1A73E8" fontFamily="Inter, Arial, sans-serif">31</text>
    </svg>
  );
}

export function IconeX({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}>
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  );
}

export function IconeCheck({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4.5 10.5l3.5 3.5 7.5-8" />
    </svg>
  );
}

export function IconeSeta({ direcao, className = "size-4" }: { direcao: "esquerda" | "direita"; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={direcao === "esquerda" ? "M12 5l-5 5 5 5" : "M8 5l5 5-5 5"} />
    </svg>
  );
}

export function IconeBusca({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}>
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13 13l3.5 3.5" />
    </svg>
  );
}

export function IconeMenos({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className} aria-hidden>
      <path d="M4 10h12" />
    </svg>
  );
}

export function IconeMais({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className}>
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  );
}

export function IconeGoogle({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Laranja do símbolo do COMPMAT. */
export const LARANJA_COMPMAT = "#F7A21B";

/** Símbolo do COMPMAT (o "<ʃ>" laranja), com fundo transparente. Defina a altura; a largura acompanha. */
export function Logo({ className = "h-7" }: { className?: string }) {
  return (
    <svg viewBox="24 61 152 77" className={cx("w-auto shrink-0", className)} role="img" aria-label="COMPMAT">
      <g fill="none" stroke={LARANJA_COMPMAT} strokeWidth="11" strokeLinejoin="round" strokeLinecap="round">
        <path d="M84 67 H74 L30 99.5 L74 132 H76" />
        <path d="M124 67 H126 L170 99.5 L126 132 H116" />
        <path d="M110 67 C103.5 67 101.2 72 100.9 81 L99.1 118 C98.8 127 96.5 132 90 132" />
      </g>
    </svg>
  );
}
