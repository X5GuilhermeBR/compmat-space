/**
 * Mapa de Mesas · API em Google Apps Script sobre a Google Planilha.
 *
 * Abas: `usuarios`, `reservas`, `config`, `feriados`, `orientadores`, `avisos`, `estoque` e `anexos` (crie as que faltam rodando
 * `setup()`; as de avisos, estoque e anexos também são criadas sozinhas no primeiro uso).
 * Publicação: Implantar → Nova implantação → App da Web, executar como "Eu", acesso "Qualquer pessoa".
 * Propriedade do script obrigatória: GOOGLE_CLIENT_ID (o mesmo VITE_GOOGLE_CLIENT_ID da página).
 * Opcional: PLANILHA_ID, quando o script não estiver vinculado à planilha.
 *
 * Toda chamada é um POST com `Content-Type: text/plain` e corpo JSON:
 *   { "acao": "eu" | "ocupacao" | "usuarios" | "todosUsuarios" | "habilitar" | "avisos" | "publicarAviso" | "apagarAviso" | "estoque" | "salvarEstoque"
 *            | "anexos" | "salvarAnexo" | "apagarAnexo" | "orientadores" | "reservar" | "cancelar",
 *     "token": "<ID token do Google>", ... }
 * Resposta: { "ok": true, "dados": ... } ou { "ok": false, "erro": { "codigo", "mensagem", "conflitos"? } }.
 *
 * As regras replicam src/domain/regras.ts, src/domain/reservas.ts e src/domain/calendario.ts.
 * Se mudar uma regra lá, mude aqui também.
 */

// ---------------------------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------------------------

var FUSO = "America/Sao_Paulo";
var TURNOS = ["manha", "tarde", "noite"];
var NIVEIS = ["mestrado", "doutorado"];
var MODOS = ["unico", "avulsas", "periodo", "semana", "intervalo"];
/** Igual a src/config/planta.ts: baias de 1 a 21. */
var TOTAL_BAIAS = 21;
/** Quantas reservas com dias pela frente cada discente pode ter ao mesmo tempo. Administradores não têm limite. */
var MAX_RESERVAS_ATIVAS = 2;

var COLUNAS = {
  usuarios: ["email", "nome_google", "habilitado", "admin", "criado_em", "ultimo_acesso", "foto"],
  reservas: [
    "id",
    "semestre",
    "baia",
    "nome_discente",
    "nivel",
    "orientador",
    "email_discente",
    "criado_por",
    "turnos",
    "modo",
    "inicio",
    "fim",
    "dias_semana",
    "intervalo",
    "datas",
    "excecoes",
    "status",
    "criado_em",
    "atualizado_em",
  ],
  config: ["chave", "valor", "descricao"],
  feriados: ["data", "descricao"],
  orientadores: ["nome"],
  avisos: ["id", "texto", "criado_por", "nome_autor", "criado_em"],
  estoque: ["item", "quantidade", "observacao", "aviso_falta"],
  anexos: ["id", "titulo", "descricao", "url", "categoria", "atualizado_em", "atualizado_por"],
  calendario: ["id", "titulo", "tipo", "data", "data_fim", "disciplina", "descricao", "horario", "atualizado_em", "atualizado_por"],
};

var TIPOS_EVENTO = ["prova", "entrega", "defesa", "prazo", "evento"];
var MAX_EVENTOS_ACADEMICOS = 100;
var MAX_TITULO_EVENTO = 120;
var MAX_DISCIPLINA_EVENTO = 80;
var MAX_DESCRICAO_EVENTO = 320;
var MAX_HORARIO_EVENTO = 40;

/** Igual a src/domain/estoque.ts. */
var MAX_ITENS_ESTOQUE = 8;
var MAX_NOME_ITEM = 40;
var MAX_OBS_ITEM = 80;
var MAX_QUANTIDADE = 999;

/** Igual a src/domain/anexos.ts. */
var MAX_ANEXOS = 50;
var MAX_TITULO_ANEXO = 120;
var MAX_DESCRICAO_ANEXO = 280;
var MAX_CATEGORIA_ANEXO = 40;
var MAX_URL_ANEXO = 1000;

/** Linhas com que as abas nascem. */
var LINHAS_PADRAO = {
  estoque: [
    ["Galões de água", "0", "", ""],
    ["Pacotes de café", "0", "", ""],
  ],
  anexos: [
    [
      "deliberacao-uerj-12-2023",
      "Deliberação UERJ nº12/2023",
      "Regulamento do PPG-CompMat (IME/UERJ): normas gerais, créditos, qualificação e defesa.",
      "https://ccomp.ime.uerj.br/wp-content/uploads/2023/07/Delibera%C3%A7%C3%A3o-UERJ-12-2023.pdf",
      "",
      "2026-12-25T00:00:00.000Z",
      "",
    ],
  ],
  calendario: [
    ["cal_aula_inaugural", "Início das aulas e Aula Inaugural 2027/1", "evento", "2027-03-01", "", "PPG-CompMat", "Boas-vindas aos ingressantes e apresentação das linhas de pesquisa.", "14h – 16h", "2027-02-20T12:00:00.000Z", ""],
    ["cal_semana_p1", "Semana de Avaliações Parciais (P1)", "prova", "2027-04-26", "2027-04-30", "Disciplinas 2027/1", "Primeira rodada de provas das disciplinas do semestre.", "", "2027-02-20T12:00:00.000Z", ""],
    ["cal_trabalhos_finais", "Entrega dos Trabalhos Finais de Disciplina", "entrega", "2027-06-28", "", "Disciplinas 2027/1", "Prazo unificado para envio dos projetos finais.", "Até 23h59", "2027-02-20T12:00:00.000Z", ""],
    ["cal_semana_p2", "Semana de Avaliações Finais (P2)", "prova", "2027-07-05", "2027-07-09", "Disciplinas 2027/1", "Avaliações finais escritas do semestre.", "", "2027-02-20T12:00:00.000Z", ""],
  ],
};

/** Mural da tela inicial: até 3 avisos de texto, publicados por admins. */
var MAX_AVISOS = 3;
var MAX_TEXTO_AVISO = 280;

/** Valores usados quando a aba `config` não informa a chave. */
var CONFIG_PADRAO = {
  semestre: "2027-1",
  inicio: "2027-03-01",
  fim: "2027-07-31",
  dias_letivos: "1;2;3;4;5",
  turno_manha: "08:00-12:00",
  turno_tarde: "12:00-18:00",
  turno_noite: "18:00-22:00",
  dominios: "gmail.com",
};

var CONFIG_DESCRICAO = {
  semestre: "Identificador do semestre gravado em cada reserva",
  inicio: "Primeiro dia do semestre (AAAA-MM-DD)",
  fim: "Último dia do semestre (AAAA-MM-DD)",
  dias_letivos: "Dias com expediente, 0 = domingo … 6 = sábado",
  turno_manha: "Horário da manhã (informativo)",
  turno_tarde: "Horário da tarde (informativo)",
  turno_noite: "Horário da noite (informativo)",
  dominios: "Domínios de e-mail aceitos no login, separados por ;",
};

var FERIADOS_PADRAO = [
  ["2027-03-26", "Sexta-feira Santa"],
  ["2027-04-21", "Tiradentes"],
  ["2027-05-27", "Corpus Christi"],
];

// ---------------------------------------------------------------------------------------------
// Entrada HTTP
// ---------------------------------------------------------------------------------------------

