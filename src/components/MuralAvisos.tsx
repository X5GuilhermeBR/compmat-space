import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { MAX_AVISOS, MAX_TEXTO_AVISO, type Aviso, type Usuario } from "../domain/tipos";
import { useApagarAviso, useAvisos, usePublicarAviso } from "../lib/consultas";
import { Botao, cx, Dialogo, IconeMais, IconeMegafone, IconeSeta, useToast } from "./ui";

const INTERVALO_MS = 7000;

function quando(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Mural da tela inicial: carrossel com até 3 avisos. Admins veem o botão de gerenciar. */
export function MuralAvisos({ usuario, aoGerenciar }: { usuario: Usuario; aoGerenciar: () => void }) {
  const { data: avisos = [] } = useAvisos();
  const [atual, setAtual] = useState(0);
  const [pausado, setPausado] = useState(false);
  const total = avisos.length;
  const indice = total ? atual % total : 0;

  useEffect(() => {
    if (total < 2 || pausado) return;
    const t = setInterval(() => setAtual((i) => (i + 1) % total), INTERVALO_MS);
    return () => clearInterval(t);
  }, [total, pausado]);

  if (!total) {
    if (!usuario.admin) return null;
    return (
      <button
        type="button"
        onClick={aoGerenciar}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-3xl border border-dashed border-borda-forte p-4 text-sm text-suave transition hover:bg-surface-2 hover:text-texto"
      >
        <IconeMegafone className="size-4" />
        Mural vazio · publicar um aviso para todos
      </button>
    );
  }

  const aviso = avisos[indice];
  const ir = (passo: number) => setAtual((i) => (i + passo + total) % total);

  return (
    <section
      aria-roledescription="carrossel"
      aria-label="Mural de avisos"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className="relative overflow-hidden rounded-2xl border border-destaque/25 bg-destaque-suave/50 p-3 sm:rounded-3xl sm:p-5"
    >
      <div className="flex items-start gap-2.5 sm:gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-destaque text-white sm:size-9 sm:rounded-2xl">
          <IconeMegafone className="size-3.5 sm:size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-destaque">Mural</span>
            <div className="flex items-center gap-1">
              {total > 1 && (
                <>
                  <span className="mr-1 text-xs tabular-nums text-suave">
                    {indice + 1}/{total}
                  </span>
                  <BotaoSeta direcao="esquerda" onClick={() => ir(-1)} />
                  <BotaoSeta direcao="direita" onClick={() => ir(1)} />
                </>
              )}
              {usuario.admin && (
                <button
                  type="button"
                  onClick={aoGerenciar}
                  className="ml-1 cursor-pointer rounded-full px-2 py-1 text-xs font-medium text-destaque transition hover:bg-destaque/10"
                >
                  Gerenciar
                </button>
              )}
            </div>
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={aviso.id}
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              drag={total > 1 ? "x" : false}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.2}
              onDragEnd={(_, info) => Math.abs(info.offset.x) > 50 && ir(info.offset.x < 0 ? 1 : -1)}
              aria-live="polite"
            >
              <p className="mt-1 whitespace-pre-line text-[13px] leading-snug sm:text-[15px] sm:leading-relaxed">
                {aviso.texto}
              </p>
              <p className="mt-1 text-[11px] text-suave sm:mt-1.5 sm:text-xs">
                {aviso.autor && `${aviso.autor} · `}
                {quando(aviso.criadoEm)}
              </p>
            </motion.div>
          </AnimatePresence>
          {total > 1 && (
            <div className="mt-3 flex gap-1.5">
              {avisos.map((a, i) => (
                <button
                  key={a.id}
                  type="button"
                  aria-label={`Aviso ${i + 1}`}
                  aria-current={i === indice}
                  onClick={() => setAtual(i)}
                  className={cx(
                    "h-1.5 cursor-pointer rounded-full transition-all",
                    i === indice ? "w-5 bg-destaque" : "w-1.5 bg-destaque/30 hover:bg-destaque/50",
                  )}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function BotaoSeta({ direcao, onClick }: { direcao: "esquerda" | "direita"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={direcao === "esquerda" ? "Aviso anterior" : "Próximo aviso"}
      className="grid size-7 cursor-pointer place-items-center rounded-full text-suave transition hover:bg-destaque/10 hover:text-texto"
    >
      <IconeSeta direcao={direcao} className="size-3.5" />
    </button>
  );
}

/** Painel do admin: publica (até 3) e apaga avisos do mural. */
export function GerenciarMural({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { data: avisos = [], isLoading } = useAvisos();
  const publicar = usePublicarAviso();
  const toast = useToast();
  const [texto, setTexto] = useState("");
  const cheio = avisos.length >= MAX_AVISOS;
  const restante = MAX_TEXTO_AVISO - texto.length;

  const enviar = async () => {
    try {
      await publicar.mutateAsync(texto);
      setTexto("");
      toast("Aviso publicado no mural");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível publicar.", "erro");
    }
  };

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={aoFechar}
      lado="direita"
      titulo="Mural de avisos"
      subtitulo={`Aparece na tela inicial para todos · até ${MAX_AVISOS} avisos`}
    >
      <div className="space-y-5 pt-2">
        <div>
          <label htmlFor="novo-aviso" className="text-sm font-medium">
            Novo aviso
          </label>
          <textarea
            id="novo-aviso"
            rows={4}
            maxLength={MAX_TEXTO_AVISO}
            value={texto}
            disabled={cheio}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={
              cheio
                ? "O mural está cheio. Apague um aviso para publicar outro."
                : "Ex.: A sala fica fechada na sexta, das 8h às 10h."
            }
            className="mt-1.5 w-full resize-none rounded-xl border border-borda bg-surface px-3.5 py-3 text-sm outline-none transition placeholder:text-suave/70 focus:border-destaque focus:ring-4 focus:ring-destaque/15 disabled:opacity-60"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className={cx("text-xs tabular-nums", restante < 20 ? "text-perigo" : "text-suave")}>
              {restante} caracteres
            </span>
            <Botao
              variante="primario"
              tamanho="sm"
              disabled={cheio || !texto.trim()}
              carregando={publicar.isPending}
              onClick={enviar}
            >
              <IconeMais className="size-3.5" />
              Publicar
            </Botao>
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-suave">
              No mural agora
            </span>
            <span className="text-xs tabular-nums text-suave">
              {avisos.length}/{MAX_AVISOS}
            </span>
          </div>
          {isLoading ? null : avisos.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-borda-forte p-6 text-center text-sm text-suave">
              Nenhum aviso publicado.
            </p>
          ) : (
            <ul className="space-y-2">
              <AnimatePresence initial={false}>
                {avisos.map((a) => (
                  <motion.li
                    key={a.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                  >
                    <CartaoAviso aviso={a} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>
      </div>
    </Dialogo>
  );
}

function CartaoAviso({ aviso }: { aviso: Aviso }) {
  const apagar = useApagarAviso();
  const toast = useToast();
  const [confirmando, setConfirmando] = useState(false);

  const executar = async () => {
    try {
      await apagar.mutateAsync(aviso.id);
      toast("Aviso apagado");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível apagar.", "erro");
      setConfirmando(false);
    }
  };

  return (
    <div className="rounded-2xl border border-borda p-3.5">
      <p className="whitespace-pre-line text-sm">{aviso.texto}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-xs text-suave">
          {aviso.autor && `${aviso.autor} · `}
          {quando(aviso.criadoEm)}
        </span>
        {confirmando ? (
          <span className="flex gap-1.5">
            <Botao tamanho="sm" variante="fantasma" onClick={() => setConfirmando(false)}>
              Não
            </Botao>
            <Botao
              tamanho="sm"
              variante="perigo"
              className="bg-perigo text-white"
              carregando={apagar.isPending}
              onClick={executar}
            >
              Apagar
            </Botao>
          </span>
        ) : (
          <Botao tamanho="sm" variante="perigo" onClick={() => setConfirmando(true)}>
            Apagar
          </Botao>
        )}
      </div>
    </div>
  );
}
