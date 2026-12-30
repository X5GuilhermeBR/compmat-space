import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { NOME_SALA, NUMERO_SALA, SEMESTRE } from "../config/app";
import { mockRepositorio, modoDemonstracao } from "../data";
import type { Usuario } from "../domain/tipos";
import { CHAVES, useEstoque, useSair, useTodosUsuarios } from "../lib/consultas";
import { relogioSimulado } from "../lib/relogio";
import type { AbaDialogoSala } from "./DialogoSala";
import { IconePix, situacaoEstoque } from "./PainelSala";
import { Avatar, Botao, cx, IconeMais, Logo, useTema, type Tema } from "./ui";

export type SecaoApp = "mapa" | "calendario" | "anexos";

export function Cabecalho({
  usuario,
  secao,
  minhaBaia,
  aoMudarSecao,
  aoReservar,
  aoMinhas,
  aoAbrirSala,
  aoUsuarios,
  aoMural,
}: {
  usuario: Usuario;
  secao: SecaoApp;
  minhaBaia: number | null;
  aoMudarSecao: (s: SecaoApp) => void;
  aoReservar: () => void;
  aoMinhas: () => void;
  aoAbrirSala: (aba: AbaDialogoSala) => void;
  aoUsuarios: () => void;
  aoMural: () => void;
}) {
  const { data: itensEstoque = [] } = useEstoque();
  const temAlertaEstoque = itensEstoque.some((it) => situacaoEstoque(it) !== null);

  return (
    <header className="sticky top-0 z-30 border-b border-borda bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
        <button
          type="button"
          onClick={() => aoMudarSecao("mapa")}
          className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl text-left transition hover:opacity-85 sm:gap-3"
        >
          <Logo className="h-5 sm:h-6" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold leading-tight tracking-tight sm:text-[15px]">{NOME_SALA}</span>
              <span
                title="Versão de testes: ainda não é a versão oficial"
                className="shrink-0 rounded-md border border-[#F7A21B]/40 bg-[#F7A21B]/15 px-1.5 py-px text-[9px] font-bold leading-3.5 tracking-wider text-[var(--beta-texto)] sm:text-[10px] sm:leading-4"
              >
                BETA
              </span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-suave sm:text-xs">
              {NUMERO_SALA} · {SEMESTRE.rotulo}
            </div>
          </div>
        </button>

        <nav aria-label="Navegação principal" className="ml-2 hidden items-center gap-1 rounded-2xl border border-borda bg-surface p-1 md:flex">
          <BotaoNav ativo={secao === "mapa"} onClick={() => aoMudarSecao("mapa")}>
            Mapa
          </BotaoNav>
          <BotaoNav ativo={secao === "calendario"} onClick={() => aoMudarSecao("calendario")}>
            Calendário
          </BotaoNav>
          <BotaoNav ativo={secao === "anexos"} onClick={() => aoMudarSecao("anexos")}>
            Anexos
          </BotaoNav>
          <button
            type="button"
            onClick={() => aoAbrirSala("pix")}
            className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-medium text-suave transition hover:bg-surface-2 hover:text-texto"
          >
            <IconePix className="size-3.5 text-mestrado" />
            Sala & Pix
            {temAlertaEstoque && <span aria-hidden title="Item acabando na sala" className="size-1.5 rounded-full bg-perigo" />}
          </button>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden md:block">
            <Botao variante="fantasma" onClick={aoMinhas}>
              Minhas reservas
              {minhaBaia !== null && (
                <span className="rounded-full bg-destaque-suave px-2 py-0.5 text-[11px] font-semibold text-destaque tabular-nums">
                  Mesa {minhaBaia}
                </span>
              )}
            </Botao>
          </div>
          <button
            type="button"
            onClick={() => aoMudarSecao(secao === "calendario" ? "mapa" : "calendario")}
            aria-label="Calendário acadêmico"
            aria-pressed={secao === "calendario"}
            title="Calendário acadêmico"
            className={cx(
              "grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border transition active:scale-95 md:hidden",
              secao === "calendario"
                ? "border-destaque/40 bg-destaque-suave text-destaque"
                : "border-borda bg-surface text-texto hover:bg-surface-2",
            )}
          >
            <IconeCalendarioAcademico className="size-4.5" />
          </button>
          <Botao
            variante="primario"
            onClick={aoReservar}
            aria-label="Reservar mesa"
            className="size-9 px-0 sm:h-10 sm:w-auto sm:px-4"
          >
            <IconeMais />
            <span className="hidden sm:inline">Reservar mesa</span>
          </Botao>
          <MenuUsuario
            usuario={usuario}
            aoMinhas={aoMinhas}
            aoCalendario={() => aoMudarSecao("calendario")}
            aoDocumentos={() => aoMudarSecao("anexos")}
            aoAbrirSala={aoAbrirSala}
            aoUsuarios={aoUsuarios}
            aoMural={aoMural}
          />
        </div>
      </div>
    </header>
  );
}