function ErroApi(codigo, mensagem, conflitos) {
  this.codigo = codigo;
  this.mensagem = mensagem;
  this.conflitos = conflitos || [];
}

function erro(codigo, mensagem, conflitos) {
  return new ErroApi(codigo, mensagem, conflitos);
}

function responder(corpo) {
  return ContentService.createTextOutput(JSON.stringify(corpo)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return responder({ ok: true, dados: { servico: "mapa-baias", versao: 1 } });
}

function doPost(e) {
  try {
    var corpo;
    try {
      corpo = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    } catch (_) {
      throw erro("dados-invalidos", "Corpo da requisição não é um JSON válido.");
    }
    return responder({ ok: true, dados: executar(corpo) });
  } catch (err) {
    if (err instanceof ErroApi) {
      var resposta = { codigo: err.codigo, mensagem: err.mensagem };
      if (err.conflitos.length) resposta.conflitos = err.conflitos;
      return responder({ ok: false, erro: resposta });
    }
    console.error(err && err.stack ? err.stack : err);
    return responder({ ok: false, erro: { codigo: "erro-interno", mensagem: "Erro inesperado no servidor. Tente de novo em instantes." } });
  }
}

function executar(corpo) {
  var acao = corpo.acao;
  var acoes = {
    eu: acaoEu,
    ocupacao: acaoOcupacao,
    usuarios: acaoUsuarios,
    todosUsuarios: acaoTodosUsuarios,
    habilitar: acaoHabilitar,
    avisos: acaoAvisos,
    publicarAviso: acaoPublicarAviso,
    apagarAviso: acaoApagarAviso,
    estoque: acaoEstoque,
    salvarEstoque: acaoSalvarEstoque,
    avisarEstoque: acaoAvisarEstoque,
    anexos: acaoAnexos,
    salvarAnexo: acaoSalvarAnexo,
    apagarAnexo: acaoApagarAnexo,
    calendario: acaoCalendario,
    salvarEventoCalendario: acaoSalvarEventoCalendario,
    apagarEventoCalendario: acaoApagarEventoCalendario,
    orientadores: acaoOrientadores,
    reservar: acaoReservar,
    cancelar: acaoCancelar,
  };
  if (!acoes[acao]) throw erro("dados-invalidos", "Ação desconhecida.");
  var config = lerConfig();
  var identidade = validarToken(corpo.token, config);
  return acoes[acao](corpo, identidade, config);
}

// ---------------------------------------------------------------------------------------------
// Autenticação: ID token do Google Identity Services
// ---------------------------------------------------------------------------------------------

/**
 * Valida o ID token pelo endpoint tokeninfo do Google (que confere assinatura e validade)
 * e checa aud, iss, email_verified e domínio. O resultado fica em cache até o token expirar.
 */
function validarToken(token, config) {
  if (!token || typeof token !== "string") throw erro("nao-autenticado", "Entre com sua conta Google.");

  var clientId = PropertiesService.getScriptProperties().getProperty("GOOGLE_CLIENT_ID");
  if (!clientId) throw erro("erro-interno", "O servidor não tem GOOGLE_CLIENT_ID configurado.");

  var cache = CacheService.getScriptCache();
  var chave = "tk:" + hashHex(token);
  var agoraS = Math.floor(Date.now() / 1000);
  var claims = null;

  var emCache = cache.get(chave);
  if (emCache) claims = JSON.parse(emCache);

  if (!claims) {
    var resp = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(token), {
      muteHttpExceptions: true,
    });
    if (resp.getResponseCode() !== 200) throw erro("nao-autenticado", "Sua sessão expirou. Entre novamente.");
    claims = JSON.parse(resp.getContentText());
    var ttl = Math.min(Number(claims.exp) - agoraS, 21600);
    if (ttl > 0) cache.put(chave, JSON.stringify(claims), ttl);
  }

  if (claims.aud !== clientId) throw erro("nao-autenticado", "Token emitido para outro aplicativo.");
  if (claims.iss !== "accounts.google.com" && claims.iss !== "https://accounts.google.com") {
    throw erro("nao-autenticado", "Token com emissor inválido.");
  }
  if (!(Number(claims.exp) > agoraS)) throw erro("nao-autenticado", "Sua sessão expirou. Entre novamente.");
  if (String(claims.email_verified) !== "true") throw erro("sem-permissao", "Seu e-mail Google não está verificado.");

  var email = String(claims.email || "").trim().toLowerCase();
  var dominio = email.split("@")[1] || "";
  if (config.dominios.indexOf(dominio) < 0) {
    throw erro("sem-permissao", "Use uma conta " + config.dominios.map(function (d) { return "@" + d; }).join(" ou ") + ".");
  }
  return { email: email, nome: String(claims.name || email.split("@")[0]), foto: String(claims.picture || "") };
}

function hashHex(texto) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8);
  return bytes
    .map(function (b) {
      var h = (b < 0 ? b + 256 : b).toString(16);
      return h.length === 1 ? "0" + h : h;
    })
    .join("");
}

// ---------------------------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------------------------

/**
 * Perfil do usuário logado. No primeiro acesso, cria o usuário com habilitado = não.
 * A cada login atualiza `ultimo_acesso` e a `foto` do Google (o endereço da foto muda com o tempo).
 */
function acaoEu(_corpo, id) {
  return comTrava(function () {
    garantirColuna("usuarios", "foto");
    var tabela = lerTabela("usuarios");
    var linha = encontrarLinha(tabela, "email", id.email);
    var instante = new Date().toISOString();
    if (!linha) {
      anexarLinha("usuarios", { email: id.email, nome_google: id.nome, habilitado: "não", admin: "não", criado_em: instante, ultimo_acesso: instante, foto: id.foto });
      return comFoto({ email: id.email, nome: id.nome, habilitado: false, admin: false }, id.foto);
    }
    linha.valores.ultimo_acesso = instante;
    if (id.foto) linha.valores.foto = id.foto;
    gravarLinha("usuarios", tabela, linha);
    return paraUsuario(linha.valores);
  });
}

function comFoto(usuario, foto) {
  if (foto) usuario.foto = foto;
  return usuario;
}

function acaoOcupacao(_corpo, id, config) {
  var autor = exigirHabilitado(id);
  var fotos = {};
  lerUsuarios().forEach(function (u) {
    if (u.foto) fotos[u.email] = u.foto;
  });
  var reservas = lerReservas(config)
    .filter(function (r) {
      return r.status === "ativa";
    })
    .map(function (r) {
      return comFotoDiscente(r, fotos[r.emailDiscente]);
    });
  return filtrarPrivacidade(reservas, autor);
}

function comFotoDiscente(reserva, foto) {
  if (foto) reserva.fotoDiscente = foto;
  return reserva;
}

/** Lista fechada de orientadores (aba `orientadores`). Vazia = campo livre. */
function acaoOrientadores(_corpo, id) {
  exigirHabilitado(id);
  return lerOrientadores();
}

function lerOrientadores() {
  if (!planilha().getSheetByName("orientadores")) return [];
  var nomes = lerTabela("orientadores").linhas.map(function (l) {
    return String(l.valores.nome || "").trim();
  });
  return unicas(nomes.filter(Boolean)).sort(function (a, b) {
    return a.localeCompare(b);
  });
}

function acaoUsuarios(_corpo, id) {
  var autor = exigirHabilitado(id);
  if (!autor.admin) throw erro("sem-permissao", "Só administradores veem a lista de usuários.");
  return lerUsuarios()
    .filter(function (u) {
      return u.habilitado;
    })
    .sort(function (a, b) {
      return a.nome.localeCompare(b.nome);
    });
}

