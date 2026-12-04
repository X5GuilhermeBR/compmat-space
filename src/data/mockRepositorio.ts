import { DOMINIOS_PERMITIDOS, SEMESTRE } from "../config/app";
import { momentoNaSala } from "../domain/datas";
import { cancelarReserva, ErroRegra, filtrarPrivacidade, planejarReserva, type PedidoReserva } from "../domain/regras";
import type { Reserva, Usuario } from "../domain/tipos";
import { agora } from "../lib/relogio";
import { dadosIniciais, ORIENTADORES } from "./mock";
import type { Repositorio, ResultadoReserva } from "./repositorio";

interface Banco {
  usuarios: Usuario[];
  reservas: Reserva[];
}

const CHAVE_BANCO = "mapa-baias:banco:v1";
const CHAVE_SESSAO = "mapa-baias:sessao:v1";

function ler<T>(chave: string): T | null {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    if (valor === null) localStorage.removeItem(chave);
    else localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    /* sem storage (aba anônima): a demonstração segue só em memória */
  }
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function dominioPermitido(email: string) {
  return DOMINIOS_PERMITIDOS.includes(email.split("@")[1]?.toLowerCase() ?? "");
}

/** Simula o Apps Script no navegador: mesmas regras, dados no localStorage. */
export class MockRepositorio implements Repositorio {
  private banco: Banco;
  private sessao: string | null;

  constructor(private latenciaMs = 350) {
    this.banco = ler<Banco>(CHAVE_BANCO) ?? dadosIniciais();
    this.sessao = ler<string>(CHAVE_SESSAO);
  }

  private salvar() {
    gravar(CHAVE_BANCO, this.banco);
  }

  private hoje() {
    return momentoNaSala(agora()).data;
  }

  private autor(): Usuario {
    const u = this.banco.usuarios.find((x) => x.email === this.sessao);
    if (!u) throw new ErroRegra("nao-habilitado", "Sua sessão expirou. Entre novamente.");
    if (!u.habilitado) throw new ErroRegra("nao-habilitado", "Seu acesso ainda não foi liberado.");
    return u;
  }

  async sessaoAtual() {
    await esperar(this.latenciaMs / 2);
    return this.banco.usuarios.find((u) => u.email === this.sessao) ?? null;
  }

