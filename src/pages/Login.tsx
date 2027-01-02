import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { GOOGLE_CLIENT_ID, NOME_SALA, NUMERO_SALA, SEMESTRE } from "../config/app";
import { modoDemonstracao } from "../data";
import { CONTAS_DEMO } from "../data/mock";
import { Botao, classeInput, Dialogo, IconeGoogle, Logo, Spinner } from "../components/ui";
import { carregarGoogle } from "../lib/google";
import { useEntrar } from "../lib/consultas";

export function Login() {
  const [escolhendo, setEscolhendo] = useState(false);
  const [outro, setOutro] = useState("");
  const entrar = useEntrar();

  const escolher = (email: string) => entrar.mutate({ credencial: email });

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-4">
      <FundoBaias />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-sm rounded-3xl border border-borda bg-surface/90 p-8 text-center shadow-cartao backdrop-blur-xl"
      >
        <Logo className="mx-auto h-10" />
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">{NOME_SALA}</h1>
        <p className="mt-1.5 text-sm text-suave">
          {NUMERO_SALA} · {SEMESTRE.rotulo}
        </p>
        <p className="mt-6 text-sm leading-relaxed text-suave">
          Reserve sua mesa agora e garanta seu lugar na sala durante todo o semestre.
        </p>
        {modoDemonstracao ? (
          <Botao
            variante="secundario"
            className="mt-6 h-12 w-full text-[15px]"
            onClick={() => setEscolhendo(true)}
          >
            <IconeGoogle />
            Entrar com Google
          </Botao>
        ) : (
          <EntrarComGoogle
            aoEntrar={(credencial) => entrar.mutate({ credencial })}
            entrando={entrar.isPending}
            erro={entrar.error?.message}
          />
        )}
        <p className="mt-4 text-xs text-suave">Faça seu acesso usando uma conta Gmail.</p>
      </motion.div>

      <Dialogo
        aberto={escolhendo}
        aoFechar={() => setEscolhendo(false)}
        titulo="Escolha uma conta"
        subtitulo="Demonstração: na versão final, esta é a janela do Google."
        largura="max-w-md"
      >
        <ul className="-mx-2 space-y-1">
          {CONTAS_DEMO.map((c) => (
            <li key={c.email}>
              <button
                type="button"
                onClick={() => escolher(c.email)}
                disabled={entrar.isPending}
                className="flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-surface-2 disabled:opacity-50"
              >
                <span className="grid size-9 place-items-center rounded-full bg-destaque-suave text-xs font-semibold text-destaque">
                  {c.email[0].toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{c.email}</span>
                  <span className="block text-xs text-suave">{c.papel}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <form
          className="mt-4 border-t border-borda pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (outro.trim()) escolher(outro);
          }}
        >
          <label className="mb-1.5 block text-sm font-medium" htmlFor="outra-conta">
            Usar outra conta
          </label>
          <div className="flex gap-2">
            <input
              id="outra-conta"
              type="email"
              placeholder="voce@gmail.com"
              value={outro}
              onChange={(e) => setOutro(e.target.value)}
              className={classeInput}
            />
            <Botao type="submit" variante="primario" className="h-11" carregando={entrar.isPending}>
              Entrar
            </Botao>
          </div>
          <AnimatePresence>
            {entrar.error && (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2 text-sm text-perigo"
              >
                {entrar.error.message}
              </motion.p>
            )}
          </AnimatePresence>
        </form>
      </Dialogo>
    </main>
  );
}

/**
 * Botão oficial do Google Identity Services. Quem já entrou antes volta sozinho (One Tap com
 * seleção automática), a não ser que tenha clicado em "Sair".
 */
function EntrarComGoogle({
  aoEntrar,
  entrando,
  erro,
}: {
  aoEntrar: (credencial: string) => void;
  entrando: boolean;
  erro?: string;
}) {
  const alvo = useRef<HTMLDivElement>(null);
  const callback = useRef(aoEntrar);
  useEffect(() => {
    callback.current = aoEntrar;
  }, [aoEntrar]);
  const [falha, setFalha] = useState<string | null>(
    GOOGLE_CLIENT_ID ? null : "O login do Google não foi configurado (VITE_GOOGLE_CLIENT_ID).",
  );
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let ativo = true;
    carregarGoogle()
      .then((google) => {
        if (!ativo || !alvo.current) return;
        google.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (r) => callback.current(r.credential),
          auto_select: true,
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
          context: "signin",
        });
        const escuro = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
        google.renderButton(alvo.current, {
          type: "standard",
          theme: escuro ? "filled_black" : "outline",
          size: "large",
          text: "signin_with",
          shape: "pill",
          logo_alignment: "center",
          width: Math.min(400, Math.max(200, alvo.current.offsetWidth || 300)),
          locale: "pt-BR",
        });
        google.prompt();
        setPronto(true);
      })
      .catch((e: Error) => ativo && setFalha(e.message));
    return () => {
      ativo = false;
    };
  }, []);

  const mensagem = falha ?? erro;
  return (
    <div className="mt-6">
      <div className="relative flex min-h-12 items-center justify-center">
        {/* color-scheme claro evita o fundo branco opaco que o navegador pinta atrás do iframe do Google no tema escuro */}
        <div
          ref={alvo}
          style={{ colorScheme: "light" }}
          className={
            entrando
              ? "pointer-events-none flex w-full justify-center opacity-40"
              : "flex w-full justify-center"
          }
        />
        {(entrando || (!pronto && !falha)) && (
          <span className="absolute inset-0 grid place-items-center text-suave">
            <Spinner />
          </span>
        )}
      </div>
      <AnimatePresence>
        {mensagem && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 text-sm text-perigo"
            role="alert"
          >
            {mensagem}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Grade de baias decorativa, acendendo devagar no fundo. */
function FundoBaias() {
  const cores = ["var(--mestrado-soft)", "var(--doutorado-soft)", "var(--surface-2)"];
  return (
    <div
      className="pointer-events-none absolute inset-0 grid grid-cols-6 gap-3 p-3 opacity-70 [mask-image:radial-gradient(ellipse_at_center,transparent_20%,black_75%)] sm:grid-cols-10"
      aria-hidden
    >
      {Array.from({ length: 60 }, (_, i) => (
        <motion.div
          key={i}
          className="aspect-[5/3] rounded-xl border border-borda"
          initial={{ backgroundColor: "var(--surface)" }}
          animate={{ backgroundColor: [cores[2], cores[i % 2], cores[2]] }}
          transition={{ duration: 6, delay: (i * 0.37) % 6, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}