function acaoReservar(corpo, id, config) {
  var pedido = validarPedido(corpo.pedido);
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    var usuarios = lerUsuarios();
    var reservas = lerReservas(config);
    // O nome vem sempre do cadastro (aba usuarios), nunca do que a página mandou: ninguém se passa por outra pessoa.
    var discente = usuarios.filter(function (u) {
      return u.email === pedido.emailDiscente;
    })[0];
    if (discente) pedido.nomeDiscente = discente.nome;
    var orientadores = lerOrientadores();
    if (pedido.orientador && orientadores.length && orientadores.indexOf(pedido.orientador.trim()) < 0) {
      throw erro("dados-invalidos", "Escolha o orientador na lista.");
    }
    var plano = planejarReserva(pedido, { autor: autor, usuarios: usuarios, reservas: reservas, semestre: config.semestre, hoje: hojeNaSala() });

    var instante = new Date().toISOString();
    var reserva = {
      id: "r_" + Utilities.getUuid().replace(/-/g, "").slice(0, 12),
      semestre: config.semestre.id,
      baia: pedido.baia,
      nomeDiscente: pedido.nomeDiscente.trim(),
      nivel: pedido.nivel,
      orientador: pedido.orientador ? pedido.orientador.trim() || undefined : undefined,
      emailDiscente: pedido.emailDiscente,
      criadoPor: autor.email,
      turnos: pedido.turnos.slice(),
      regra: pedido.regra,
      excecoes: plano.excecoes,
      status: "ativa",
      criadoEm: instante,
      atualizadoEm: instante,
    };
    anexarLinha("reservas", deReserva(reserva));
    return { reserva: comFotoDiscente(reserva, discente && discente.foto), ocupadas: plano.ocupadas };
  });
}

function acaoCancelar(corpo, id, config) {
  if (!corpo.id || typeof corpo.id !== "string") throw erro("dados-invalidos", "Informe a reserva.");
  var datas = corpo.datas;
  if (datas !== undefined && datas !== null) {
    if (!Array.isArray(datas) || !datas.every(ehDataIso)) throw erro("dados-invalidos", "Datas inválidas.");
  } else {
    datas = undefined;
  }
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    var tabela = lerTabela("reservas");
    var linha = encontrarLinha(tabela, "id", corpo.id);
    if (!linha) throw erro("sem-datas", "Reserva não encontrada.");
    var atualizada = cancelarReserva(paraReserva(linha.valores), autor, config.semestre, hojeNaSala(), datas);
    var valores = deReserva(atualizada);
    for (var k in valores) linha.valores[k] = valores[k];
    gravarLinha("reservas", tabela, linha);
    return atualizada;
  });
}

/** Todos os cadastrados (pendentes primeiro), com datas de cadastro e último acesso. Só admin. */
function acaoTodosUsuarios(_corpo, id) {
  var autor = exigirHabilitado(id);
  if (!autor.admin) throw erro("sem-permissao", "Só administradores gerenciam usuários.");
  return lerTabela("usuarios")
    .linhas.map(function (l) {
      var u = paraUsuario(l.valores);
      if (l.valores.criado_em) u.criadoEm = l.valores.criado_em;
      if (l.valores.ultimo_acesso) u.ultimoAcesso = l.valores.ultimo_acesso;
      return u;
    })
    .sort(function (a, b) {
      return a.habilitado === b.habilitado ? a.nome.localeCompare(b.nome) : a.habilitado ? 1 : -1;
    });
}

/** Libera ou bloqueia o acesso de um usuário: { email, habilitado }. Só admin, e nunca a própria conta. */
function acaoHabilitar(corpo, id) {
  var email = String(corpo.email || "").trim().toLowerCase();
  if (!email) throw erro("dados-invalidos", "Informe o usuário.");
  if (typeof corpo.habilitado !== "boolean") throw erro("dados-invalidos", "Informe se o acesso fica liberado ou não.");
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    if (!autor.admin) throw erro("sem-permissao", "Só administradores gerenciam usuários.");
    if (email === autor.email) throw erro("sem-permissao", "Você não pode mudar o acesso da sua própria conta.");
    var tabela = lerTabela("usuarios");
    var linha = encontrarLinha(tabela, "email", email);
    if (!linha) throw erro("discente-inexistente", "Usuário não encontrado.");
    linha.valores.habilitado = corpo.habilitado ? "sim" : "não";
    gravarLinha("usuarios", tabela, linha);
    return paraUsuario(linha.valores);
  });
}

// ---------------------------------------------------------------------------------------------
// Mural de avisos
// ---------------------------------------------------------------------------------------------

/** Cria a aba com o cabeçalho se ela ainda não existir (planilhas criadas antes dela). */
function garantirAba(nome) {
  var ss = planilha();
  if (ss.getSheetByName(nome)) return;
  var sheet = ss.insertSheet(nome);
  var colunas = COLUNAS[nome];
  sheet.getRange(1, 1, 1, colunas.length).setValues([colunas]).setFontWeight("bold");
  sheet.setFrozenRows(1);
  var padrao = LINHAS_PADRAO[nome];
  if (padrao) sheet.getRange(2, 1, padrao.length, colunas.length).setValues(padrao);
}

/** Avisos do mais novo para o mais antigo. */
function lerAvisos() {
  garantirAba("avisos");
  return lerTabela("avisos")
    .linhas.filter(function (l) {
      return l.valores.id && l.valores.texto;
    })
    .map(function (l) {
      return { id: l.valores.id, texto: l.valores.texto, autor: l.valores.nome_autor || undefined, criadoEm: l.valores.criado_em };
    })
    .sort(function (a, b) {
      return String(b.criadoEm).localeCompare(String(a.criadoEm));
    })
    .slice(0, MAX_AVISOS);
}

function acaoAvisos(_corpo, id) {
  exigirHabilitado(id);
  return lerAvisos();
}

function acaoPublicarAviso(corpo, id) {
  var texto = String(corpo.texto || "")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (!texto) throw erro("dados-invalidos", "Escreva o aviso.");
  if (texto.length > MAX_TEXTO_AVISO) throw erro("dados-invalidos", "O aviso pode ter no máximo " + MAX_TEXTO_AVISO + " caracteres.");
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    if (!autor.admin) throw erro("sem-permissao", "Só administradores publicam no mural.");
    if (lerAvisos().length >= MAX_AVISOS) throw erro("limite-avisos", "O mural já tem " + MAX_AVISOS + " avisos. Apague um para publicar outro.");
    var aviso = {
      id: "a_" + Utilities.getUuid().replace(/-/g, "").slice(0, 12),
      texto: texto,
      autor: autor.nome,
      criadoEm: new Date().toISOString(),
    };
    anexarLinha("avisos", { id: aviso.id, texto: texto, criado_por: autor.email, nome_autor: autor.nome, criado_em: aviso.criadoEm });
    return aviso;
  });
}

function acaoApagarAviso(corpo, id) {
  if (!corpo.id || typeof corpo.id !== "string") throw erro("dados-invalidos", "Informe o aviso.");
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    if (!autor.admin) throw erro("sem-permissao", "Só administradores apagam avisos do mural.");
    garantirAba("avisos");
    var tabela = lerTabela("avisos");
    var linha = encontrarLinha(tabela, "id", corpo.id);
    if (!linha) throw erro("sem-datas", "Aviso não encontrado.");
    tabela.sheet.deleteRow(linha.numero);
    return lerAvisos();
  });
}