function BotaoNav({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-current={ativo ? "page" : undefined}
      onClick={onClick}
      className={cx(
        "relative z-0 cursor-pointer rounded-xl px-3 py-1.5 text-[13px] font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-destaque/45",
        ativo ? "text-destaque" : "text-suave hover:bg-surface-2/70 hover:text-texto",
      )}
    >
      {ativo && (
        <motion.span
          layoutId="aba-cabecalho"
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-0 -z-10 rounded-xl bg-destaque-suave"
        />
      )}
      {children}
    </button>
  );
}

/** Barra inferior fixa para celulares (< 768px): acesso direto a Mapa, Minhas reservas, Pix/Sala e Anexos. */
export function BarraNavegacaoMobile({
  secao,
  minhaBaia,
  aoMudarSecao,
  aoMinhas,
  aoAbrirSala,
}: {
  secao: SecaoApp;
  minhaBaia: number | null;
  aoMudarSecao: (s: SecaoApp) => void;
  aoMinhas: () => void;
  aoAbrirSala: (aba: AbaDialogoSala) => void;
}) {
  const { data: itensEstoque = [] } = useEstoque();
  const temAlertaEstoque = itensEstoque.some((it) => situacaoEstoque(it) !== null);

  return (
    <nav
      aria-label="Navegação rápida"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-borda bg-surface/92 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 gap-0.5 py-1">
        <ItemBarraMobile ativo={secao === "mapa"} rotulo="Mapa" onClick={() => aoMudarSecao("mapa")}>
          <IconeMapaMobile className="size-4" />
        </ItemBarraMobile>
        <ItemBarraMobile ativo={secao === "calendario"} rotulo="Calendário" onClick={() => aoMudarSecao("calendario")}>
          <IconeCalendarioAcademico className="size-4" />
        </ItemBarraMobile>
        <ItemBarraMobile
          ativo={false}
          rotulo={minhaBaia ? `Mesa ${minhaBaia}` : "Reservas"}
          destaquePonto={minhaBaia !== null}
          onClick={aoMinhas}
        >
          <IconeReservaMesaMobile className="size-4" />
        </ItemBarraMobile>
        <ItemBarraMobile
          ativo={false}
          rotulo="Sala & Pix"
          alerta={temAlertaEstoque}
          onClick={() => aoAbrirSala("pix")}
        >
          <IconePix className="size-4 text-mestrado" />
        </ItemBarraMobile>
        <ItemBarraMobile ativo={secao === "anexos"} rotulo="Anexos" onClick={() => aoMudarSecao("anexos")}>
          <IconeAnexoMobile className="size-4" />
        </ItemBarraMobile>
      </div>
    </nav>
  );
}

function ItemBarraMobile({
  ativo,
  rotulo,
  alerta,
  destaquePonto,
  onClick,
  children,
}: {
  ativo: boolean;
  rotulo: string;
  alerta?: boolean;
  destaquePonto?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={ativo ? "page" : undefined}
      onClick={onClick}
      className={cx(
        "relative flex min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-medium transition active:scale-95",
        ativo ? "bg-destaque-suave/70 text-destaque" : "text-suave hover:text-texto",
      )}
    >
      <span className="relative">
        {children}
        {alerta && <span aria-hidden className="absolute -right-1 -top-0.5 size-2 rounded-full bg-perigo ring-2 ring-surface" />}
        {!alerta && destaquePonto && <span aria-hidden className="absolute -right-1 -top-0.5 size-2 rounded-full bg-destaque ring-2 ring-surface" />}
      </span>
      <span className="truncate">{rotulo}</span>
    </button>
  );
}

