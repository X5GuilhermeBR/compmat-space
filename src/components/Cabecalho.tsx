import { useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import { useEffect, useRef, useState } from "react"
import { NOME_SALA, NUMERO_SALA, SEMESTRE } from "../config/app"
import { mockRepositorio, modoDemonstracao } from "../data"
import type { Usuario } from "../domain/tipos"
import { CHAVES, useSair, useTodosUsuarios } from "../lib/consultas"
import { relogioSimulado } from "../lib/relogio"
import type { AbaDialogoSala } from "./DialogoSala"
import { IconePix } from "./PainelSala"
import { Avatar, Botao, cx, Logo, useTema, type Tema } from "./ui"

export type SecaoApp = "mapa" | "inscricao" | "calendario" | "anexos" | "convivencia"

export function Cabecalho({
  usuario,
  secao,
  aoMudarSecao,
  aoAbrirSala,
  aoUsuarios,
  aoMural,
}: {
  usuario: Usuario
  secao: SecaoApp
  aoMudarSecao: (s: SecaoApp) => void
  aoAbrirSala: (aba: AbaDialogoSala) => void
  aoUsuarios: () => void
  aoMural: () => void
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-borda bg-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6">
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

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => aoMudarSecao(secao === "calendario" ? "mapa" : "calendario")}
            aria-label="Calendário"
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
            variante="secundario"
            onClick={() => aoAbrirSala("pix")}
            aria-label="Contribuir com Pix"
            className="size-9 border-mestrado/35 bg-mestrado-suave/70 px-0 text-mestrado hover:border-mestrado/55 hover:bg-mestrado-suave sm:h-10 sm:w-auto sm:px-4"
          >
            <IconePix className="size-4" />
            <span className="hidden sm:inline">Contribuir com Pix</span>
          </Botao>
          <MenuUsuario
            usuario={usuario}
            aoAbrirSala={aoAbrirSala}
            aoUsuarios={aoUsuarios}
            aoMural={aoMural}
          />
        </div>
      </div>
    </header>
  )
}

/** Menu lateral de navegação para desktop (md+). */
export function MenuLateral({
  secao,
  minhaBaia,
  qtdInscricao = 0,
  aoMudarSecao,
  aoMinhas,
}: {
  secao: SecaoApp
  minhaBaia: number | null
  qtdInscricao?: number
  aoMudarSecao: (s: SecaoApp) => void
  aoMinhas: () => void
}) {
  return (
    <aside className="hidden min-h-[calc(100dvh-4rem)] w-56 shrink-0 border-r border-borda bg-surface/50 md:block lg:w-60">
      <nav aria-label="Navegação principal" className="sticky top-16 flex flex-col gap-1 p-3">
        <ItemLateral ativo={secao === "mapa"} onClick={() => aoMudarSecao("mapa")} icone={<IconeInicio className="size-4" />}>
          Início
        </ItemLateral>
        <ItemLateral
          ativo={secao === "inscricao"}
          onClick={() => aoMudarSecao("inscricao")}
          icone={<IconeInscricaoDisciplinas className="size-4" />}
          extra={
            qtdInscricao > 0 ? (
              <span className="ml-auto rounded-full bg-destaque-suave px-2 py-0.5 text-[11px] font-semibold text-destaque tabular-nums">
                {qtdInscricao}
              </span>
            ) : null
          }
        >
          Inscrição
        </ItemLateral>
        <ItemLateral ativo={secao === "anexos"} onClick={() => aoMudarSecao("anexos")} icone={<IconeAnexoMobile className="size-4" />}>
          Anexos
        </ItemLateral>
        <ItemLateral
          ativo={secao === "calendario"}
          onClick={() => aoMudarSecao("calendario")}
          icone={<IconeCalendarioAcademico className="size-4" />}
        >
          Calendário
        </ItemLateral>
        <ItemLateral ativo={secao === "convivencia"} onClick={() => aoMudarSecao("convivencia")} icone={<IconeConvivencia className="size-4" />}>
          Convivência
        </ItemLateral>
        <ItemLateral
          ativo={false}
          onClick={aoMinhas}
          icone={<IconeReservaMesaMobile className="size-4" />}
          extra={
            minhaBaia !== null ? (
              <span className="ml-auto rounded-full bg-destaque-suave px-2 py-0.5 text-[11px] font-semibold text-destaque tabular-nums">
                {minhaBaia}
              </span>
            ) : null
          }
        >
          Reservas
        </ItemLateral>
      </nav>
    </aside>
  )
}

function ItemLateral({
  ativo,
  onClick,
  icone,
  extra,
  children,
}: {
  ativo: boolean
  onClick: () => void
  icone: React.ReactNode
  extra?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-current={ativo ? "page" : undefined}
      onClick={onClick}
      className={cx(
        "relative z-0 flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-destaque/45",
        ativo ? "text-destaque" : "text-suave hover:bg-surface-2 hover:text-texto",
      )}
    >
      {ativo && (
        <motion.span
          layoutId="aba-lateral"
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none absolute inset-0 -z-10 rounded-xl bg-destaque-suave"
        />
      )}
      <span className="shrink-0">{icone}</span>
      <span className="truncate">{children}</span>
      {extra}
    </button>
  )
}

