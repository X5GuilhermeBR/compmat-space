import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import type { Usuario } from "../domain/tipos";
import { useDefinirHabilitado, useTodosUsuarios } from "../lib/consultas";
import {
  Avatar,
  Botao,
  classeInput,
  cx,
  Dialogo,
  IconeBusca,
  IconeX,
  Interruptor,
  Segmentado,
  Spinner,
  useToast,
} from "./ui";

type Filtro = "pendentes" | "habilitados" | "todos";

function dataCurta(iso?: string) {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

/** Painel do admin: todos os cadastrados, com o interruptor de acesso. Substitui mexer na aba `usuarios`. */
export function GerenciarUsuarios({
  aberto,
  aoFechar,
  usuario,
}: {
  aberto: boolean;
  aoFechar: () => void;
  usuario: Usuario;
}) {
  const lista = useTodosUsuarios(aberto && usuario.admin);
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [busca, setBusca] = useState("");

  const usuarios = useMemo(() => lista.data ?? [], [lista.data]);
  const pendentes = usuarios.filter((u) => !u.habilitado).length;
  // abre em "Pendentes" quando há alguém esperando liberação
  const ativo: Filtro = filtro ?? (pendentes > 0 ? "pendentes" : "todos");

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return usuarios.filter(
      (u) =>
        (ativo === "todos" || (ativo === "pendentes" ? !u.habilitado : u.habilitado)) &&
        (!termo || u.nome.toLowerCase().includes(termo) || u.email.includes(termo)),
    );
  }, [usuarios, ativo, busca]);

  return (
    <Dialogo
      aberto={aberto}
      aoFechar={aoFechar}
      lado="direita"
      titulo="Usuários"
      subtitulo={
        lista.data
          ? `${usuarios.length} cadastrados · ${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"}`
          : "Quem pode usar o app"
      }
    >
      <div className="space-y-4 pt-2">
        <Segmentado
          id="filtro-usuarios"
          valor={ativo}
          aoMudar={setFiltro}
          opcoes={[
            { valor: "pendentes", rotulo: `Pendentes${pendentes ? ` (${pendentes})` : ""}` },
            { valor: "habilitados", rotulo: "Liberados" },
            { valor: "todos", rotulo: "Todos" },
          ]}
        />
        <div className="relative">
          <IconeBusca className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-suave" />
          <input
            className={cx(classeInput, "pl-10 pr-9")}
            placeholder="Nome ou e-mail"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar usuário"
          />
          {busca && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => setBusca("")}
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-suave hover:bg-surface-2"
            >
              <IconeX className="size-3.5" />
            </button>
          )}
        </div>

        {lista.isLoading ? (
          <div className="grid place-items-center py-10 text-suave">
            <Spinner />
          </div>
        ) : lista.isError ? (
          <div className="rounded-2xl bg-surface-2 p-4 text-center text-sm">
            <p>{lista.error.message}</p>
            <Botao tamanho="sm" className="mt-3" onClick={() => lista.refetch()}>
              Tentar de novo
            </Botao>
          </div>
        ) : visiveis.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-borda-forte p-6 text-center text-sm text-suave">
            {busca
              ? "Ninguém encontrado."
              : ativo === "pendentes"
                ? "Ninguém esperando liberação. 🎉"
                : "Nenhum usuário."}
          </p>
        ) : (
          <ul className="divide-y divide-borda rounded-2xl border border-borda">
            <AnimatePresence initial={false}>
              {visiveis.map((u) => (
                <motion.li
                  key={u.email}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <LinhaUsuario alvo={u} voce={u.email === usuario.email} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        <p className="text-xs text-suave">
          Quem entra pela primeira vez aparece aqui como pendente. Ao bloquear alguém, as reservas dessa
          pessoa continuam valendo; cancele-as no mapa, se precisar.
        </p>
      </div>
    </Dialogo>
  );
}

function LinhaUsuario({ alvo, voce }: { alvo: Usuario; voce: boolean }) {
  const definir = useDefinirHabilitado();
  const toast = useToast();
  const cadastro = dataCurta(alvo.criadoEm);
  const acesso = dataCurta(alvo.ultimoAcesso);

  const mudar = async (habilitado: boolean) => {
    try {
      await definir.mutateAsync({ email: alvo.email, habilitado });
      toast(habilitado ? `${alvo.nome} liberado` : `${alvo.nome} bloqueado`);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível mudar o acesso.", "erro");
    }
  };

  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <Avatar nome={alvo.nome} foto={alvo.foto} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium">{alvo.nome}</span>
          {alvo.admin && (
            <span className="shrink-0 rounded-full bg-doutorado-suave px-1.5 py-px text-[10px] font-medium text-doutorado">
              Admin
            </span>
          )}
          {voce && (
            <span className="shrink-0 rounded-full bg-destaque-suave px-1.5 py-px text-[10px] font-medium text-destaque">
              Você
            </span>
          )}
        </div>
        <div className="truncate text-xs text-suave">{alvo.email}</div>
        {(cadastro || acesso) && (
          <div className="mt-0.5 text-[11px] text-suave">
            {cadastro && `Desde ${cadastro}`}
            {cadastro && acesso && " · "}
            {acesso && `Último acesso ${acesso}`}
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-center gap-0.5">
        <Interruptor
          ligado={alvo.habilitado}
          aoMudar={mudar}
          rotulo={`Acesso de ${alvo.nome}`}
          desabilitado={voce || definir.isPending}
        />
        <span
          className={cx("text-[10px] font-medium", alvo.habilitado ? "text-mestrado" : "text-suave")}
        >
          {alvo.habilitado ? "Liberado" : "Bloqueado"}
        </span>
      </div>
    </div>
  );
}
