/* =====================================================================
   API — conversa com o banco de dados.
   MODO 'demo'     : guarda tudo no navegador (localStorage), para testes.
   MODO 'planilha' : chama o Apps Script da Planilha Google (Parte 2).
   As telas usam sempre as mesmas funções, nos dois modos.
   ===================================================================== */
(function () {
  'use strict';
  var R = window.Regras;
  var CHAVE_DB = 'rotina030303_demo_v3';
  var CHAVE_SESSAO = 'rotina030303_sessao';

  function agora() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function ler(chave, armazenamento) {
    try { var t = (armazenamento || localStorage).getItem(chave); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  function gravar(chave, valor, armazenamento) {
    try { (armazenamento || localStorage).setItem(chave, JSON.stringify(valor)); return true; } catch (e) { return false; }
  }
  var fichasDemo = {}; // demonstração: dados pessoais só na memória, somem ao fechar a página
  function apagar(chave, armazenamento) { try { (armazenamento || localStorage).removeItem(chave); } catch (e) { /* sem acesso */ } }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }

  // ---------- diferenças entre duas versões de um registro (para o histórico) ----------
  var ROTULOS = {
    data: 'Data', mapa: 'Mapa', placa: 'Placa', mot_cod: 'Cód. motorista', mot_nome: 'Motorista',
    mot2_cod: 'Cód. motorista 2', mot2_nome: 'Motorista 2', aj1_cod: 'Cód. ajud. 1', aj1_nome: 'Ajudante 1',
    aj2_cod: 'Cód. ajud. 2', aj2_nome: 'Ajudante 2', aj3_cod: 'Cód. ajud. 3', aj3_nome: 'Ajudante 3', aj4_cod: 'Cód. ajud. 4', aj4_nome: 'Ajudante 4',
    promax: 'PROMAX', obs: 'OBS', origem: 'Origem', excluido: 'Excluído'
  };
  function diferencas(a, b) {
    if (!a) return 'linha nova';
    var d = [];
    Object.keys(ROTULOS).forEach(function (k) {
      var x = a[k] == null ? '' : String(a[k]), y = b[k] == null ? '' : String(b[k]);
      if (x !== y) d.push(ROTULOS[k] + ': ' + (x || '—') + ' → ' + (y || '—'));
    });
    return d.join('; ') || 'sem mudança';
  }
  function alvo(r) { return 'Mapa ' + (r.mapa || '?') + ' · ' + R.dataBR(r.data) + ' · ' + R.primeirosNomes(r.mot_nome); }

  // =====================================================================
  // MODO DEMO
  // =====================================================================
  function semear() {
    var D = window.DEMO || { colaboradores: [], xadrez: [], rotinaAbas: [], formularioCsv: '' };
    var cad = R.montarCadastro(D.colaboradores);
    var quando = agora(), lista = [];
    D.rotinaAbas.forEach(function (aba) {
      lista = R.mesclar(lista, R.abaParaRegistros(aba.nome, aba.linhas, 2026).registros, 'importação Excel', quando).lista;
    });
    if (D.formularioCsv) {
      lista = R.mesclar(lista, R.formularioParaRegistros(R.lerCsv(D.formularioCsv), cad).registros, 'formulário Google', quando).lista;
    }
    return {
      versao: 1,
      registros: lista,
      colaboradores: D.colaboradores,
      xadrez: D.xadrez,
      auditoria: [{ quando: quando, usuario: 'sistema', acao: 'IMPORTAR', alvo: 'Dados de demonstração',
        detalhe: lista.length + ' linhas (abas do Excel + respostas do formulário)' }],
      usuarios: [
        { email: 'admin@demo', nome: 'Jans (Administrador)', perfil: 'ADMIN', ativo: true, senha: '1234' },
        { email: 'gestor@demo', nome: 'Gestor de exemplo', perfil: 'GESTOR', ativo: true, senha: '1234' },
        { email: 'super@demo', nome: 'Supervisor (só consulta)', perfil: 'VISUALIZADOR', ativo: true, senha: '1234' }
      ],
      config: { diaInicio: window.CONFIG.DIA_INICIO || 26, diaPrazo: window.CONFIG.DIA_PRAZO || 28, fechadas: [], reabertas: [] },
      // pedidos de EXEMPLO do chat da Central de Mapas (no modo planilha vêm do chat de verdade)
      chat: [
        { protocolo: 'SOL-0712-001', data: '07/12/2026', hora: '15:20', tipo: 'Correção de equipe no mapa', mapa: '313689',
          nome: 'LUIS EDUARDO PEREIRA', funcao: 'Ajudante', codigo: '796', identificado: 'SIM', status: 'PENDENTE',
          equipe: { mot: 'GEOVANE PRATES DA SILVA', aj1: 'LUIS EDUARDO PEREIRA', aj2: 'VLADIMIR ALEJANDRO PACHECO JIMENEZ' },
          descricao: '(exemplo de teste) Eu estive nesse mapa.',
          rotina: { linha: ['GEOVANE PRATES DA SILVA', '520', '', '', '07/12/2026', '313689', 'SLW3C41', 'LUIS EDUARDO PEREIRA', '796', 'VLADIMIR ALEJANDRO PACHECO JIMENEZ', '919', '', '', '', ''] } },
        { protocolo: 'SOL-0712-002', data: '07/12/2026', hora: '17:05', tipo: 'Mapa faltando / não apareceu', mapa: '313720',
          nome: 'YGOR VITOR REIS', funcao: 'Motorista', codigo: '309', identificado: 'SIM', status: 'PENDENTE',
          equipe: { mot: 'YGOR VITOR REIS', aj1: 'MATHEUS FREITAS FERREIRA', aj2: '' },
          descricao: '(exemplo de teste) Fiz uma recarga à tarde.',
          rotina: { linha: ['YGOR VITOR REIS', '309', '', '', '07/12/2026', '313720', 'SLW6A92', 'MATHEUS FREITAS FERREIRA', '160', '', '', '', '', '', ''] } }
      ]
    };
  }
  var cacheDb = null;
  function db() {
    if (!cacheDb) cacheDb = ler(CHAVE_DB) || semear();
    return cacheDb;
  }
  function salvarDb() { return gravar(CHAVE_DB, cacheDb); }
  function auditar(usuario, acao, alvoTxt, detalhe) {
    db().auditoria.push({ quando: agora(), usuario: usuario, acao: acao, alvo: alvoTxt, detalhe: detalhe });
  }
  function exigir(perfis) {
    var s = Api.sessao();
    if (!s) throw new Error('Faça login novamente.');
    if (perfis.indexOf(s.usuario.perfil) < 0) throw new Error('Seu perfil (' + s.usuario.perfil + ') não pode fazer isso.');
    return s.usuario;
  }
  function competenciaFechada(dataIso) {
    var c = R.competencia(dataIso, db().config.diaInicio);
    return R.competenciaTravada(c, db().config);
  }
  function checarFechamento(r, usuario) {
    if (r && r.data && competenciaFechada(r.data) && usuario.perfil !== 'ADMIN') {
      throw new Error('A competência de ' + R.dataBR(r.data) + ' está fechada (o prazo era ' + R.dataBR(R.prazoDaCompetencia(R.competencia(r.data, db().config.diaInicio), db().config)) + '). Só o Administrador pode alterar.');
    }
  }
  function semSenha(u) { var c = copia(u); delete c.senha; c.trocarSenha = !!c.trocarSenha; return c; }
  var CAB_ROTINA = ['MOTORISTA', 'CÓD', 'MOTORISTA 2', 'CÓD', 'DATA', 'MAPA', 'PLACA', 'AJUDANTE 1', 'CÓD', 'AJUDANTE 2', 'CÓD', 'AJUDANTE 3', 'CÓD', 'PROMAX', 'OBS'];

  // importação: junta com TODOS os registros (de qualquer mês) para nunca duplicar mapa
  function importarLocal(base, novos, simular, descricao, usuario, perfilUsuario) {
    var bloqueadas = 0;
    var validos = novos.filter(function (n) {
      if (perfilUsuario !== 'ADMIN' && n.data && R.competenciaTravada(R.competencia(n.data, base.config.diaInicio), base.config)) { bloqueadas++; return false; }
      return true;
    });
    var res = R.mesclar(simular ? copia(base.registros) : base.registros, validos, usuario + ' (' + descricao + ')', agora());
    var s = res.resumo;
    var resumo = { inseridos: s.inseridos, atualizados: s.atualizados, iguais: s.iguais, preservados: s.preservados,
      juntados: s.juntados, total: s.alterados.length, bloqueadas: bloqueadas };
    if (simular) return resumo;
    base.registros = res.lista;
    s.alterados.forEach(function (a) {
      base.auditoria.push({ quando: agora(), usuario: usuario, acao: a.acao === 'INCLUIR' ? 'IMPORTAR' : 'ALTERAR', alvo: alvo(a.depois),
        detalhe: descricao + ' — ' + diferencas(a.antes, a.depois) });
    });
    return resumo;
  }

  // ---------- puxadores no modo demonstração ----------
  var PUX_DEMO = [
    { cpf: '11111111111', promax: '571', cidade: 'PONTA PORÃ', nome: 'DANIEL DOS SANTOS - PONTA PORÃ', matricula: '784', pontosViagem: 54.52, combustivel: 250 },
    { cpf: '22222222222', promax: '191', cidade: 'NAVIRAÍ', nome: 'ANTONIO REGINALDO BELO DOS SANTOS - NAVIRAÍ', matricula: '1076', pontosViagem: 53.48, combustivel: 250 },
    { cpf: '33333333333', promax: '318', cidade: 'IVINHEMA', nome: 'DIEGO SOUZA', matricula: '', pontosViagem: 54.52, combustivel: 0 }
  ];
  function puxCpf(v) { var s = String(v == null ? '' : v).replace(/\D/g, ''); return s ? ('00000000000' + s).slice(-11) : ''; }
  function puxDemoPorCpf(cpf) {
    cpf = puxCpf(cpf);
    if (cpf.length !== 11 || /^0+$/.test(cpf)) throw new Error('Digite o CPF completo (11 números).');
    var p = PUX_DEMO.filter(function (x) { return x.cpf === cpf; })[0];
    if (!p) throw new Error('CPF não encontrado na lista de puxadores. Fale com o administrador.');
    return p;
  }
  function puxComp(comp) {
    var atual = R.competencia(R.hojeISO(), db().config.diaInicio), c = /^\d{4}-\d{2}$/.test(comp || '') && comp <= atual ? comp : atual, comps = [], k = atual;
    for (var i = 0; i < 6; i++) { comps.push(k); var p = k.split('-').map(Number); p[1]--; if (p[1] < 1) { p[1] = 12; p[0]--; } k = p[0] + '-' + (p[1] < 10 ? '0' : '') + p[1]; }
    var per = R.periodoDaCompetencia(c, db().config.diaInicio);
    return { comp: c, de: per.de, ate: per.ate, comps: comps };
  }
  function puxViagensDemo(de, ate) {
    var nomes = PUX_DEMO.map(function (p) { return p.nome; }).concat(['LUCAS MORAES']);
    return db().registros.filter(function (r) { return !r.excluido && r.data >= de && r.data <= ate && r.mapa; })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : (a.mapa < b.mapa ? -1 : 1); })
      .filter(function (r, i) { return i % 4 === 0; })
      .map(function (r, i) { return { data: r.data, puxador: nomes[i % nomes.length], motorista: r.mot_nome, mapa: r.mapa, placa: r.placa, obs: i % 9 === 4 ? 'caminhão ficou na revenda' : '' }; });
  }
  function puxSemNome(v) { return { data: v.data, motorista: v.motorista, mapa: v.mapa, placa: v.placa, obs: v.obs }; }
  function puxGravar(comp, p, muda) {
    var l = db().puxConf = db().puxConf || [], x = l.filter(function (c) { return c.comp === comp && c.promax === p.promax; })[0];
    if (!x) { x = { comp: comp, promax: p.promax, nome: p.nome, situacao: '', obs: '', viagens: '', enviado_em: '' }; l.push(x); }
    Object.assign(x, muda); salvarDb(); return puxConfDe(comp, p.promax);
  }
  function puxConfDe(comp, promax) {
    var x = (db().puxConf || []).filter(function (c) { return c.comp === comp && c.promax === promax; })[0];
    return x ? { situacao: x.situacao, obs: x.obs, viagens: x.viagens, enviado_em: x.enviado_em, valor: x.valor == null ? null : x.valor, valor_em: x.valor_em || '' } : null;
  }

  var demo = {
    loginGoogle: function () { throw new Error('O login com Google só funciona com a planilha (modo planilha).'); },
    login: function (email, senha) {
      var u = db().usuarios.filter(function (x) { return x.email.toLowerCase() === String(email).toLowerCase().trim(); })[0];
      if (!u || !u.ativo || u.senha !== senha) throw new Error('E-mail ou senha incorretos.');
      var s = { token: 'demo-' + Date.now(), usuario: semSenha(u) };
      gravar(CHAVE_SESSAO, s, sessionStorage);
      return s;
    },
    recuperarSenha: function (email) {
      return 'No modo de demonstração a senha de todos é 1234. Na Parte 2, o sistema envia uma senha temporária para ' + email + '.';
    },
    carregar: function () {
      exigir(['ADMIN', 'GESTOR', 'VISUALIZADOR']);
      var d = copia(db());
      d.usuarios = d.usuarios.map(semSenha);
      return d;
    },
    salvarRegistro: function (reg, pedido) {
      var u = exigir(['ADMIN', 'GESTOR']);
      var lista = db().registros, i = -1;
      for (var k = 0; k < lista.length; k++) if (lista[k].id === reg.id) { i = k; break; }
      var antes = i >= 0 ? copia(lista[i]) : null;
      checarFechamento(antes, u); checarFechamento(reg, u);
      var r = Object.assign(R.registroVazio(), copia(reg));
      r.editado_no_site = true;
      r.alterado_por = u.nome; r.alterado_em = agora();
      if (i < 0) { r.id = r.id || R.novoId(); r.criado_por = u.nome; r.criado_em = r.alterado_em; lista.push(r); }
      else lista[i] = r;
      var acao = !antes ? 'INCLUIR' : (antes.promax !== r.promax && diferencas(antes, r).split(';').length === 1 ? 'PROMAX' : 'ALTERAR');
      auditar(u.nome, acao, alvo(r), diferencas(antes, r));
      salvarDb();
      var out = copia(r);
      if (pedido) out._pedido = demo.statusChat(pedido.protocolo, pedido.status, pedido.obs);
      return out;
    },
    salvarAnotacao: function (a) {
      var u = exigir(['ADMIN', 'GESTOR']), l = db().anotacoes = db().anotacoes || [], x = l.filter(function (y) { return y.id === a.id; })[0];
      if (!x) { x = { id: R.novoId(), feita: '' }; l.push(x); }
      Object.keys(a).forEach(function (k) { if (k !== 'id') x[k] = k === 'feita' ? (a[k] ? 'SIM' : '') : a[k]; });
      if (a.texto != null) { x.por = u.nome; x.em = agora(); }
      if (x.excluido) l.splice(l.indexOf(x), 1);
      salvarDb(); return copia(x);
    },
    excluirRegistro: function (id, motivo) {
      var u = exigir(['ADMIN', 'GESTOR']);
      var r = db().registros.filter(function (x) { return x.id === id; })[0];
      if (!r) throw new Error('Linha não encontrada.');
      checarFechamento(r, u);
      r.excluido = true; r.alterado_por = u.nome; r.alterado_em = agora();
      auditar(u.nome, 'EXCLUIR', alvo(r), motivo || 'sem motivo informado');
      salvarDb();
      return true;
    },
    importar: function (novos, simular, descricao) {
      var u = exigir(['ADMIN', 'GESTOR']);
      var r = importarLocal(db(), novos, simular, descricao || 'Importação', u.nome, u.perfil);
      if (!simular) salvarDb();
      return r;
    },
    trocarSenha: function (atual, nova) {
      var s = Api.sessao(); if (!s) throw new Error('Faça login novamente.');
      var u = db().usuarios.filter(function (x) { return x.email === s.usuario.email; })[0];
      if (!u || u.senha !== atual) throw new Error('A senha atual está errada.');
      if (String(nova).length < 4) throw new Error('A nova senha precisa ter pelo menos 4 caracteres (no modo demonstração).');
      u.senha = nova; u.trocarSenha = false;
      s.usuario.trocarSenha = false; gravar(CHAVE_SESSAO, s, sessionStorage);
      auditar(u.nome, 'SENHA', u.email, 'Trocou a senha'); salvarDb();
      return semSenha(u);
    },
    pedidosChat: function () {
      exigir(['ADMIN', 'GESTOR', 'VISUALIZADOR']);
      return { itens: copia(db().chat || []), cabRotina: CAB_ROTINA, exemplo: true };
    },
    statusChat: function (protocolo, status, obs) {
      var u = exigir(['ADMIN', 'GESTOR']);
      var p = (db().chat || []).filter(function (x) { return x.protocolo === protocolo; })[0];
      if (!p) throw new Error('Pedido não encontrado.');
      p.status = status; p.obs = obs || ''; p.tratadoPor = u.nome; p.tratadoEm = agora();
      auditar(u.nome, 'CHAT', 'Pedido ' + protocolo, status + (obs ? ' · ' + obs : '')); salvarDb();
      return { status: status, tratadoEm: p.tratadoEm, tratadoPor: u.nome };
    },
    pedidosBases: function () { return {}; },
    agentePainel: function () { throw new Error('O agente só funciona ligado à planilha.'); },
    agenteAplicar: function () { throw new Error('O agente só funciona ligado à planilha.'); },
    agenteDecidir: function () { throw new Error('O agente só funciona ligado à planilha.'); },
    agenteLigar: function () { throw new Error('O agente só funciona ligado à planilha.'); },
    sincronizarFormulario: function () {
      exigir(['ADMIN', 'GESTOR']);
      return { lidas: 0, resumo: null, avisos: [], demo: true };
    },
    salvarXadrez: function (mes, linhas) {
      var u = exigir(['ADMIN', 'GESTOR']);
      var d = db();
      var antes = d.xadrez.filter(function (x) { return x.mes === mes; }).length;
      d.xadrez = d.xadrez.filter(function (x) { return x.mes !== mes; }).concat(linhas.map(function (l) { l.mes = mes; return l; }));
      auditar(u.nome, 'XADREZ', 'Xadrez ' + mes, antes + ' → ' + linhas.length + ' equipes');
      salvarDb();
      return true;
    },
    fichaColaborador: function (funcao, cod) { exigir(['ADMIN', 'GESTOR']); return fichasDemo[funcao + '|' + cod] || null; },
    fichasResumo: function () { exigir(['ADMIN', 'GESTOR']); return Object.keys(fichasDemo).map(function (k) { var x = k.split('|'), f = fichasDemo[k]; return { funcao: x[0], cod: Number(x[1]), cpf: f.cpf || '', admissao: f.admissao || '' }; }); },
    salvarColaboradores: function (lista, descricao, fichas) {
      var u = exigir(['ADMIN', 'GESTOR']);
      var d = db(), chave = {};
      (fichas || []).forEach(function (f) { fichasDemo[f.funcao + '|' + f.cod] = Object.assign({}, fichasDemo[f.funcao + '|' + f.cod], f); });
      d.colaboradores.forEach(function (c, i) { chave[c.funcao + '|' + c.cod] = i; });
      lista.forEach(function (c) {
        var k = c.funcao + '|' + c.cod;
        if (chave[k] == null) { d.colaboradores.push(c); chave[k] = d.colaboradores.length - 1; }
        else d.colaboradores[chave[k]] = c;
      });
      auditar(u.nome, 'CADASTRO', 'Colaboradores', descricao || (lista.length + ' colaborador(es) salvos'));
      salvarDb();
      return true;
    },
    associarColaboradores: function (vale, outro, desfazer) {
      exigir(['ADMIN', 'GESTOR']);
      db().colaboradores.forEach(function (c) { if (c.funcao === outro.funcao && Number(c.cod) === Number(outro.cod)) c.associado = desfazer ? '' : vale.funcao + '|' + vale.cod; });
      salvarDb(); return true;
    },
    excluirColaborador: function (funcao, cod) {
      var u = exigir(['ADMIN', 'GESTOR']);
      var d = db();
      d.colaboradores = d.colaboradores.filter(function (c) { return !(c.funcao === funcao && Number(c.cod) === Number(cod)); });
      auditar(u.nome, 'CADASTRO', 'Colaboradores', 'Excluído ' + funcao + ' ' + cod);
      salvarDb();
      return true;
    },
    fecharCompetencia: function (comp, fechar) {
      var u = exigir(['ADMIN']);
      var cfg = db().config;
      cfg.fechadas = cfg.fechadas || []; cfg.reabertas = cfg.reabertas || [];
      cfg.fechadas = cfg.fechadas.filter(function (c) { return c !== comp; });
      cfg.reabertas = cfg.reabertas.filter(function (c) { return c !== comp; });
      (fechar ? cfg.fechadas : cfg.reabertas).push(comp);
      auditar(u.nome, fechar ? 'FECHAR' : 'REABRIR', 'Competência ' + comp, '');
      salvarDb();
      return true;
    },
    alterarPrazo: function (comp, prazo) {
      var u = exigir(['ADMIN']), cfg = db().config;
      cfg.prazos = cfg.prazos || {}; cfg.prazos[comp] = prazo;
      ['fechadas', 'reabertas'].forEach(function (k) { cfg[k] = (cfg[k] || []).filter(function (c) { return c !== comp; }); });
      auditar(u.nome, 'PRAZO', 'Competência ' + comp, R.dataBR(prazo));
      salvarDb();
      return cfg;
    },
    alterarMesConsulta: function (comp) {
      var u = exigir(['ADMIN']); db().config.mesConsulta = comp;
      auditar(u.nome, 'COMPETENCIA', 'Mês da consulta dos colaboradores', comp); salvarDb();
      return db().config;
    },
    salvarUsuario: function (usr) {
      var u = exigir(['ADMIN']);
      var lista = db().usuarios;
      var e = lista.filter(function (x) { return x.email === usr.email; })[0];
      if (e) { e.nome = usr.nome; e.perfil = usr.perfil; e.ativo = usr.ativo; if (usr.senha) e.senha = usr.senha; }
      else lista.push({ email: usr.email, nome: usr.nome, perfil: usr.perfil, ativo: usr.ativo !== false, senha: usr.senha || '1234' });
      auditar(u.nome, 'USUARIO', usr.email, (e ? 'alterado' : 'criado') + ' · perfil ' + usr.perfil + (usr.ativo === false ? ' · inativo' : ''));
      salvarDb();
      return true;
    },
    // consulta pública do colaborador (sem login): procura pelo código ou nome,
    // inclusive na versão do formulário quando o Excel e o formulário não batem
    consultaPublica: function (termo, de, ate) {
      return consultaLocal(db(), termo, de, ate);
    },
    rotinaPublica: function (de, ate) {
      var cfg = db().config, mes = R.periodoDaCompetencia(cfg.mesConsulta || '2026-12', cfg.diaInicio);
      return Object.assign(rotinaPublicaLocal(db().registros, de || mes.de, ate || mes.ate), { config: cfg });
    },
    // bases da conferência (no modo planilha ficam na planilha do chat)
    importarBase: function (tipo, arquivo, cab, linhas) {
      var u = exigir(['ADMIN', 'GESTOR']), C = window.Conferencia, t = C.TIPOS[tipo];
      if (!t) throw new Error('Tipo de base desconhecido.');
      var b = db().bases = db().bases || {};
      b[tipo] = C.mesclarTabela(b[tipo], tipo, cab, linhas);
      var detalhe = linhas.length + ' linhas no arquivo · ' + b[tipo].linhas.length + ' na aba ' + t.aba;
      (db().importacoes = db().importacoes || []).unshift({ quando: agora().slice(0, 16), pasta: 'site · ' + t.nome + ' (' + u.nome + ')', arquivo: arquivo, resultado: 'OK', detalhe: detalhe });
      auditar(u.nome, 'IMPORTAR', 'Base ' + t.nome + ': ' + arquivo, detalhe);
      if (!salvarDb()) throw new Error('O navegador não tem espaço para guardar essa base no modo demonstração.');
      return { aba: t.aba, linhasArquivo: linhas.length, linhasAba: b[tipo].linhas.length, detalhe: detalhe };
    },
    datasDaBase: function () { return []; },
    promaxDaBase: function () { return []; }, // na demonstração o PROMAX é marcado à mão
    basesConferencia: function (de, ate) {
      exigir(['ADMIN', 'GESTOR', 'VISUALIZADOR']);
      var out = window.Conferencia.extrairDeTabelas(db().bases || {}, de, ate);
      out.importacoes = copia(db().importacoes || []);
      out.de = de; out.ate = ate; out.geradoEm = agora();
      return out;
    },
    // ---- puxadores (demonstração: 3 puxadores de exemplo, viagens tiradas das linhas da rotina) ----
    puxadorConsulta: function (cpf, comp) {
      var p = puxDemoPorCpf(cpf), c = puxComp(comp), conf = puxConfDe(c.comp, p.promax), aberto = !R.competenciaTravada(c.comp, db().config);
      return { puxador: { nome: p.nome, promax: p.promax, cidade: p.cidade }, comp: c.comp, de: c.de, ate: c.ate, comps: c.comps,
        viagens: puxViagensDemo(c.de, c.ate).filter(function (v) { return v.puxador === p.nome; }).map(puxSemNome),
        confirmacao: conf, podeConfirmar: aberto, podeValor: aberto && !(conf && conf.valor != null), prazo: R.prazoDaCompetencia(c.comp, db().config) };
    },
    puxadorConfirmar: function (cpf, comp, situacao, obs) {
      var p = puxDemoPorCpf(cpf), c = puxComp(comp);
      obs = String(obs || '').trim().slice(0, 500);
      if (['CONFIRMADO', 'DIVERGENCIA'].indexOf(situacao) < 0) throw new Error('Escolha se está tudo certo ou se tem diferença.');
      if (situacao === 'DIVERGENCIA' && obs.length < 5) throw new Error('Escreva na observação o que está diferente.');
      var n = puxViagensDemo(c.de, c.ate).filter(function (v) { return v.puxador === p.nome; }).length;
      return puxGravar(c.comp, p, { situacao: situacao, obs: obs, viagens: String(n), enviado_em: agora() });
    },
    puxadorValor: function (cpf, comp, valor) {
      var p = puxDemoPorCpf(cpf), c = puxComp(comp), ja = puxConfDe(c.comp, p.promax);
      if (!(valor > 0 && valor <= 10000)) throw new Error('Digite o valor de uma viagem, por exemplo 50,00.');
      if (ja && ja.valor != null) throw new Error('Você já enviou o valor de ' + R.nomeCompetencia(c.comp) + '. O valor só pode ser enviado 1 vez por mês.');
      return puxGravar(c.comp, p, { valor: valor, valor_em: agora() });
    },
    puxadoresAdmin: function (comp) {
      var u = exigir(['ADMIN', 'GESTOR', 'VISUALIZADOR']), verValores = u.perfil !== 'VISUALIZADOR';
      var c = puxComp(comp), vs = puxViagensDemo(c.de, c.ate), nomes = PUX_DEMO.map(function (p) { return p.nome; });
      var fora = {}; vs.forEach(function (v) { if (nomes.indexOf(v.puxador) < 0) (fora[v.puxador] = fora[v.puxador] || []).push(puxSemNome(v)); });
      return { comp: c.comp, de: c.de, ate: c.ate, comps: c.comps, total: vs.length, repetidos: [],
        puxadores: PUX_DEMO.map(function (p) {
          var minhas = vs.filter(function (v) { return v.puxador === p.nome; });
          return { nome: p.nome, promax: p.promax, cidade: p.cidade, temCpf: true, confirmacao: puxConfDe(c.comp, p.promax),
            rem: verValores ? { matricula: p.matricula, pontosViagem: p.pontosViagem, pontos: Math.round(p.pontosViagem * minhas.length * 100) / 100,
              combustivel: p.combustivel, valorFinal: Math.round((p.pontosViagem * minhas.length + p.combustivel) * 100) / 100 } : null,
            viagens: minhas.map(puxSemNome) };
        }),
        semCadastro: Object.keys(fora).map(function (n) { return { nome: n, viagens: fora[n] }; }) };
    },
    puxadorLimparConfirmacao: function (comp, promax) {
      var u = exigir(['ADMIN']);
      (db().puxConf || []).forEach(function (x) { if (x.comp === comp && x.promax === promax) { x.valor = null; x.valor_em = ''; } }); salvarDb();
      auditar(u.nome, 'LIBERAR', 'Valor da viagem do puxador ' + promax + ' (' + comp + ')', 'apagado para ele enviar de novo');
      return true;
    },
    puxadorSalvarViagem: function () { throw new Error('A edição dos puxadores funciona só com a planilha ligada.'); },
    puxadorExcluirViagem: function () { throw new Error('A edição dos puxadores funciona só com a planilha ligada.'); },
    puxadorSalvarMapa: function () { throw new Error('A edição dos puxadores funciona só com a planilha ligada.'); },
    puxadorExcluirMapa: function () { throw new Error('A edição dos puxadores funciona só com a planilha ligada.'); },
    puxadorSalvarCadastro: function () { throw new Error('A edição dos puxadores funciona só com a planilha ligada.'); },
    puxadorFicha: function () { throw new Error('O valor e as cidades aparecem só com a planilha ligada.'); },
    remuneracao: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    remImportar: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    lancarMapas: function () { throw new Error('Adicionar à Planilha Operacional funciona só com a planilha ligada.'); },
    remZeradas: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    remSalvarCaixas: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    remSalvarPessoa: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    remSalvarPlanilha: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    remSalvarRecolhas: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    remExcluirRecolha: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    remSalvarMetas: function () { throw new Error('A remuneração funciona só com a planilha ligada.'); },
    resetarDemo: function () { apagar(CHAVE_DB); cacheDb = null; return true; }
  };


  // mesma lógica do servidor (Codigo.gs)
  function rotinaPublicaLocal(registros, de, ate) {
    
    function pes(c, n) { return (c != null || n) ? { cod: c == null ? null : c, nome: n || '' } : null; }
    function ajs(r) { return R.ajudantes(r).map(function (x) { return { cod: x.cod == null ? null : x.cod, nome: x.nome || '' }; }); }
    var linhas = [];
    registros.forEach(function (r) {
      if (r.excluido || !r.data || r.data < de || r.data > ate) return;
      var os = String(r.obs || '').trim().toUpperCase(), okGestor = /^OK\b/.test(os); // "OK" do gestor = conferido
      if (/^OCULTO\b/.test(os)) return; // em confirmação: não aparece para os colaboradores
    var div = !okGestor && R.divergeDoFormulario(r);
      linhas.push({
        data: r.data, mapa: r.mapa, placa: r.placa, origem: r.origem,
        mot: pes(r.mot_cod, r.mot_nome), mot2: pes(r.mot2_cod, r.mot2_nome), aj: ajs(r),
        verificar: !okGestor && (div || /^VERIFICAR\b/.test(os)),
        form: div ? { mot: pes(r.online.mot_cod, r.online.mot_nome), mot2: pes(r.online.mot2_cod, r.online.mot2_nome), aj: ajs(r.online), placa: r.online.placa || '' } : null
      });
    });
    linhas.sort(function (a, b) {
      if (a.data !== b.data) return a.data < b.data ? 1 : -1;
      var x = a.mot ? a.mot.nome : '', y = b.mot ? b.mot.nome : '';
      return x < y ? -1 : x > y ? 1 : 0;
    });
    return { linhas: linhas };
  }

  function consultaLocal(base, termo, de, ate) {
    var t = R.norm(termo), cod = /^\d+$/.test(t) ? Number(t) : null;
    if (!t) return { pessoas: [], mapas: [] };
    var pessoas = {};
    function bate(c, n) {
      if (cod != null) return Number(c) === cod;
      var nn = R.norm(n);
      return t.length >= 3 && t.split(' ').every(function (p) { return nn.split(' ').some(function (x) { return x.indexOf(p) === 0; }); });
    }
    var mapas = [];
    base.registros.forEach(function (r) {
      if (r.excluido || r.data < de || r.data > ate) return;
      var versoes = [{ fonte: r.origem === 'ONLINE' ? 'formulário' : 'Excel', r: r }];
      var divergente = R.divergeDoFormulario(r);
      if (divergente) versoes.push({ fonte: 'formulário', r: r.online });
      var achou = null;
      versoes.forEach(function (v) {
        R.CAMPOS_PESSOA.forEach(function (k) {
          var c = v.r[k + '_cod'], n = v.r[k + '_nome'];
          if ((c != null || n) && bate(c, n)) {
            var chave = (c != null ? c : '') + '|' + R.primeirosNomes(n, 3);
            pessoas[chave] = { cod: c, nome: n, funcao: k.indexOf('mot') === 0 ? 'Motorista' : 'Ajudante' };
            if (!achou) achou = { fonte: v.fonte, pessoa: chave, funcao: pessoas[chave].funcao };
          }
        });
      });
      if (!achou) return;
      mapas.push({
        pessoa: achou.pessoa, funcao: achou.funcao, data: r.data, mapa: r.mapa, placa: r.placa,
        motorista: r.mot_nome, motorista2: r.mot2_nome,
        ajudantes: R.ajudantes(r).map(function (p) { return p.nome; }),
        ajudantesFormulario: divergente ? R.ajudantes(r.online).map(function (p) { return p.nome || ('cód. ' + p.cod); }) : null,
        motoristaFormulario: divergente ? (r.online.mot_nome || (r.online.mot_cod ? 'cód. ' + r.online.mot_cod : '')) : null,
        origem: r.origem, promax: r.promax, emVerificacao: divergente || /VERIFICAR/.test(r.obs || ''),
        apenasNoFormulario: achou.fonte === 'formulário' && r.origem === 'AMBOS'
      });
    });
    mapas.sort(function (a, b) { return a.data < b.data ? 1 : a.data > b.data ? -1 : 0; });
    return { pessoas: Object.keys(pessoas).map(function (k) { var p = pessoas[k]; p.chave = k; return p; }), mapas: mapas };
  }

  // =====================================================================
  // MODO PLANILHA (Apps Script) — o servidor fica pronto na Parte 2
  // =====================================================================
  function chamar(acao, dados) {
    var url = window.CONFIG.API_URL;
    if (!url) return Promise.reject(new Error('Falta colocar a API_URL no arquivo js/config.js.'));
    var s = Api.sessao();
    // corpo em texto simples evita a checagem extra (CORS) do navegador
    return fetch(url, {
      method: 'POST',
      body: JSON.stringify({ acao: acao, token: s ? s.token : '', dados: dados || {} })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) {
        if (j.sessaoExpirada) apagar(CHAVE_SESSAO, sessionStorage);
        throw new Error(j.erro || 'Erro no servidor');
      }
      // o lançamento já resolveu (ou reabriu) pedidos da Central: avisa a tela, seja qual for a que gravou
      var d = j.dados, c = d && (d._central || (d[0] && d[0]._central));
      if (c) { delete d._central; if (d[0]) delete d[0]._central; if (Api.aoMudarCentral) try { Api.aoMudarCentral(c); } catch (e) { /* o que foi gravado vale */ } }
      return d;
    });
  }
  var planilha = {
    login: function (email, senha) {
      return chamar('login', { email: email, senha: senha }).then(function (s) { gravar(CHAVE_SESSAO, s, sessionStorage); return s; });
    },
    loginGoogle: function (credencial) {
      return chamar('loginGoogle', { credencial: credencial }).then(function (s) { gravar(CHAVE_SESSAO, s, sessionStorage); return s; });
    },
    recuperarSenha: function (email) { return chamar('recuperarSenha', { email: email }); },
    carregar: function (de, ate) { return chamar('carregar', { de: de, ate: ate }); },
    lancarMapas: function (linhas, trocar) { return chamar('lancarMapas', { linhas: linhas, trocar: trocar || [] }); },
    salvarRegistro: function (reg, pedido) { return chamar('salvarRegistro', { registro: reg, pedido: pedido }); },
    salvarAnotacao: function (a) { return chamar('salvarAnotacao', { anotacao: a }); },
    excluirRegistro: function (id, motivo) { return chamar('excluirRegistro', { id: id, motivo: motivo }); },
    importar: function (novos, simular, descricao) { return chamar('importar', { novos: novos, simular: !!simular, descricao: descricao }); },
    trocarSenha: function (atual, nova) {
      return chamar('trocarSenha', { atual: atual, nova: nova }).then(function (u) {
        var s = Api.sessao(); if (s) { s.usuario.trocarSenha = false; gravar(CHAVE_SESSAO, s, sessionStorage); }
        return u;
      });
    },
    pedidosChat: function () { return chamar('pedidosChat', {}); },
    statusChat: function (protocolo, status, obs) { return chamar('statusChat', { protocolo: protocolo, status: status, obs: obs }); },
    sincronizarFormulario: function () { return chamar('sincronizarFormulario', {}); },
    salvarXadrez: function (mes, linhas, base) { return chamar('salvarXadrez', { mes: mes, linhas: linhas, base: base == null ? null : base }); },
    salvarColaboradores: function (lista, descricao, fichas, completar) { return chamar('salvarColaboradores', { lista: lista, descricao: descricao, fichas: fichas || [], completar: !!completar }); },
    fichasResumo: function () { return chamar('fichasResumo', {}); },
    fichaColaborador: function (funcao, cod) { return chamar('fichaColaborador', { funcao: funcao, cod: cod }); },
    associarColaboradores: function (vale, outro, desfazer) { return chamar('associarColaboradores', { vale: vale, outro: outro, desfazer: !!desfazer }); },
    excluirColaborador: function (funcao, cod) { return chamar('excluirColaborador', { funcao: funcao, cod: cod }); },
    fecharCompetencia: function (comp, fechar) { return chamar('fecharCompetencia', { competencia: comp, fechar: fechar }); },
    alterarMesConsulta: function (comp) { return chamar('alterarMesConsulta', { competencia: comp }); },
    alterarPrazo: function (comp, prazo) { return chamar('alterarPrazo', { competencia: comp, prazo: prazo }); },
    salvarUsuario: function (u) { return chamar('salvarUsuario', { usuario: u }); },
    consultaPublica: function (termo, de, ate) { return chamar('consultaPublica', { termo: termo, de: de, ate: ate }); },
    rotinaPublica: function (de, ate) { return chamar('rotinaPublica', { de: de, ate: ate }); },
    importarBase: function (tipo, arquivo, cab, linhas) { return chamar('importarBase', { tipo: tipo, arquivo: arquivo, cab: cab, linhas: linhas }); },
    datasDaBase: function () { return chamar('datasDaBase', {}); },
    promaxDaBase: function (dias) { return chamar('promaxDaBase', { dias: dias || [] }); },
    basesConferencia: function (de, ate) { return chamar('basesConferencia', { de: de, ate: ate }); },
    pedidosBases: function () { return chamar('pedidosBases', {}); },
    agentePainel: function (rapido) { return chamar('agentePainel', { rapido: !!rapido }); },
    agenteAplicar: function (r) { return chamar('agenteAplicar', { protocolo: r.protocolo, mapa: r.mapa, assinatura: r.assinatura }); },
    agenteDecidir: function (id, decisao) { return chamar('agenteDecidir', { id: id, decisao: decisao }); },
    agenteLigar: function (ligar) { return chamar('agenteLigar', { ligar: ligar }); },
    puxadorConsulta: function (cpf, comp) { return chamar('puxadorConsulta', { cpf: cpf, comp: comp }); },
    puxadorConfirmar: function (cpf, comp, situacao, obs) { return chamar('puxadorConfirmar', { cpf: cpf, comp: comp, situacao: situacao, obs: obs }); },
    puxadorValor: function (cpf, comp, valor) { return chamar('puxadorValor', { cpf: cpf, comp: comp, valor: valor }); },
    puxadoresAdmin: function (comp) { return chamar('puxadoresAdmin', { comp: comp }); },
    puxadorLimparConfirmacao: function (comp, promax) { return chamar('puxadorLimparConfirmacao', { comp: comp, promax: promax }); },
    puxadorSalvarViagem: function (d) { return chamar('puxadorSalvarViagem', d); },
    puxadorExcluirViagem: function (d) { return chamar('puxadorExcluirViagem', d); },
    puxadorSalvarMapa: function (d) { return chamar('puxadorSalvarMapa', d); },
    puxadorExcluirMapa: function (d) { return chamar('puxadorExcluirMapa', d); },
    puxadorSalvarCadastro: function (d) { return chamar('puxadorSalvarCadastro', d); },
    remuneracao: function (de, ate) { return chamar('remuneracao', { de: de, ate: ate }); },
    remImportar: function (d) { return chamar('remImportar', d); },
    remZeradas: function (mapas) { return chamar('remZeradas', { mapas: mapas }); },
    remSalvarCaixas: function (mapa, caixas) { return chamar('remSalvarCaixas', { mapa: mapa, caixas: caixas }); },
    remSalvarPessoa: function (p) { return chamar('remSalvarPessoa', p); },
    remSalvarPlanilha: function (comp, itens) { return chamar('remSalvarPlanilha', { comp: comp, itens: itens }); },
    remSalvarRecolhas: function (l) { return chamar('remSalvarRecolhas', { itens: l }); },
    remExcluirRecolha: function (id) { return chamar('remExcluirRecolha', { id: id }); },
    remSalvarMetas: function (m) { return chamar('remSalvarMetas', m); },
    puxadorFicha: function (cod, nome) { return chamar('puxadorFicha', { cod: cod, nome: nome }); },
    resetarDemo: function () { return Promise.resolve(false); }
  };

  // =====================================================================
  // Interface única usada pelas telas (sempre devolve Promise)
  // =====================================================================
  function emPromessa(fn) {
    return function () {
      var args = arguments;
      try { return Promise.resolve(fn.apply(null, args)); } catch (e) { return Promise.reject(e); }
    };
  }
  var alvoModo = window.CONFIG.MODO === 'planilha' ? planilha : demo;
  var Api = {
    modo: window.CONFIG.MODO === 'planilha' ? 'planilha' : 'demo',
    sessao: function () { return ler(CHAVE_SESSAO, sessionStorage); },
    sair: function () { apagar(CHAVE_SESSAO, sessionStorage); apagar('rotina030303_rem', sessionStorage); },
    diferencas: diferencas,
    consultaLocal: consultaLocal
  };
  Object.keys(demo).forEach(function (k) { Api[k] = emPromessa(alvoModo[k]); });
  window.Api = Api;
})();