// ---------------------------------------------------------------------------------------------
// O que tem na sala (água, café...): o admin atualiza pelo app (lápis) ou direto na aba `estoque`
// ---------------------------------------------------------------------------------------------

function acaoEstoque(_corpo, id) {
  exigirHabilitado(id);
  return lerEstoque();
}

/** Valida a lista inteira que o admin mandou. Igual a validarEstoque em src/domain/estoque.ts. */
function validarEstoque(itens) {
  if (!Array.isArray(itens)) throw erro("dados-invalidos", "Lista de itens inválida.");
  if (itens.length > MAX_ITENS_ESTOQUE) throw erro("dados-invalidos", "No máximo " + MAX_ITENS_ESTOQUE + " itens.");
  var vistos = {};
  return itens.map(function (bruto) {
    var item = String((bruto && bruto.item) || "").trim();
    var observacao = String((bruto && bruto.observacao) || "").trim();
    var q = bruto ? bruto.quantidade : null;
    if (!item) throw erro("dados-invalidos", "Dê um nome a cada item.");
    if (item.length > MAX_NOME_ITEM) throw erro("dados-invalidos", "O nome do item pode ter no máximo " + MAX_NOME_ITEM + " caracteres.");
    if (observacao.length > MAX_OBS_ITEM) throw erro("dados-invalidos", "A observação pode ter no máximo " + MAX_OBS_ITEM + " caracteres.");
    if (q !== null && (typeof q !== "number" || q % 1 !== 0 || q < 0 || q > MAX_QUANTIDADE)) throw erro("dados-invalidos", "Quantidade de \"" + item + "\" inválida.");
    var chave = item.toLowerCase();
    if (vistos[chave]) throw erro("dados-invalidos", "\"" + item + "\" aparece duas vezes.");
    vistos[chave] = true;
    return { item: item, quantidade: q, observacao: observacao || undefined };
  });
}

/** Troca o conteúdo da aba pela lista do admin, na ordem em que veio. */
function acaoSalvarEstoque(corpo, id) {
  var itens = validarEstoque(corpo.itens);
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    if (!autor.admin) throw erro("sem-permissao", "Só administradores atualizam o que tem na sala.");
    garantirAba("estoque");
    var tabela = lerTabela("estoque");
    var ultima = tabela.sheet.getLastRow();
    // Limpa em vez de apagar as linhas: o Sheets não deixa apagar todas as que não estão congeladas.
    if (ultima >= 2) tabela.sheet.getRange(2, 1, ultima - 1, tabela.cabecalho.length).clearContent();
    if (itens.length) {
      var linhas = itens.map(function (it) {
        return montarLinha(tabela.cabecalho, { item: it.item, quantidade: it.quantidade === null ? "" : it.quantidade, observacao: it.observacao || "", aviso_falta: "" });
      });
      tabela.sheet.getRange(2, 1, linhas.length, tabela.cabecalho.length).setValues(linhas);
    }
    return lerEstoque();
  });
}

/** Qualquer discente liberado pode avisar rapidamente que um item da sala acabou. */
function acaoAvisarEstoque(corpo, id) {
  var alvo = String(corpo.item || "").trim().toLowerCase();
  if (!alvo) throw erro("dados-invalidos", "Informe o item.");
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    garantirAba("estoque");
    garantirColuna("estoque", "aviso_falta");
    var tabela = lerTabela("estoque");
    var linha = tabela.linhas.filter(function (l) {
      return String(l.valores.item || "").trim().toLowerCase() === alvo;
    })[0];
    if (!linha) throw erro("sem-datas", "Item não encontrado na lista da sala.");
    var primeiroNome = String(autor.nome || "").trim().split(/\s+/)[0] || autor.nome;
    linha.valores.aviso_falta = "Sinalizado por " + primeiroNome;
    gravarLinha("estoque", tabela, linha);
    return lerEstoque();
  });
}

function lerEstoque() {
  garantirAba("estoque");
  return lerTabela("estoque")
    .linhas.filter(function (l) {
      return l.valores.item;
    })
    .map(function (l) {
      var n = parseInt(String(l.valores.quantidade || "").replace(/\D+/g, ""), 10);
      var obj = { item: l.valores.item, quantidade: isNaN(n) ? null : n };
      if (l.valores.observacao) obj.observacao = l.valores.observacao;
      if (l.valores.aviso_falta) obj.avisoFalta = l.valores.aviso_falta;
      return obj;
    });
}

// ---------------------------------------------------------------------------------------------
// Anexos (PDFs e links): só admins criam, editam ou apagam; todos os liberados leem
// ---------------------------------------------------------------------------------------------

function ehUrlAnexoValida(url) {
  if (/^https?:\/\/\S+$/i.test(url)) return true;
  if (/^\.\/documentos\/[^\s]+$/i.test(url) && url.indexOf("..") < 0) return true;
  return false;
}

/** Valida os campos de um anexo. Igual a validarAnexo em src/domain/anexos.ts. */
function validarAnexo(bruto) {
  if (!bruto || typeof bruto !== "object") throw erro("dados-invalidos", "Dados do anexo ausentes.");
  var titulo = String(bruto.titulo || "").replace(/\s+/g, " ").trim();
  var descricao = String(bruto.descricao || "").replace(/\r\n?/g, "\n").trim();
  var url = String(bruto.url || "").trim();
  var categoria = String(bruto.categoria || "").replace(/\s+/g, " ").trim();

  if (!titulo) throw erro("dados-invalidos", "Informe o título do anexo.");
  if (titulo.length > MAX_TITULO_ANEXO) throw erro("dados-invalidos", "O título pode ter no máximo " + MAX_TITULO_ANEXO + " caracteres.");
  if (descricao.length > MAX_DESCRICAO_ANEXO) throw erro("dados-invalidos", "A descrição pode ter no máximo " + MAX_DESCRICAO_ANEXO + " caracteres.");
  if (!url) throw erro("dados-invalidos", "Informe o link do PDF.");
  if (url.length > MAX_URL_ANEXO) throw erro("dados-invalidos", "O link pode ter no máximo " + MAX_URL_ANEXO + " caracteres.");
  if (!ehUrlAnexoValida(url)) throw erro("dados-invalidos", "Use um link https://, http:// ou um caminho ./documentos/arquivo.pdf.");
  if (categoria.length > MAX_CATEGORIA_ANEXO) throw erro("dados-invalidos", "A categoria pode ter no máximo " + MAX_CATEGORIA_ANEXO + " caracteres.");

  var limpo = { titulo: titulo, url: url };
  if (descricao) limpo.descricao = descricao;
  if (categoria) limpo.categoria = categoria;
  return limpo;
}

function paraAnexo(v) {
  var anexo = { id: v.id, titulo: v.titulo, url: v.url };
  if (v.descricao) anexo.descricao = v.descricao;
  if (v.categoria) anexo.categoria = v.categoria;
  if (v.atualizado_em) anexo.atualizadoEm = v.atualizado_em;
  return anexo;
}

function lerAnexos() {
  garantirAba("anexos");
  return lerTabela("anexos")
    .linhas.filter(function (l) {
      return l.valores.id && l.valores.titulo && l.valores.url;
    })
    .map(function (l) {
      return paraAnexo(l.valores);
    });
}

function acaoAnexos(_corpo, id) {
  exigirHabilitado(id);
  return lerAnexos();
}

