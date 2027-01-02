import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SEMESTRE } from "../config/app";
import { repositorio } from "../data";
import { EVENTO_SESSAO_EXPIRADA } from "../data/repositorio";
import { momentoPadrao, type Momento } from "../domain/calendario";
import type { PedidoReserva } from "../domain/regras";
import type {
  Anexo,
  DadosAnexo,
  DadosEventoAcademico,
  DataISO,
  EventoAcademico,
  ItemEstoque,
  Usuario,
} from "../domain/tipos";
import { agora } from "./relogio";

export const CHAVES = {
  sessao: ["sessao"] as const,
  ocupacao: ["ocupacao", SEMESTRE.id] as const,
  usuarios: ["usuarios"] as const,
  orientadores: ["orientadores"] as const,
  todosUsuarios: ["todosUsuarios"] as const,
  avisos: ["avisos"] as const,
  estoque: ["estoque"] as const,
  anexos: ["anexos"] as const,
  calendario: ["calendario"] as const,
};

export function useSessao() {
  const cliente = useQueryClient();
  // Login do Google vencido no meio do uso: limpa os dados e volta para a tela de login.
  useEffect(() => {
    const expirar = () => {
      cliente.removeQueries({ queryKey: CHAVES.ocupacao });
      cliente.removeQueries({ queryKey: CHAVES.usuarios });
      cliente.setQueryData(CHAVES.sessao, null);
    };
    window.addEventListener(EVENTO_SESSAO_EXPIRADA, expirar);
    return () => window.removeEventListener(EVENTO_SESSAO_EXPIRADA, expirar);
  }, [cliente]);
  return useQuery({
    queryKey: CHAVES.sessao,
    queryFn: () => repositorio.sessaoAtual(),
    staleTime: Infinity,
  });
}

export function useEntrar() {
  const cliente = useQueryClient();
  return useMutation({
    /** `credencial`: o e-mail escolhido na demonstração ou o ID token do Google no modo apps-script. */
    mutationFn: ({ credencial, nome }: { credencial: string; nome?: string }) =>
      repositorio.entrar(credencial, nome),
    onSuccess: (usuario) => {
      cliente.removeQueries({ queryKey: CHAVES.ocupacao });
      cliente.setQueryData<Usuario | null>(CHAVES.sessao, usuario);
    },
  });
}

export function useSair() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: () => repositorio.sair(),
    onSuccess: () => {
      // Atualiza a query ativa de sessão primeiro (cliente.clear() desanexava o observer montado de useSessao no React Query v5).
      cliente.setQueryData<Usuario | null>(CHAVES.sessao, null);
      void cliente.cancelQueries({ predicate: (q) => q.queryKey[0] !== CHAVES.sessao[0] });
      cliente.removeQueries({ predicate: (q) => q.queryKey[0] !== CHAVES.sessao[0] });

      const p = new URLSearchParams(window.location.search);
      p.delete("data");
      p.delete("turno");
      p.delete("secao");
      p.delete("doc");
      const qs = p.toString();
      window.history.replaceState(null, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    },
  });
}

/**
 * Ocupação do semestre. Sem polling: busca ao abrir a página, depois de reservar ou cancelar
 * e quando a pessoa clica em "Atualizar".
 */
export function useOcupacao() {
  return useQuery({
    queryKey: CHAVES.ocupacao,
    queryFn: () => repositorio.ocupacao(),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useUsuariosHabilitados(ativo: boolean) {
  return useQuery({
    queryKey: CHAVES.usuarios,
    queryFn: () => repositorio.usuariosHabilitados(),
    enabled: ativo,
    staleTime: 60_000,
  });
}

/** Mural da tela inicial. Como a ocupação, só recarrega no "Atualizar" ou ao abrir a página. */
export function useAvisos() {
  return useQuery({ queryKey: CHAVES.avisos, queryFn: () => repositorio.avisos(), staleTime: Infinity });
}

/** O que tem na sala. Só recarrega no "Atualizar" ou ao abrir a página. */
export function useEstoque() {
  return useQuery({
    queryKey: CHAVES.estoque,
    queryFn: () => repositorio.estoque(),
    staleTime: Infinity,
  });
}

export function useSalvarEstoque() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (itens: ItemEstoque[]) => repositorio.salvarEstoque(itens),
    onSuccess: (itens) => cliente.setQueryData(CHAVES.estoque, itens),
  });
}

export function useAvisarEstoque() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (item: string) => repositorio.avisarEstoque(item),
    onSuccess: (itens) => cliente.setQueryData(CHAVES.estoque, itens),
  });
}