function MenuUsuario({
  usuario,
  aoMinhas,
  aoCalendario,
  aoDocumentos,
  aoAbrirSala,
  aoUsuarios,
  aoMural,
}: {
  usuario: Usuario;
  aoMinhas: () => void;
  aoCalendario: () => void;
  aoDocumentos: () => void;
  aoAbrirSala: (aba: AbaDialogoSala) => void;
  aoUsuarios: () => void;
  aoMural: () => void;
}) {
  // admins veem quantas pessoas esperam liberação (bolinha na foto e no item do menu)
  const todos = useTodosUsuarios(usuario.admin);
  const pendentes = (todos.data ?? []).filter((u) => !u.habilitado).length;
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const sair = useSair();
  const cliente = useQueryClient();
  const { tema, definirTema } = useTema();

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        botaoRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  const simular = (valor: string | null) => {
    const p = new URLSearchParams(window.location.search);
    p.delete("data");
    p.delete("turno");
    p.delete("secao");
    p.delete("doc");
    if (valor) p.set("agora", valor);
    else p.delete("agora");
    window.location.search = p.toString();
  };

  const opcoesTema: { valor: Tema; rotulo: string }[] = [
    { valor: "sistema", rotulo: "Auto" },
    { valor: "claro", rotulo: "Claro" },
    { valor: "escuro", rotulo: "Escuro" },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        ref={botaoRef}
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-label="Conta"
        aria-expanded={aberto}
        aria-haspopup="menu"
        className="relative cursor-pointer rounded-full ring-offset-2 ring-offset-bg transition hover:ring-2 hover:ring-borda-forte"
      >
        <Avatar nome={usuario.nome} foto={usuario.foto} />
        {pendentes > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-destaque text-[9px] font-bold text-white ring-2 ring-bg" aria-label={`${pendentes} pendentes`}>
            {pendentes}
          </span>
        )}
      </button>
      <AnimatePresence>
        {aberto && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 w-72 origin-top-right rounded-2xl border border-borda bg-surface p-2 shadow-cartao"
          >
            <div className="flex items-center gap-3 px-3 py-2.5">
              <Avatar nome={usuario.nome} foto={usuario.foto} />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{usuario.nome}</div>
                <div className="truncate text-xs text-suave">{usuario.email}</div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 px-3 pb-2">
              <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-medium", usuario.admin ? "bg-doutorado-suave text-doutorado" : "bg-mestrado-suave text-mestrado")}>
                {usuario.admin ? "Administrador" : "Discente"}
              </span>
            </div>

            <div className="mx-2 mb-1.5 flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-2.5 py-1.5">
              <span className="text-xs font-medium text-suave">Tema</span>
              <div className="flex gap-1" role="radiogroup" aria-label="Tema de cores">
                {opcoesTema.map((o) => (
                  <button
                    key={o.valor}
                    type="button"
                    role="radio"
                    aria-checked={tema === o.valor}
                    onClick={() => definirTema(o.valor)}
                    className={cx(
                      "cursor-pointer rounded-lg px-2 py-0.5 text-xs font-medium transition",
                      tema === o.valor ? "bg-surface text-texto shadow-sm ring-1 ring-borda" : "text-suave hover:text-texto",
                    )}
                  >
                    {o.rotulo}
                  </button>
                ))}
              </div>
            </div>

            <div className="my-1 h-px bg-borda" />
            <ItemMenu
              onClick={() => {
                setAberto(false);
                aoMinhas();
              }}
            >
              Minhas reservas
            </ItemMenu>
            <ItemMenu
              onClick={() => {
                setAberto(false);
                aoAbrirSala("pix");
              }}
            >
              <span className="flex items-center justify-between gap-2">
                <span>Contribuir com Pix</span>
                <IconePix className="size-3.5 text-mestrado" />
              </span>
            </ItemMenu>
            <ItemMenu
              onClick={() => {
                setAberto(false);
                aoAbrirSala("regras");
              }}
            >
              Sobre a sala e regras
            </ItemMenu>
            <ItemMenu
              onClick={() => {
                setAberto(false);
                aoCalendario();
              }}
            >
              Calendário acadêmico
            </ItemMenu>
            <ItemMenu
              onClick={() => {
                setAberto(false);
                aoDocumentos();
              }}
            >
              Anexos
            </ItemMenu>
            {usuario.admin && (
              <ItemMenu
                onClick={() => {
                  setAberto(false);
                  aoUsuarios();
                }}
              >
                <span className="flex items-center justify-between gap-2">
                  Gerenciar usuários
                  {pendentes > 0 && <span className="rounded-full bg-destaque px-1.5 py-px text-[11px] font-semibold text-white tabular-nums">{pendentes}</span>}
                </span>
              </ItemMenu>
            )}
            {usuario.admin && (
              <ItemMenu
                onClick={() => {
                  setAberto(false);
                  aoMural();
                }}
              >
                Mural de avisos
              </ItemMenu>
            )}
            {modoDemonstracao && (
              <>
                <div className="my-1 h-px bg-borda" />
                <div className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-suave">Demonstração</div>
                <ItemMenu onClick={() => simular("2027-03-16T14:32")}>Simular terça 16/03 às 14:32</ItemMenu>
                <ItemMenu onClick={() => simular("2027-03-16T23:10")}>Simular terça 16/03 às 23:10</ItemMenu>
                {relogioSimulado && <ItemMenu onClick={() => simular(null)}>Usar o horário real</ItemMenu>}
                <ItemMenu
                  onClick={() => {
                    mockRepositorio.restaurar();
                    cliente.invalidateQueries({ queryKey: CHAVES.ocupacao });
                    setAberto(false);
                  }}
                >
                  Restaurar dados fictícios
                </ItemMenu>
              </>
            )}
            <div className="my-1 h-px bg-borda" />
            <ItemMenu
              onClick={() => {
                setAberto(false);
                sair.mutate();
              }}
            >
              Sair
            </ItemMenu>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ItemMenu({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="block w-full cursor-pointer rounded-xl px-3 py-2 text-left text-sm transition hover:bg-surface-2">
      {children}
    </button>
  );
}

function IconeMapaMobile({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 10h7v10M14 4v6h7" />
    </svg>
  );
}

function IconeCalendarioAcademico({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="17" rx="2.5" />
      <path d="M8 2v4M16 2v4M3 10h18" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" strokeWidth="2.4" />
    </svg>
  );
}

function IconeReservaMesaMobile({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 4h12a2 2 0 0 1 2 2v14l-8-4-8 4V6a2 2 0 0 1 2-2Z" />
      <path d="m9.5 10.5 1.8 1.8 3.5-3.6" />
    </svg>
  );
}

function IconeAnexoMobile({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
      <path d="M14 3v6h6M8 13h8M8 17h5" />
    </svg>
  );
}
