import { DOMINIOS_PERMITIDOS, SEMESTRE } from "../config/app";
import { MAX_ANEXOS, validarAnexo } from "../domain/anexos";
import { MAX_EVENTOS_ACADEMICOS, validarEventoAcademico } from "../domain/calendarioAcademico";
import { momentoNaSala } from "../domain/datas";
import { validarEstoque } from "../domain/estoque";
import {
  cancelarReserva,
  ErroRegra,
  filtrarPrivacidade,
  planejarReserva,
  type PedidoReserva,
} from "../domain/regras";
import {
  MAX_AVISOS,
  MAX_TEXTO_AVISO,
  type Anexo,
  type Aviso,
  type DadosAnexo,
  type DadosEventoAcademico,
  type EventoAcademico,
  type ItemEstoque,
  type Reserva,
  type Usuario,
} from "../domain/tipos";
import { agora } from "../lib/relogio";
import {
  anexosIniciais,
  dadosIniciais,
  estoqueInicial,
  eventosAcademicosIniciais,
  ORIENTADORES,
} from "./mock";
import type { Repositorio, ResultadoReserva } from "./repositorio";

interface Banco {
  usuarios: Usuario[];
  reservas: Reserva[];
  /** Bancos salvos antes do mural não têm a lista. */
  avisos?: Aviso[];
  /** Idem para o estoque da sala. */
  estoque?: ItemEstoque[];
  /** Idem para os anexos. */
  anexos?: Anexo[];
  /** Idem para o calendário acadêmico. */
  calendario?: EventoAcademico[];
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
    if (!/^[^\s@]+@[^\s@]+$/.test(normalizado))
      throw new ErroRegra("dados-invalidos", "E-mail inválido.");
    if (!dominioPermitido(normalizado)) {
      throw new ErroRegra(
        "sem-permissao",
        `Use uma conta ${DOMINIOS_PERMITIDOS.map((d) => `@${d}`).join(" ou ")}.`,
      );
    }
    let usuario = this.banco.usuarios.find((u) => u.email === normalizado);
    if (!usuario) {
      usuario = {
        email: normalizado,
        nome: nome?.trim() || normalizado.split("@")[0],
        habilitado: false,
        admin: false,
        criadoEm: new Date().toISOString(),
      };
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
      .map((r) =>
        fotos.has(r.emailDiscente ?? "") ? { ...r, fotoDiscente: fotos.get(r.emailDiscente ?? "") } : r,
      );
    return filtrarPrivacidade(ativas, this.autor());
  }

  async usuariosHabilitados() {
    await esperar(this.latenciaMs / 2);
    if (!this.autor().admin)
      throw new ErroRegra("sem-permissao", "Só administradores veem a lista de usuários.");
    return this.banco.usuarios.filter((u) => u.habilitado).sort((a, b) => a.nome.localeCompare(b.nome));
  }

  async todosUsuarios() {
    await esperar(this.latenciaMs / 2);
    if (!this.autor().admin)
      throw new ErroRegra("sem-permissao", "Só administradores gerenciam usuários.");
    return [...this.banco.usuarios].sort((a, b) =>
      a.habilitado === b.habilitado ? a.nome.localeCompare(b.nome) : a.habilitado ? 1 : -1,
    );
  }

  async definirHabilitado(email: string, habilitado: boolean) {
    await esperar(this.latenciaMs / 2);
    const autor = this.autor();
    if (!autor.admin) throw new ErroRegra("sem-permissao", "Só administradores gerenciam usuários.");
    if (email === autor.email)
      throw new ErroRegra("sem-permissao", "Você não pode mudar o acesso da sua própria conta.");
    const u = this.banco.usuarios.find((x) => x.email === email);
    if (!u) throw new ErroRegra("discente-inexistente", "Usuário não encontrado.");
    u.habilitado = habilitado;
    this.salvar();
    return u;
  }

  private listaAvisos() {
    return [...(this.banco.avisos ?? [])]
      .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
      .slice(0, MAX_AVISOS);
  }

  async avisos() {
    await esperar(this.latenciaMs / 2);
    this.autor();
    return this.listaAvisos();
  }