function acaoSalvarAnexo(corpo, id) {
  var bruto = corpo.anexo;
  if (bruto && bruto.id !== undefined && bruto.id !== null && typeof bruto.id !== "string") {
    throw erro("dados-invalidos", "Identificador de anexo inválido.");
  }
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    if (!autor.admin) throw erro("sem-permissao", "Só administradores gerenciam os anexos.");
    var dados = validarAnexo(bruto);
    garantirAba("anexos");
    var tabela = lerTabela("anexos");
    var atualizadoEm = new Date().toISOString();
    var linhaId = bruto.id ? String(bruto.id).trim() : "";

    if (linhaId) {
      var linha = encontrarLinha(tabela, "id", linhaId);
      if (!linha) throw erro("sem-datas", "Anexo não encontrado.");
      linha.valores.titulo = dados.titulo;
      linha.valores.descricao = dados.descricao || "";
      linha.valores.url = dados.url;
      linha.valores.categoria = dados.categoria || "";
      linha.valores.atualizado_em = atualizadoEm;
      linha.valores.atualizado_por = autor.email;
      gravarLinha("anexos", tabela, linha);
      return paraAnexo(linha.valores);
    }

    if (lerAnexos().length >= MAX_ANEXOS) throw erro("dados-invalidos", "No máximo " + MAX_ANEXOS + " anexos.");
    var novo = {
      id: "d_" + Utilities.getUuid().replace(/-/g, "").slice(0, 12),
      titulo: dados.titulo,
      descricao: dados.descricao || "",
      url: dados.url,
      categoria: dados.categoria || "",
      atualizado_em: atualizadoEm,
      atualizado_por: autor.email,
    };
    anexarLinha("anexos", novo);
    return paraAnexo(novo);
  });
}

function acaoApagarAnexo(corpo, id) {
  if (!corpo.id || typeof corpo.id !== "string") throw erro("dados-invalidos", "Informe o anexo.");
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    if (!autor.admin) throw erro("sem-permissao", "Só administradores gerenciam os anexos.");
    garantirAba("anexos");
    var tabela = lerTabela("anexos");
    var linha = encontrarLinha(tabela, "id", corpo.id);
    if (!linha) throw erro("sem-datas", "Anexo não encontrado.");
    tabela.sheet.deleteRow(linha.numero);
    return lerAnexos();
  });
}

// ---------------------------------------------------------------------------------------------
// Calendário Acadêmico (provas, entregas, qualificações/defesas, prazos e eventos)
// ---------------------------------------------------------------------------------------------

function validarEventoCalendario(bruto) {
  if (!bruto || typeof bruto !== "object") throw erro("dados-invalidos", "Dados da atividade ausentes.");
  var titulo = String(bruto.titulo || "").replace(/\s+/g, " ").trim();
  var tipo = String(bruto.tipo || "").trim();
  var data = normalizarData(bruto.data);
  var dataFim = bruto.dataFim ? normalizarData(bruto.dataFim) : "";
  var disciplina = String(bruto.disciplina || "").replace(/\s+/g, " ").trim();
  var descricao = String(bruto.descricao || "").replace(/\r\n?/g, "\n").trim();
  var horario = String(bruto.horario || "").replace(/\s+/g, " ").trim();

  if (!titulo) throw erro("dados-invalidos", "Informe o título da atividade acadêmica.");
  if (titulo.length > MAX_TITULO_EVENTO) throw erro("dados-invalidos", "O título pode ter no máximo " + MAX_TITULO_EVENTO + " caracteres.");
  if (TIPOS_EVENTO.indexOf(tipo) < 0) throw erro("dados-invalidos", "Escolha uma categoria pedagógica válida.");
  if (!ehDataIso(data)) throw erro("dados-invalidos", "Informe uma data válida.");
  if (bruto.dataFim && !ehDataIso(dataFim)) throw erro("dados-invalidos", "A data final é inválida.");
  if (dataFim && dataFim < data) throw erro("dados-invalidos", "A data final não pode ser anterior à data inicial.");
  if (disciplina.length > MAX_DISCIPLINA_EVENTO) throw erro("dados-invalidos", "A disciplina pode ter no máximo " + MAX_DISCIPLINA_EVENTO + " caracteres.");
  if (descricao.length > MAX_DESCRICAO_EVENTO) throw erro("dados-invalidos", "A descrição pode ter no máximo " + MAX_DESCRICAO_EVENTO + " caracteres.");
  if (horario.length > MAX_HORARIO_EVENTO) throw erro("dados-invalidos", "O horário pode ter no máximo " + MAX_HORARIO_EVENTO + " caracteres.");

  return {
    titulo: titulo,
    tipo: tipo,
    data: data,
    dataFim: dataFim && dataFim !== data ? dataFim : "",
    disciplina: disciplina,
    descricao: descricao,
    horario: horario,
  };
}

function paraEventoCalendario(v) {
  var data = normalizarData(v.data);
  var dataFim = normalizarData(v.data_fim);
  var ev = { id: v.id, titulo: v.titulo, tipo: TIPOS_EVENTO.indexOf(v.tipo) >= 0 ? v.tipo : "evento", data: data };
  if (dataFim && dataFim !== data) ev.dataFim = dataFim;
  if (v.disciplina) ev.disciplina = v.disciplina;
  if (v.descricao) ev.descricao = v.descricao;
  if (v.horario) ev.horario = v.horario;
  if (v.atualizado_em) ev.atualizadoEm = v.atualizado_em;
  return ev;
}

function lerCalendario() {
  garantirAba("calendario");
  return lerTabela("calendario")
    .linhas.filter(function (l) {
      return l.valores.id && l.valores.titulo && normalizarData(l.valores.data);
    })
    .map(function (l) {
      return paraEventoCalendario(l.valores);
    })
    .sort(function (a, b) {
      return a.data < b.data ? -1 : a.data > b.data ? 1 : 0;
    });
}

function acaoCalendario(_corpo, id) {
  exigirHabilitado(id);
  return lerCalendario();
}

function acaoSalvarEventoCalendario(corpo, id) {
  var bruto = corpo.evento;
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    if (!autor.admin) throw erro("sem-permissao", "Só administradores gerenciam o calendário acadêmico.");
    var dados = validarEventoCalendario(bruto);
    garantirAba("calendario");
    var tabela = lerTabela("calendario");
    var atualizadoEm = new Date().toISOString();
    var linhaId = bruto && bruto.id ? String(bruto.id).trim() : "";

    if (linhaId) {
      var linha = encontrarLinha(tabela, "id", linhaId);
      if (!linha) throw erro("sem-datas", "Atividade não encontrada.");
      linha.valores.titulo = dados.titulo;
      linha.valores.tipo = dados.tipo;
      linha.valores.data = dados.data;
      linha.valores.data_fim = dados.dataFim;
      linha.valores.disciplina = dados.disciplina;
      linha.valores.descricao = dados.descricao;
      linha.valores.horario = dados.horario;
      linha.valores.atualizado_em = atualizadoEm;
      linha.valores.atualizado_por = autor.email;
      gravarLinha("calendario", tabela, linha);
      return paraEventoCalendario(linha.valores);
    }

    if (lerCalendario().length >= MAX_EVENTOS_ACADEMICOS) {
      throw erro("dados-invalidos", "No máximo " + MAX_EVENTOS_ACADEMICOS + " atividades no calendário.");
    }
    var novo = {
      id: "cal_" + Utilities.getUuid().replace(/-/g, "").slice(0, 12),
      titulo: dados.titulo,
      tipo: dados.tipo,
      data: dados.data,
      data_fim: dados.dataFim,
      disciplina: dados.disciplina,
      descricao: dados.descricao,
      horario: dados.horario,
      atualizado_em: atualizadoEm,
      atualizado_por: autor.email,
    };
    anexarLinha("calendario", novo);
    return paraEventoCalendario(novo);
  });
}