/** Barra inferior fixa para celulares (< 768px): mesmos 5 itens do menu lateral. */
export function BarraNavegacaoMobile({
  secao,
  minhaBaia,
  qtdInscricao = 0,
  aoMudarSecao,
  aoMinhas,
}: {
  secao: SecaoApp
  minhaBaia: number | null
  qtdInscricao?: number
  aoMudarSecao: (s: SecaoApp) => void
  aoMinhas: () => void
}) {
  return (
    <nav
      aria-label="Navegação rápida"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-borda bg-surface/92 px-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-6 gap-0.5 py-1">
        <ItemBarraMobile ativo={secao === "mapa"} rotulo="Início" onClick={() => aoMudarSecao("mapa")}>
          <IconeInicio className="size-4" />
        </ItemBarraMobile>
        <ItemBarraMobile
          ativo={secao === "inscricao"}
          rotulo="Inscrição"
          destaquePonto={qtdInscricao > 0}
          onClick={() => aoMudarSecao("inscricao")}
        >
          <IconeInscricaoDisciplinas className="size-4" />
        </ItemBarraMobile>
        <ItemBarraMobile ativo={secao === "anexos"} rotulo="Anexos" onClick={() => aoMudarSecao("anexos")}>
          <IconeAnexoMobile className="size-4" />
        </ItemBarraMobile>
        <ItemBarraMobile ativo={secao === "calendario"} rotulo="Calendário" onClick={() => aoMudarSecao("calendario")}>
          <IconeCalendarioAcademico className="size-4" />
        </ItemBarraMobile>
        <ItemBarraMobile ativo={secao === "convivencia"} rotulo="Conviv." onClick={() => aoMudarSecao("convivencia")}>
          <IconeConvivencia className="size-4" />
        </ItemBarraMobile>
        <ItemBarraMobile
          ativo={false}
          rotulo={minhaBaia ? `Mesa ${minhaBaia}` : "Reservas"}
          destaquePonto={minhaBaia !== null}
          onClick={aoMinhas}
        >
          <IconeReservaMesaMobile className="size-4" />
        </ItemBarraMobile>
      </div>
    </nav>
  )
}

function ItemBarraMobile({
  ativo,
  rotulo,
  alerta,
  destaquePonto,
  onClick,
  children,
}: {
  ativo: boolean
  rotulo: string
  alerta?: boolean
  destaquePonto?: boolean
  onClick: () => void
  children: React.ReactNode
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
  )
}

function MenuUsuario({
  usuario,
  aoAbrirSala,
  aoUsuarios,
  aoMural,
}: {
  usuario: Usuario
  aoAbrirSala: (aba: AbaDialogoSala) => void
  aoUsuarios: () => void
  aoMural: () => void
}) {
  // admins veem quantas pessoas esperam liberação (bolinha na foto e no item do menu)
  const todos = useTodosUsuarios(usuario.admin)
  const pendentes = (todos.data ?? []).filter((u) => !u.habilitado).length
  const [aberto, setAberto] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const sair = useSair()
  const cliente = useQueryClient()
  const { tema, definirTema } = useTema()

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setAberto(false)
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false)
        botaoRef.current?.focus()
      }
    }
    document.addEventListener("mousedown", fora)
    document.addEventListener("keydown", tecla)
    return () => {
      document.removeEventListener("mousedown", fora)
      document.removeEventListener("keydown", tecla)
    }
  }, [aberto])

  const simular = (valor: string | null) => {
    const p = new URLSearchParams(window.location.search)
    p.delete("data")
    p.delete("turno")
    p.delete("secao")
    p.delete("doc")
    if (valor) p.set("agora", valor)
    else p.delete("agora")
    window.location.search = p.toString()
  }

  const opcoesTema: { valor: Tema; rotulo: string }[] = [
    { valor: "sistema", rotulo: "Auto" },
    { valor: "claro", rotulo: "Claro" },
    { valor: "escuro", rotulo: "Escuro" },
  ]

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
                setAberto(false)
                aoAbrirSala("pix")
              }}
            >
              <span className="flex items-center justify-between gap-2">
                <span>Contribuir com Pix</span>
                <IconePix className="size-3.5 text-mestrado" />
              </span>
            </ItemMenu>
            {usuario.admin && (
              <ItemMenu
                onClick={() => {
                  setAberto(false)
                  aoUsuarios()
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
                  setAberto(false)
                  aoMural()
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
                    mockRepositorio.restaurar()
                    cliente.invalidateQueries({ queryKey: CHAVES.ocupacao })
                    setAberto(false)
                  }}
                >
                  Restaurar dados fictícios
                </ItemMenu>
              </>
            )}
            <div className="my-1 h-px bg-borda" />
            <ItemMenu
              onClick={() => {
                setAberto(false)
                sair.mutate()
              }}
            >
              Sair
            </ItemMenu>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function ItemMenu({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="block w-full cursor-pointer rounded-xl px-3 py-2 text-left text-sm transition hover:bg-surface-2">
      {children}
    </button>
  )
}

function IconeInicio({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5" />
    </svg>
  )
}

function IconeConvivencia({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function IconeCalendarioAcademico({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="17" rx="2.5" />
      <path d="M8 2v4M16 2v4M3 10h18" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" strokeWidth="2.4" />
    </svg>
  )
}

function IconeReservaMesaMobile({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 4h12a2 2 0 0 1 2 2v14l-8-4-8 4V6a2 2 0 0 1 2-2Z" />
      <path d="m9.5 10.5 1.8 1.8 3.5-3.6" />
    </svg>
  )
}

function IconeAnexoMobile({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z" />
      <path d="M14 3v6h6M8 13h8M8 17h5" />
    </svg>
  )
}

function IconeInscricaoDisciplinas({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M22 10 12 5 2 10l10 5 10-5Z" />
      <path d="M6 12.5V17c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5" />
      <path d="M20 11v6" />
    </svg>
  )
}