  async publicarAviso(bruto: string) {
    await esperar(this.latenciaMs / 2);
    const autor = this.autor();
    if (!autor.admin) throw new ErroRegra("sem-permissao", "Só administradores publicam no mural.");
    const texto = bruto.replace(/\r\n?/g, "\n").trim();
    if (!texto) throw new ErroRegra("dados-invalidos", "Escreva o aviso.");
    if (texto.length > MAX_TEXTO_AVISO)
      throw new ErroRegra(
        "dados-invalidos",
        `O aviso pode ter no máximo ${MAX_TEXTO_AVISO} caracteres.`,
      );
    if (this.listaAvisos().length >= MAX_AVISOS)
      throw new ErroRegra(
        "limite-avisos",
        `O mural já tem ${MAX_AVISOS} avisos. Apague um para publicar outro.`,
      );
    const aviso: Aviso = {
      id: `a_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      texto,
      autor: autor.nome,
      criadoEm: new Date().toISOString(),
    };
    this.banco.avisos = [...(this.banco.avisos ?? []), aviso];
    this.salvar();
    return aviso;
  }

  async apagarAviso(id: string) {
    await esperar(this.latenciaMs / 2);
    if (!this.autor().admin)
      throw new ErroRegra("sem-permissao", "Só administradores apagam avisos do mural.");
    if (!this.banco.avisos?.some((a) => a.id === id))
      throw new ErroRegra("sem-datas", "Aviso não encontrado.");
    this.banco.avisos = this.banco.avisos.filter((a) => a.id !== id);
    this.salvar();
    return this.listaAvisos();
  }

  async estoque() {
    await esperar(this.latenciaMs / 2);
    this.autor();
    return this.banco.estoque ?? estoqueInicial();
  }

  async salvarEstoque(itens: ItemEstoque[]) {
    await esperar(this.latenciaMs / 2);
    const validos = validarEstoque(itens);
    if (!this.autor().admin)
      throw new ErroRegra("sem-permissao", "Só administradores atualizam o que tem na sala.");
    this.banco.estoque = validos;
    this.salvar();
    return validos;
  }

  async avisarEstoque(nomeItem: string) {
    await esperar(this.latenciaMs / 2);
    const autor = this.autor();
    const alvo = nomeItem.trim().toLowerCase();
    if (!alvo) throw new ErroRegra("dados-invalidos", "Informe o item.");
    const atuais = [...(this.banco.estoque ?? estoqueInicial())];
    const idx = atuais.findIndex((it) => it.item.toLowerCase() === alvo);
    if (idx < 0) throw new ErroRegra("sem-datas", "Item não encontrado na lista da sala.");
    const primeiroNome = autor.nome.trim().split(/\s+/)[0] || autor.nome;
    atuais[idx] = { ...atuais[idx], avisoFalta: `Sinalizado por ${primeiroNome}` };
    this.banco.estoque = atuais;
    this.salvar();
    return [...atuais];
  }

  private listaCalendario(): EventoAcademico[] {
    return [...(this.banco.calendario ?? eventosAcademicosIniciais())].sort((a, b) =>
      a.data.localeCompare(b.data),
    );
  }

  async eventosAcademicos() {
    await esperar(this.latenciaMs / 2);
    this.autor();
    return this.listaCalendario();
  }

  async salvarEventoAcademico(bruto: DadosEventoAcademico) {
    await esperar(this.latenciaMs / 2);
    if (!this.autor().admin)
      throw new ErroRegra("sem-permissao", "Só administradores gerenciam o calendário acadêmico.");
    const dados = validarEventoAcademico(bruto);
    const atual = [...this.listaCalendario()];
    const atualizadoEm = new Date().toISOString();

    if (bruto.id) {
      const i = atual.findIndex((e) => e.id === bruto.id);
      if (i < 0) throw new ErroRegra("sem-datas", "Atividade não encontrada.");
      const salvo: EventoAcademico = { id: bruto.id, ...dados, atualizadoEm };
      atual[i] = salvo;
      this.banco.calendario = atual;
      this.salvar();
      return salvo;
    }

    if (atual.length >= MAX_EVENTOS_ACADEMICOS) {
      throw new ErroRegra(
        "dados-invalidos",
        `No máximo ${MAX_EVENTOS_ACADEMICOS} atividades no calendário.`,
      );
    }
    const salvo: EventoAcademico = {
      id: `cal_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      ...dados,
      atualizadoEm,
    };
    this.banco.calendario = [...atual, salvo];
    this.salvar();
    return salvo;
  }

  async apagarEventoAcademico(id: string) {
    await esperar(this.latenciaMs / 2);
    if (!this.autor().admin)
      throw new ErroRegra("sem-permissao", "Só administradores gerenciam o calendário acadêmico.");
    const atual = this.listaCalendario();
    if (!atual.some((e) => e.id === id)) throw new ErroRegra("sem-datas", "Atividade não encontrada.");
    this.banco.calendario = atual.filter((e) => e.id !== id);
    this.salvar();
    return this.listaCalendario();
  }

  private listaAnexos(): Anexo[] {
    return this.banco.anexos ?? anexosIniciais();
  }

  async anexos() {
    await esperar(this.latenciaMs / 2);
    this.autor();
    return [...this.listaAnexos()];
  }

  async salvarAnexo(bruto: DadosAnexo) {
    await esperar(this.latenciaMs / 2);
    const autor = this.autor();
    if (!autor.admin) throw new ErroRegra("sem-permissao", "Só administradores gerenciam os anexos.");
    const dados = validarAnexo(bruto);
    const atual = [...this.listaAnexos()];
    const atualizadoEm = new Date().toISOString();

    if (bruto.id) {
      const i = atual.findIndex((a) => a.id === bruto.id);
      if (i < 0) throw new ErroRegra("sem-datas", "Anexo não encontrado.");
      const salvo: Anexo = { id: bruto.id, ...dados, atualizadoEm };
      atual[i] = salvo;
      this.banco.anexos = atual;
      this.salvar();
      return salvo;
    }

    if (atual.length >= MAX_ANEXOS)
      throw new ErroRegra("dados-invalidos", `No máximo ${MAX_ANEXOS} anexos.`);
    const salvo: Anexo = {
      id: `d_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      ...dados,
      atualizadoEm,
    };
    this.banco.anexos = [...atual, salvo];
    this.salvar();
    return salvo;
  }

  async apagarAnexo(id: string) {
    await esperar(this.latenciaMs / 2);
    if (!this.autor().admin)
      throw new ErroRegra("sem-permissao", "Só administradores gerenciam os anexos.");
    const atual = this.listaAnexos();
    if (!atual.some((a) => a.id === id)) throw new ErroRegra("sem-datas", "Anexo não encontrado.");
    this.banco.anexos = atual.filter((a) => a.id !== id);
    this.salvar();
    return [...this.banco.anexos];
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
    const atualizada = cancelarReserva(
      this.banco.reservas[i],
      this.autor(),
      SEMESTRE,
      this.hoje(),
      datas,
    );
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