function acaoApagarEventoCalendario(corpo, id) {
  if (!corpo.id || typeof corpo.id !== "string") throw erro("dados-invalidos", "Informe a atividade.");
  return comTrava(function () {
    var autor = exigirHabilitado(id);
    if (!autor.admin) throw erro("sem-permissao", "Só administradores gerenciam o calendário acadêmico.");
    garantirAba("calendario");
    var tabela = lerTabela("calendario");
    var linha = encontrarLinha(tabela, "id", corpo.id);
    if (!linha) throw erro("sem-datas", "Atividade não encontrada.");
    tabela.sheet.deleteRow(linha.numero);
    return lerCalendario();
  });
}

function exigirHabilitado(id) {
  var u = lerUsuarios().filter(function (x) {
    return x.email === id.email;
  })[0];
  if (!u) throw erro("nao-habilitado", "Sua sessão expirou. Entre novamente.");
  if (!u.habilitado) throw erro("nao-habilitado", "Seu acesso ainda não foi liberado.");
  return u;
}

function comTrava(fn) {
  var trava = LockService.getScriptLock();
  if (!trava.tryLock(20000)) throw erro("erro-interno", "O servidor está ocupado. Tente de novo em instantes.");
  try {
    return fn();
  } finally {
    trava.releaseLock();
  }
}

// ---------------------------------------------------------------------------------------------
// Validação do pedido (o servidor não confia no que vem da página)
// ---------------------------------------------------------------------------------------------

function ehDataIso(d) {
  return typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
}

function validarPedido(p) {
  var invalido = function (msg) {
    return erro("dados-invalidos", msg);
  };
  if (!p || typeof p !== "object") throw invalido("Pedido de reserva ausente.");
  if (typeof p.emailDiscente !== "string" || !p.emailDiscente) throw invalido("Informe o discente.");
  if (p.nomeDiscente !== undefined && typeof p.nomeDiscente !== "string") throw invalido("Nome do discente inválido.");
  if (p.orientador !== undefined && p.orientador !== null && typeof p.orientador !== "string") throw invalido("Orientador inválido.");
  if (typeof p.baia !== "number") throw invalido("Mesa inexistente.");
  if (!Array.isArray(p.turnos) || !p.turnos.every(function (t) { return TURNOS.indexOf(t) >= 0; })) throw invalido("Turno inválido.");

  var r = p.regra;
  if (!r || MODOS.indexOf(r.modo) < 0) throw invalido("Regra de recorrência inválida.");
  var regra;
  if (r.modo === "unico") {
    if (!ehDataIso(r.data)) throw invalido("Data inválida.");
    regra = { modo: "unico", data: r.data };
  } else if (r.modo === "avulsas") {
    if (!Array.isArray(r.datas) || !r.datas.every(ehDataIso)) throw invalido("Datas inválidas.");
    regra = { modo: "avulsas", datas: r.datas.slice() };
  } else {
    if (!ehDataIso(r.inicio) || !ehDataIso(r.fim)) throw invalido("Período inválido.");
    regra = { modo: r.modo, inicio: r.inicio, fim: r.fim };
    if (r.modo === "semana") {
      if (!Array.isArray(r.diasSemana) || !r.diasSemana.every(function (d) { return d === Math.floor(d) && d >= 0 && d <= 6; })) {
        throw invalido("Dias da semana inválidos.");
      }
      regra.diasSemana = r.diasSemana.slice();
    }
    if (r.modo === "intervalo") {
      if (typeof r.intervalo !== "number" || !(r.intervalo >= 1)) throw invalido("Intervalo inválido.");
      regra.intervalo = Math.floor(r.intervalo);
    }
  }

  return {
    emailDiscente: p.emailDiscente.trim().toLowerCase(),
    nomeDiscente: p.nomeDiscente || "",
    nivel: p.nivel,
    orientador: p.orientador || undefined,
    baia: p.baia,
    turnos: p.turnos.filter(function (t, i) { return p.turnos.indexOf(t) === i; }),
    regra: regra,
    aceitarParcial: p.aceitarParcial === true,
  };
}

// ---------------------------------------------------------------------------------------------
// Regras (réplica de src/domain)
// ---------------------------------------------------------------------------------------------

function paraUTC(data) {
  var p = data.split("-").map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2]));
}

function somarDias(data, dias) {
  return new Date(paraUTC(data).getTime() + dias * 86400000).toISOString().slice(0, 10);
}

function diaSemana(data) {
  return paraUTC(data).getUTCDay();
}

function hojeNaSala() {
  return Utilities.formatDate(new Date(), FUSO, "yyyy-MM-dd");
}

function ehDiaLetivo(sem, data) {
  return (
    data >= sem.inicio &&
    data <= sem.fim &&
    sem.diasLetivos.indexOf(diaSemana(data)) >= 0 &&
    !sem.feriados.some(function (f) {
      return f.data === data;
    })
  );
}

function diasLetivos(sem, inicio, fim) {
  var de = inicio < sem.inicio ? sem.inicio : inicio;
  var ate = fim > sem.fim ? sem.fim : fim;
  var lista = [];
  for (var d = de; d <= ate; d = somarDias(d, 1)) if (ehDiaLetivo(sem, d)) lista.push(d);
  return lista;
}

function unicas(lista) {
  return lista.filter(function (x, i) {
    return lista.indexOf(x) === i;
  });
}

function expandirRegra(regra, sem) {
  switch (regra.modo) {
    case "unico":
      return ehDiaLetivo(sem, regra.data) ? [regra.data] : [];
    case "avulsas":
      return unicas(regra.datas)
        .filter(function (d) {
          return ehDiaLetivo(sem, d);
        })
        .sort();
    case "periodo":
      return diasLetivos(sem, regra.inicio, regra.fim);
    case "semana":
      return diasLetivos(sem, regra.inicio, regra.fim).filter(function (d) {
        return regra.diasSemana.indexOf(diaSemana(d)) >= 0;
      });
    case "intervalo": {
      var passo = Math.max(1, Math.floor(regra.intervalo));
      return diasLetivos(sem, regra.inicio, regra.fim).filter(function (_, i) {
        return i % passo === 0;
      });
    }
  }
  return [];
}

function datasDaReserva(reserva, sem) {
  if (reserva.status !== "ativa") return [];
  return expandirRegra(reserva.regra, sem).filter(function (d) {
    return reserva.excecoes.indexOf(d) < 0;
  });
}

function datasFuturas(reserva, sem, hoje) {
  return datasDaReserva(reserva, sem).filter(function (d) {
    return d >= hoje;
  });
}

function conflitos(pedido, reservas, sem) {
  var lista = [];
  reservas.forEach(function (r) {
    if (r.status !== "ativa" || r.baia !== pedido.baia) return;
    var turnos = r.turnos.filter(function (t) {
      return pedido.turnos.indexOf(t) >= 0;
    });
    if (!turnos.length) return;
    datasDaReserva(r, sem).forEach(function (d) {
      if (pedido.datas.indexOf(d) >= 0) turnos.forEach(function (t) { lista.push({ data: d, turno: t, reserva: r }); });
    });
  });
  return lista.sort(function (a, b) {
    return a.data < b.data ? -1 : a.data > b.data ? 1 : 0;
  });
}