  async entrar(email: string, nome?: string) {
    await esperar(this.latenciaMs);
    const normalizado = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+$/.test(normalizado)) throw new ErroRegra("dados-invalidos", "E-mail inválido.");
    if (!dominioPermitido(normalizado)) {
      throw new ErroRegra("sem-permissao", `Use uma conta ${DOMINIOS_PERMITIDOS.map((d) => `@${d}`).join(" ou ")}.`);
    }
    let usuario = this.banco.usuarios.find((u) => u.email === normalizado);
    if (!usuario) {
      usuario = { email: normalizado, nome: nome?.trim() || normalizado.split("@")[0], habilitado: false, admin: false, criadoEm: new Date().toISOString() };
      this.banco.usuarios.push(usuario);
    }
    usuario.ultimoAcesso = new Date().toISOString();
    this.salvar();
    this.sessao = normalizado;
    gravar(CHAVE_SESSAO, normalizado);
    return usuario;
  }

  async sair() {
    this.sessao = null;
    gravar(CHAVE_SESSAO, null);
  }

  async ocupacao() {
    await esperar(this.latenciaMs);
    const fotos = new Map(this.banco.usuarios.filter((u) => u.foto).map((u) => [u.email, u.foto]));
    const ativas = this.banco.reservas
      .filter((r) => r.status === "ativa")
      .map((r) => (fotos.has(r.emailDiscente ?? "") ? { ...r, fotoDiscente: fotos.get(r.emailDiscente ?? "") } : r));
    return filtrarPrivacidade(ativas, this.autor());
  }

  async usuariosHabilitados() {
    await esperar(this.latenciaMs / 2);
    if (!this.autor().admin) throw new ErroRegra("sem-permissao", "Só administradores veem a lista de usuários.");
    return this.banco.usuarios.filter((u) => u.habilitado).sort((a, b) => a.nome.localeCompare(b.nome));
  }

  async todosUsuarios() {
    await esperar(this.latenciaMs / 2);
    if (!this.autor().admin) throw new ErroRegra("sem-permissao", "Só administradores gerenciam usuários.");
    return [...this.banco.usuarios].sort((a, b) => (a.habilitado === b.habilitado ? a.nome.localeCompare(b.nome) : a.habilitado ? 1 : -1));
  }

  async definirHabilitado(email: string, habilitado: boolean) {
    await esperar(this.latenciaMs / 2);
    const autor = this.autor();
    if (!autor.admin) throw new ErroRegra("sem-permissao", "Só administradores gerenciam usuários.");
    if (email === autor.email) throw new ErroRegra("sem-permissao", "Você não pode mudar o acesso da sua própria conta.");
    const u = this.banco.usuarios.find((x) => x.email === email);
    if (!u) throw new ErroRegra("discente-inexistente", "Usuário não encontrado.");
    u.habilitado = habilitado;
    this.salvar();
    return u;
  }

  async orientadores() {
    await esperar(this.latenciaMs / 2);
    this.autor();
    return [...ORIENTADORES].sort((a, b) => a.localeCompare(b));
  }

  async reservar(recebido: PedidoReserva): Promise<ResultadoReserva> {
    await esperar(this.latenciaMs);
    const autor = this.autor();
    // Como no Apps Script: o nome vem do cadastro, não do que a página mandou.
    const discente = this.banco.usuarios.find((u) => u.email === recebido.emailDiscente);
    const pedido = discente ? { ...recebido, nomeDiscente: discente.nome } : recebido;
    if (pedido.orientador?.trim() && !ORIENTADORES.includes(pedido.orientador.trim())) {
      throw new ErroRegra("dados-invalidos", "Escolha o orientador na lista.");
    }
    const plano = planejarReserva(pedido, {
      autor,
      usuarios: this.banco.usuarios,
      reservas: this.banco.reservas,
      semestre: SEMESTRE,
      hoje: this.hoje(),
    });
    const instante = new Date().toISOString();
    const reserva: Reserva = {
      id: `r_${Math.random().toString(36).slice(2, 10)}`,
      semestre: SEMESTRE.id,
      baia: pedido.baia,
      nomeDiscente: pedido.nomeDiscente.trim(),
      nivel: pedido.nivel,
      orientador: pedido.orientador?.trim() || undefined,
      emailDiscente: pedido.emailDiscente,
      criadoPor: autor.email,
      turnos: [...pedido.turnos],
      regra: pedido.regra,
      excecoes: plano.excecoes,
      status: "ativa",
      criadoEm: instante,
      atualizadoEm: instante,
    };
    this.banco.reservas.push(reserva);
    this.salvar();
    return { reserva, ocupadas: plano.ocupadas };
  }

  async cancelar(id: string, datas?: string[]) {
    await esperar(this.latenciaMs);
    const i = this.banco.reservas.findIndex((r) => r.id === id);
    if (i < 0) throw new ErroRegra("sem-datas", "Reserva não encontrada.");
    const atualizada = cancelarReserva(this.banco.reservas[i], this.autor(), SEMESTRE, this.hoje(), datas);
    this.banco.reservas[i] = atualizada;
    this.salvar();
    return atualizada;
  }

  /** Só da demonstração: libera o usuário logado, como o admin faria na planilha. */
  simularLiberacao() {
    const u = this.banco.usuarios.find((x) => x.email === this.sessao);
    if (u) {
      u.habilitado = true;
      this.salvar();
    }
  }

  /** Só da demonstração: volta aos dados iniciais. */
  restaurar() {
    this.banco = dadosIniciais();
    this.salvar();
  }
}