export function useEventosAcademicos() {
  return useQuery({
    queryKey: CHAVES.calendario,
    queryFn: () => repositorio.eventosAcademicos(),
    staleTime: Infinity,
  });
}

export function useSalvarEventoAcademico() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (evento: DadosEventoAcademico) => repositorio.salvarEventoAcademico(evento),
    onSuccess: (salvo) => {
      cliente.setQueryData<EventoAcademico[]>(CHAVES.calendario, (lista = []) => {
        const i = lista.findIndex((e) => e.id === salvo.id);
        const nova = i >= 0 ? lista.map((e) => (e.id === salvo.id ? salvo : e)) : [...lista, salvo];
        return [...nova].sort((a, b) => a.data.localeCompare(b.data));
      });
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVES.calendario }),
  });
}

export function useApagarEventoAcademico() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repositorio.apagarEventoAcademico(id),
    onSuccess: (restantes) => cliente.setQueryData(CHAVES.calendario, restantes),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVES.calendario }),
  });
}

/** Anexos (PDFs e links) guardados na planilha. Recarrega no "Atualizar" ou ao abrir a tela. */
export function useAnexos() {
  return useQuery({ queryKey: CHAVES.anexos, queryFn: () => repositorio.anexos(), staleTime: Infinity });
}

export function useSalvarAnexo() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (anexo: DadosAnexo) => repositorio.salvarAnexo(anexo),
    onSuccess: (salvo) => {
      cliente.setQueryData<Anexo[]>(CHAVES.anexos, (lista = []) => {
        const i = lista.findIndex((a) => a.id === salvo.id);
        if (i >= 0) return lista.map((a) => (a.id === salvo.id ? salvo : a));
        return [...lista, salvo];
      });
    },
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVES.anexos }),
  });
}

export function useApagarAnexo() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repositorio.apagarAnexo(id),
    onSuccess: (restantes) => cliente.setQueryData(CHAVES.anexos, restantes),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVES.anexos }),
  });
}

export function usePublicarAviso() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (texto: string) => repositorio.publicarAviso(texto),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVES.avisos }),
  });
}

export function useApagarAviso() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => repositorio.apagarAviso(id),
    onSuccess: (restantes) => cliente.setQueryData(CHAVES.avisos, restantes),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVES.avisos }),
  });
}

/** Lista de gerenciar usuários (admin). */
export function useTodosUsuarios(ativo: boolean) {
  return useQuery({
    queryKey: CHAVES.todosUsuarios,
    queryFn: () => repositorio.todosUsuarios(),
    enabled: ativo,
    staleTime: 30_000,
  });
}

/** Liga/desliga o acesso já na tela (otimista) e desfaz se o servidor recusar. */
export function useDefinirHabilitado() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ email, habilitado }: { email: string; habilitado: boolean }) =>
      repositorio.definirHabilitado(email, habilitado),
    onMutate: async ({ email, habilitado }) => {
      await cliente.cancelQueries({ queryKey: CHAVES.todosUsuarios });
      const antes = cliente.getQueryData<Usuario[]>(CHAVES.todosUsuarios);
      cliente.setQueryData<Usuario[]>(CHAVES.todosUsuarios, (lista) =>
        lista?.map((u) => (u.email === email ? { ...u, habilitado } : u)),
      );
      return { antes };
    },
    onError: (_e, _v, contexto) =>
      contexto?.antes && cliente.setQueryData(CHAVES.todosUsuarios, contexto.antes),
    onSettled: () => {
      cliente.invalidateQueries({ queryKey: CHAVES.todosUsuarios });
      cliente.invalidateQueries({ queryKey: CHAVES.usuarios });
    },
  });
}

export function useOrientadores(ativo: boolean) {
  return useQuery({
    queryKey: CHAVES.orientadores,
    queryFn: () => repositorio.orientadores(),
    enabled: ativo,
    staleTime: 10 * 60_000,
  });
}

export function useReservar() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (pedido: PedidoReserva) => repositorio.reservar(pedido),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVES.ocupacao }),
  });
}

export function useCancelar() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ id, datas }: { id: string; datas?: DataISO[] }) => repositorio.cancelar(id, datas),
    onSettled: () => cliente.invalidateQueries({ queryKey: CHAVES.ocupacao }),
  });
}

/** Momento atual na sala, recalculado a cada 15 s. */
export function useAgora(): Momento {
  const [momento, setMomento] = useState(() => momentoPadrao(SEMESTRE, agora()));
  useEffect(() => {
    const id = setInterval(() => setMomento(momentoPadrao(SEMESTRE, agora())), 15_000);
    return () => clearInterval(id);
  }, []);
  return momento;
}