function baiaDoDiscente(reservas, email, sem, hoje) {
  var r = reservas.filter(function (x) {
    return x.emailDiscente === email && datasFuturas(x, sem, hoje).length > 0;
  })[0];
  return r ? r.baia : null;
}

function planejarReserva(pedido, ctx) {
  var autor = ctx.autor;
  var sem = ctx.semestre;
  var hoje = ctx.hoje;

  if (!autor.habilitado) throw erro("nao-habilitado", "Seu acesso ainda não foi liberado.");
  if (pedido.emailDiscente !== autor.email && !autor.admin) throw erro("sem-permissao", "Só administradores reservam para outra pessoa.");
  var discente = ctx.usuarios.filter(function (u) {
    return u.email === pedido.emailDiscente;
  })[0];
  if (!discente || !discente.habilitado) throw erro("discente-inexistente", "Só é possível reservar para usuários cadastrados e liberados.");
  if (!pedido.nomeDiscente.trim()) throw erro("dados-invalidos", "Informe o nome do discente.");
  if (NIVEIS.indexOf(pedido.nivel) < 0) throw erro("dados-invalidos", "Informe se é mestrado ou doutorado.");
  if (pedido.baia !== Math.floor(pedido.baia) || pedido.baia < 1 || pedido.baia > TOTAL_BAIAS) throw erro("dados-invalidos", "Mesa inexistente.");
  if (!pedido.turnos.length) throw erro("dados-invalidos", "Escolha pelo menos um turno.");

  var daRegra = expandirRegra(pedido.regra, sem);
  var futuras = daRegra.filter(function (d) {
    return d >= hoje;
  });
  if (!futuras.length) throw erro("sem-datas", "Essa regra não tem nenhum dia letivo a partir de hoje.");

  // Limite de reservas com dias pela frente por discente (administradores não têm limite).
  var ativas = ctx.reservas.filter(function (r) {
    return r.emailDiscente === pedido.emailDiscente && datasFuturas(r, sem, hoje).length > 0;
  });
  if (!autor.admin && ativas.length >= MAX_RESERVAS_ATIVAS) {
    throw erro("limite-reservas", "Você já tem " + MAX_RESERVAS_ATIVAS + " reservas ativas, o máximo por pessoa. Cancele uma em Minhas reservas para fazer outra.");
  }

  var baiaAtual = baiaDoDiscente(ctx.reservas, pedido.emailDiscente, sem, hoje);
  if (baiaAtual !== null && baiaAtual !== pedido.baia) {
    var quem = pedido.emailDiscente === autor.email ? "Você já usa" : discente.nome + " já usa";
    throw erro("outra-baia", quem + " a mesa " + baiaAtual + " neste semestre. Cada discente usa uma única mesa.");
  }

  var lista = conflitos({ baia: pedido.baia, turnos: pedido.turnos, datas: futuras }, ctx.reservas, sem);
  var ocupadas = unicas(lista.map(function (c) { return c.data; })).sort();
  var datas = futuras.filter(function (d) {
    return ocupadas.indexOf(d) < 0;
  });

  var conflitosVisiveis = function () {
    return lista.map(function (c) {
      return { data: c.data, turno: c.turno, reserva: filtrarPrivacidade([c.reserva], autor)[0] };
    });
  };
  if (!datas.length) throw erro("conflito", "Todas as datas escolhidas já estão ocupadas nessa mesa.", conflitosVisiveis());
  if (ocupadas.length && !pedido.aceitarParcial) {
    throw erro("conflito", ocupadas.length + " " + (ocupadas.length === 1 ? "data já está ocupada" : "datas já estão ocupadas") + ".", conflitosVisiveis());
  }

  return {
    datas: datas,
    ocupadas: ocupadas,
    excecoes: daRegra.filter(function (d) {
      return datas.indexOf(d) < 0;
    }),
  };
}

function podeGerenciar(autor, reserva) {
  return autor.habilitado && (autor.admin || reserva.emailDiscente === autor.email);
}

function cancelarReserva(reserva, autor, sem, hoje, datas) {
  if (!podeGerenciar(autor, reserva)) throw erro("sem-permissao", "Você só pode cancelar as suas reservas.");
  var futuras = datasFuturas(reserva, sem, hoje);
  var alvo = datas
    ? datas.filter(function (d) {
        return futuras.indexOf(d) >= 0;
      })
    : futuras;
  if (!alvo.length) throw erro("sem-datas", "Não há dias futuros para cancelar.");

  var atualizada = {};
  for (var k in reserva) atualizada[k] = reserva[k];
  atualizada.excecoes = unicas(reserva.excecoes.concat(alvo)).sort();
  atualizada.atualizadoEm = new Date().toISOString();
  if (!datasDaReserva(atualizada, sem).length) atualizada.status = "cancelada";
  return atualizada;
}

/** Quem não é admin só vê o próprio e-mail; o dos outros some, junto com `criadoPor`. */
function filtrarPrivacidade(reservas, leitor) {
  if (leitor.admin) return reservas;
  return reservas.map(function (r) {
    if (r.emailDiscente === leitor.email) return r;
    var copia = {};
    for (var k in r) if (k !== "emailDiscente" && k !== "criadoPor") copia[k] = r[k];
    return copia;
  });
}

// ---------------------------------------------------------------------------------------------
// Planilha
// ---------------------------------------------------------------------------------------------

var planilhaAberta_ = null;

function planilha() {
  if (planilhaAberta_) return planilhaAberta_;
  var id = PropertiesService.getScriptProperties().getProperty("PLANILHA_ID");
  planilhaAberta_ = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  return planilhaAberta_;
}

function aba(nome) {
  var sheet = planilha().getSheetByName(nome);
  if (!sheet) throw erro("erro-interno", "A aba '" + nome + "' não existe. Rode a função setup() no editor do Apps Script.");
  return sheet;
}

/** Lê a aba inteira como texto (o que aparece na célula), com o mapa de cabeçalhos. */
function lerTabela(nome) {
  var sheet = aba(nome);
  var valores = sheet.getDataRange().getDisplayValues();
  var cabecalho = (valores[0] || []).map(function (c) {
    return String(c).trim().toLowerCase();
  });
  var linhas = [];
  for (var i = 1; i < valores.length; i++) {
    var obj = {};
    var vazia = true;
    cabecalho.forEach(function (c, j) {
      if (!c) return;
      obj[c] = String(valores[i][j] == null ? "" : valores[i][j]).trim();
      if (obj[c]) vazia = false;
    });
    if (!vazia) linhas.push({ numero: i + 1, valores: obj });
  }
  return { sheet: sheet, cabecalho: cabecalho, linhas: linhas };
}

function encontrarLinha(tabela, coluna, valor) {
  var alvo = String(valor).toLowerCase();
  return (
    tabela.linhas.filter(function (l) {
      return String(l.valores[coluna] || "").toLowerCase() === alvo;
    })[0] || null
  );
}

/**
 * Texto entra com apóstrofo: a planilha não converte datas nem interpreta fórmulas
 * (um nome começando com "=" vira texto, não fórmula).
 */
function celula(v) {
  if (v === undefined || v === null) return "";
  if (typeof v === "number") return v;
  return "'" + String(v);
}

function montarLinha(cabecalho, valores) {
  return cabecalho.map(function (c) {
    return celula(valores[c]);
  });
}

function anexarLinha(nome, valores) {
  var tabela = lerTabela(nome);
  tabela.sheet.appendRow(montarLinha(tabela.cabecalho, valores));
}

/** Cria a coluna no fim do cabeçalho se ela ainda não existir (planilhas criadas antes dela). */
function garantirColuna(nome, coluna) {
  var tabela = lerTabela(nome);
  if (tabela.cabecalho.indexOf(coluna) >= 0) return;
  tabela.sheet.getRange(1, tabela.cabecalho.length + 1, 1, 1).setValues([[coluna]]);
}

function gravarLinha(_nome, tabela, linha) {
  tabela.sheet.getRange(linha.numero, 1, 1, tabela.cabecalho.length).setValues([montarLinha(tabela.cabecalho, linha.valores)]);
}

function simNao(v) {
  return ["sim", "s", "true", "verdadeiro", "x", "yes", "1"].indexOf(String(v).trim().toLowerCase()) >= 0;
}

function lista(v) {
  return String(v || "")
    .split(/[;,]/)
    .map(function (x) {
      return x.trim();
    })
    .filter(Boolean);
}

/** Aceita AAAA-MM-DD e DD/MM/AAAA (o formato que a planilha em português mostra). */
function normalizarData(v) {
  var t = String(v || "").trim();
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (m) return m[1] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[3]).slice(-2);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
  if (m) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
  return "";
}

function listaDatas(v) {
  return lista(v).map(normalizarData).filter(Boolean);
}

function paraUsuario(v) {
  return comFoto(
    {
      email: String(v.email).toLowerCase(),
      nome: v.nome_google || String(v.email).split("@")[0],
      habilitado: simNao(v.habilitado),
      admin: simNao(v.admin),
    },
    /^https:\/\//.test(v.foto || "") ? v.foto : "",
  );
}

function lerUsuarios() {
  return lerTabela("usuarios").linhas.map(function (l) {
    return paraUsuario(l.valores);
  });
}

function paraReserva(v) {
  var modo = v.modo;
  var inicio = normalizarData(v.inicio);
  var fim = normalizarData(v.fim);
  var datas = listaDatas(v.datas);
  var regra;
  if (modo === "unico") regra = { modo: "unico", data: datas[0] || inicio };
  else if (modo === "avulsas") regra = { modo: "avulsas", datas: datas };
  else if (modo === "semana") regra = { modo: "semana", inicio: inicio, fim: fim, diasSemana: lista(v.dias_semana).map(Number) };
  else if (modo === "intervalo") regra = { modo: "intervalo", inicio: inicio, fim: fim, intervalo: Number(v.intervalo) || 1 };
  else regra = { modo: "periodo", inicio: inicio, fim: fim };

  var r = {
    id: v.id,
    semestre: v.semestre,
    baia: Number(v.baia),
    nomeDiscente: v.nome_discente,
    nivel: v.nivel,
    emailDiscente: String(v.email_discente || "").toLowerCase() || undefined,
    criadoPor: String(v.criado_por || "").toLowerCase() || undefined,
    turnos: lista(v.turnos).filter(function (t) {
      return TURNOS.indexOf(t) >= 0;
    }),
    regra: regra,
    excecoes: listaDatas(v.excecoes).sort(),
    status: v.status === "cancelada" ? "cancelada" : "ativa",
    criadoEm: v.criado_em,
    atualizadoEm: v.atualizado_em,
  };
  if (v.orientador) r.orientador = v.orientador;
  return r;
}

function deReserva(r) {
  var g = r.regra;
  var inicio = g.modo === "unico" ? g.data : g.modo === "avulsas" ? g.datas.slice().sort()[0] || "" : g.inicio;
  var fim = g.modo === "unico" ? g.data : g.modo === "avulsas" ? g.datas.slice().sort().slice(-1)[0] || "" : g.fim;
  return {
    id: r.id,
    semestre: r.semestre,
    baia: r.baia,
    nome_discente: r.nomeDiscente,
    nivel: r.nivel,
    orientador: r.orientador || "",
    email_discente: r.emailDiscente || "",
    criado_por: r.criadoPor || "",
    turnos: r.turnos.join(";"),
    modo: g.modo,
    inicio: inicio,
    fim: fim,
    dias_semana: g.modo === "semana" ? g.diasSemana.join(";") : "",
    intervalo: g.modo === "intervalo" ? g.intervalo : "",
    datas: g.modo === "unico" ? g.data : g.modo === "avulsas" ? g.datas.join(";") : "",
    excecoes: r.excecoes.join(";"),
    status: r.status,
    criado_em: r.criadoEm,
    atualizado_em: r.atualizadoEm,
  };
}

/** Reservas do semestre configurado (as de outros semestres ficam só no histórico da planilha). */
function lerReservas(config) {
  return lerTabela("reservas")
    .linhas.map(function (l) {
      return paraReserva(l.valores);
    })
    .filter(function (r) {
      return r.id && r.semestre === config.semestre.id;
    });
}

function lerConfig() {
  var valores = {};
  for (var k in CONFIG_PADRAO) valores[k] = CONFIG_PADRAO[k];
  var cfg = planilha().getSheetByName("config");
  if (cfg) {
    lerTabela("config").linhas.forEach(function (l) {
      if (l.valores.chave && l.valores.valor) valores[l.valores.chave.toLowerCase()] = l.valores.valor;
    });
  }
  var feriados = [];
  if (planilha().getSheetByName("feriados")) {
    lerTabela("feriados").linhas.forEach(function (l) {
      var d = normalizarData(l.valores.data);
      if (d) feriados.push({ data: d, descricao: l.valores.descricao || "" });
    });
  }
  return {
    semestre: {
      id: valores.semestre,
      inicio: normalizarData(valores.inicio),
      fim: normalizarData(valores.fim),
      diasLetivos: lista(valores.dias_letivos).map(Number),
      feriados: feriados,
    },
    dominios: lista(valores.dominios).map(function (d) {
      return d.toLowerCase().replace(/^@/, "");
    }),
  };
}

// ---------------------------------------------------------------------------------------------
// Setup: rode uma vez no editor (Executar → setup)
// ---------------------------------------------------------------------------------------------

/**
 * Cria as abas que faltam com os cabeçalhos, formata as colunas como texto e preenche
 * `config` e `feriados` com os valores de 2027/1. Não apaga nada que já exista.
 */
function setup() {
  var ss = planilha();
  Object.keys(COLUNAS).forEach(function (nome) {
    var sheet = ss.getSheetByName(nome);
    if (sheet) return;
    sheet = ss.insertSheet(nome);
    var colunas = COLUNAS[nome];
    sheet.getRange(1, 1, 1, colunas.length).setValues([colunas]).setFontWeight("bold");
    sheet.getRange(1, 1, sheet.getMaxRows(), colunas.length).setNumberFormat("@");
    sheet.setFrozenRows(1);
    if (nome === "config") {
      var linhas = Object.keys(CONFIG_PADRAO).map(function (k) {
        return [k, CONFIG_PADRAO[k], CONFIG_DESCRICAO[k]];
      });
      sheet.getRange(2, 1, linhas.length, 3).setValues(linhas);
    }
    if (nome === "feriados") sheet.getRange(2, 1, FERIADOS_PADRAO.length, 2).setValues(FERIADOS_PADRAO);
    if (LINHAS_PADRAO[nome]) sheet.getRange(2, 1, LINHAS_PADRAO[nome].length, colunas.length).setValues(LINHAS_PADRAO[nome]);
  });
  var padrao = ss.getSheetByName("Página1") || ss.getSheetByName("Sheet1");
  if (padrao && padrao.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(padrao);
}
