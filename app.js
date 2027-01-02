/* =====================================================================
   ROTINA 03.03.03 — telas do sistema
   ===================================================================== */
(function () {
  'use strict';
  var R = window.Regras, C = window.CONFIG;

  // ---------- atalhos ----------
  function $(s, el) { return (el || document).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  function agoraTxt() { var d = new Date(); return R.hojeISO() + ' ' + d.toTimeString().slice(0, 8); }
  function num(n) { return Number(n || 0).toLocaleString('pt-BR'); }

  var PERFIL_NOME = { ADMIN: 'Administrador', GESTOR: 'Gestor', VISUALIZADOR: 'Visualizador' };
  var ORIGEM_NOME = { MANUAL: 'Manual', ONLINE: 'Online', AMBOS: 'Manual + Online' };
  var LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var POR_PAGINA = 100;

  // colunas da grade, na mesma ordem da planilha ROTINA 03.03.03 (+ ORIGEM)
  var COLS = [
    { k: 'mot_nome', t: 'MOTORISTA', tipo: 'nome', slot: 'mot', fixa: true },
    { k: 'mot_cod', t: 'CÓD', tipo: 'cod', slot: 'mot' },
    { k: 'mot2_nome', t: 'MOTORISTA 2', tipo: 'nome', slot: 'mot2' },
    { k: 'mot2_cod', t: 'CÓD', tipo: 'cod', slot: 'mot2' },
    { k: 'data', t: 'DATA', tipo: 'data' },
    { k: 'mapa', t: 'MAPA', tipo: 'mapa' },
    { k: 'placa', t: 'PLACA', tipo: 'placa' },
    { k: 'aj1_nome', t: 'AJUDANTE 1', tipo: 'nome', slot: 'aj1' },
    { k: 'aj1_cod', t: 'CÓD', tipo: 'cod', slot: 'aj1' },
    { k: 'aj2_nome', t: 'AJUDANTE 2', tipo: 'nome', slot: 'aj2' },
    { k: 'aj2_cod', t: 'CÓD', tipo: 'cod', slot: 'aj2' },
    { k: 'aj3_nome', t: 'AJUDANTE 3', tipo: 'nome', slot: 'aj3' },
    { k: 'aj3_cod', t: 'CÓD', tipo: 'cod', slot: 'aj3' },
    { k: 'aj4_nome', t: 'AJUDANTE 4', tipo: 'nome', slot: 'aj4' },
    { k: 'aj4_cod', t: 'CÓD', tipo: 'cod', slot: 'aj4' },
    { k: 'promax', t: 'PROMAX', tipo: 'promax' },
    { k: 'obs', t: 'OBS', tipo: 'obs' },
    { k: 'origem', t: 'ORIGEM', tipo: 'origem' }
  ];
  // colunas da lista (visão moderna): motorista com ajudantes embaixo; data com mapa/placa embaixo
  var VCOLS = [
    { k: 'equipe', t: 'EQUIPE', tipo: 'equipe' },
    { k: 'data', t: 'DATA', tipo: 'data' },
    { k: 'operacao', t: 'OPERAÇÃO', tipo: 'operacao' },
    { k: 'obs', t: 'STATUS', tipo: 'obs' }
  ];
  // OK = PROMAX conferido e sem divergência · PENDENTE = falta PROMAX · PROBLEMA = divergência
  function statusDe(r) { return temErroR(r) ? 'PROBLEMA' : (r.promax === 'OK' ? 'OK' : 'PENDENTE'); }
  function colPorK(k) { return VCOLS.filter(function (c) { return c.k === k; })[0] || COLS.filter(function (c) { return c.k === k; })[0]; }
  var NOME_SLOT = { mot: 'Motorista', mot2: 'Motorista 2', aj1: 'Ajudante 1', aj2: 'Ajudante 2', aj3: 'Ajudante 3', aj4: 'Ajudante 4' };

  // ---------- estado ----------
  var S = {
    sessao: null, dados: null, cad: null, dv: null,
    tela: 'rotina', comp: '', aba: null, origem: 'TODAS', soErro: false, tipoAlerta: '',
    busca: '', filtrosCol: {}, ordem: null, pagina: 1, sel: null, editando: null,
    xadrezMes: '', colabFuncao: '', colabBusca: '', colabPagina: 1, colabOrdem: 'nome',
    histBusca: '', histAcao: '', histPagina: 1, recarregar: false
  };

  // ---------- avisos ----------
  var tAviso;
  function aviso(msg, tipo) {
    var el = $('#aviso');
    el.textContent = msg; el.className = 'aviso ' + (tipo || ''); el.hidden = false;
    clearTimeout(tAviso); tAviso = setTimeout(function () { el.hidden = true; }, tipo === 'erro' ? 6000 : 3500);
  }
  function falhou(e) { aviso(e && e.message ? e.message : String(e), 'erro'); }

  // ---------- versão nova do site: entra sozinha, sem Ctrl+F5 ----------
  var novaVersao = '', VERSAO = (($('script[src*="app.js?v="]') || {}).src || '').split('?v=')[1] || '';
  function verVersao(aoAbrir) {
    if (!VERSAO || novaVersao) return;
    fetch(location.pathname + '?x=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      var m = t.match(/app\.js\?v=(\d+)/);
      if (!m || +m[1] <= +VERSAO) return;
      novaVersao = m[1];
      var tentou = ''; try { tentou = sessionStorage.getItem('rotina030303_versao'); } catch (e) { tentou = novaVersao; }
      if (aoAbrir === true && tentou !== novaVersao && !$('#loginSenha').value) { abrirVersaoNova(); return; }
      var d = document.createElement('div'); d.className = 'versao-nova';
      d.innerHTML = 'O site foi atualizado. <button type="button" class="btn pequeno">Usar a versão nova</button>';
      d.querySelector('button').addEventListener('click', abrirVersaoNova);
      document.body.appendChild(d);
    }).catch(function () { /* sem internet: tenta na próxima */ });
  }
  function abrirVersaoNova() {
    try { sessionStorage.setItem('rotina030303_versao', novaVersao); } catch (e) { }
    location.replace(location.pathname + '?v=' + novaVersao); // endereço novo: o navegador não usa a cópia guardada
  }

  // ---------- permissões ----------
  function perfil() { return S.sessao ? S.sessao.usuario.perfil : ''; }
  function compFechada(comp) { return R.competenciaTravada(comp, cfg()); }
  function podeEditar(dataIso) {
    if (perfil() === 'ADMIN') return true;
    if (perfil() !== 'GESTOR') return false;
    return !compFechada(dataIso ? R.competencia(dataIso, diaIni()) : S.comp);
  }
  function cfg() {
    var c = (S.dados && S.dados.config) || {};
    return { diaInicio: c.diaInicio || C.DIA_INICIO || 26, diaPrazo: c.diaPrazo || C.DIA_PRAZO || 28, fechadas: c.fechadas || [], reabertas: c.reabertas || [], prazos: c.prazos || {}, mesConsulta: c.mesConsulta || '' };
  }
  function diaIni() { return cfg().diaInicio; }

  // =====================================================================
  // INÍCIO / LOGIN
  // =====================================================================
  document.addEventListener('DOMContentLoaded', iniciar);
  function iniciar() {
    $$('.js-titulo').forEach(function (e) { e.textContent = C.NOME_SISTEMA; });
    $$('.js-subtitulo').forEach(function (e) { e.textContent = C.SUBTITULO; });
    document.title = C.NOME_SISTEMA;
    olhosSenha(document);
    $$('.js-marca').forEach(function (e) {
      if (C.LOGO_URL) e.innerHTML = '<img src="' + esc(C.LOGO_URL) + '" alt="' + esc(C.NOME_EMPRESA || 'Logo') + '">';
      else if (C.NOME_EMPRESA) e.textContent = C.NOME_EMPRESA;
      else e.hidden = true;
    });
    $$('.js-frase').forEach(function (e) { e.textContent = C.FRASE_TOPO || ''; });
    $$('.js-slogan').forEach(function (e) { e.textContent = C.SLOGAN || ''; });
    $$('.js-rodape').forEach(function (e) { e.textContent = [C.NOME_EMPRESA, C.NOME_SISTEMA, 'Sistema de Controle de Operações', VERSAO && 'versão ' + VERSAO].filter(Boolean).join(' • '); });
    function menuMovel(abrir) { document.body.classList.toggle('menu-aberto', abrir); }
    $('#btnMenu').addEventListener('click', function () { menuMovel(!document.body.classList.contains('menu-aberto')); });
    $('#fundoLateral').addEventListener('click', function () { menuMovel(false); });
    $$('#menu button, #menu a').forEach(function (b) { b.addEventListener('click', function () { menuMovel(false); }); });
    if (Api.modo === 'demo') { $('#dicaDemo').hidden = false; $('#seloDemo').hidden = false; }

    $('#formLogin').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var b = $('#btnEntrar'); b.disabled = true; b.textContent = 'Entrando…';
      Api.login($('#loginEmail').value, $('#loginSenha').value)
        .then(function (sess) { if (sess.usuario.trocarSenha) trocarSenha(true).then(entrar); else entrar(); })
        .catch(falhou)
        .then(function () { b.disabled = false; b.textContent = 'Entrar'; });
    });
    iniciarLoginGoogle();
    $$('[data-demo]').forEach(function (b) {
      b.addEventListener('click', function () { $('#loginEmail').value = b.dataset.demo; $('#loginSenha').value = '1234'; });
    });
    $('#linkEsqueci').addEventListener('click', function (ev) {
      ev.preventDefault();
      var email = $('#loginEmail').value.trim();
      if (!email) { aviso('Digite seu e-mail no campo acima e clique de novo.', 'erro'); return; }
      Api.recuperarSenha(email).then(function (m) { aviso(m || 'Se o e-mail estiver cadastrado, você vai receber uma senha temporária.', 'ok'); }).catch(falhou);
    });
    $('#btnSair').addEventListener('click', function () { S.sessao = null; try { sessionStorage.removeItem(CHAVE_ONDE); } catch (e) { } Api.sair(); location.reload(); });
    window.addEventListener('pagehide', guardarOnde);
    $('#btnAtualizarTudo').addEventListener('click', atualizarTudo);
    $('#btnSenha').addEventListener('click', function () { trocarSenha(false); });
    $('#btnAlteracoes').addEventListener('click', function (ev) { ev.stopPropagation(); abrirPainelAlteracoes(); });
    document.addEventListener('click', function (ev) { var pa = $('#painelAlt'); if (pa && !pa.hidden && !pa.contains(ev.target)) pa.hidden = true; });
    $$('#menu button').forEach(function (b) { b.addEventListener('click', function () { irPara(b.dataset.tela); if (novaVersao) abrirVersaoNova(); }); });
    verVersao(true);
    setInterval(verVersao, 5 * 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) verVersao(); });
    $('#selComp').addEventListener('change', function () { trocarCompetencia(this.value); });
    $('#btnFecharComp').addEventListener('click', alternarFechamento);
    $('#btnPrazo').addEventListener('click', function () { abrirPrazo(); });
    $('#btnMesCons').addEventListener('click', abrirMesConsulta);
    $$('[data-fechar-modal]').forEach(function (b) { b.addEventListener('click', fecharModal); });
    $$('[data-fechar-gaveta]').forEach(function (b) { b.addEventListener('click', fecharGaveta); });
    $('#modal').addEventListener('mousedown', function (ev) { if (ev.target.id === 'modal' && !S.modalTravado) fecharModal(); });
    document.addEventListener('keydown', teclado);
    document.addEventListener('mousedown', function (ev) {
      var m = $('.menu-filtro'); if (m && !m.contains(ev.target)) m.remove();
    });

    var sess = Api.sessao();
    if (sess && sess.usuario.trocarSenha) { $('#telaLogin').hidden = false; trocarSenha(true).then(entrar); }
    else if (sess) entrar();
    else { $('#telaLogin').hidden = false; $('#loginEmail').focus(); }
  }

  // troca de senha (obrigatória no 1º acesso ou depois de senha temporária)
  function trocarSenha(obrigatoria) {
    return new Promise(function (ok) {
      S.modalTravado = obrigatoria;
      abrirModal(obrigatoria ? 'Crie a sua senha' : 'Trocar senha',
        '<div id="errosForm"></div>' +
        (obrigatoria ? '<p>Você entrou com uma senha temporária. Crie a sua senha para continuar.</p>' : '') +
        '<div class="form-grade">' +
        '<div class="campo c6"><label>Senha atual' + (obrigatoria ? ' (a temporária)' : '') + '</label><input type="password" id="tsAtual" autocomplete="current-password"></div>' +
        '<div class="campo c3"><label>Nova senha</label><input type="password" id="tsNova" autocomplete="new-password"><small>Pelo menos 6 caracteres</small></div>' +
        '<div class="campo c3"><label>Repita a nova senha</label><input type="password" id="tsRepete" autocomplete="new-password"></div></div>',
        (obrigatoria ? '' : '<button class="btn" data-fechar-modal>Cancelar</button>') + '<button class="btn principal" id="tsSalvar">Salvar senha</button>');
      $('#modal [data-fechar-modal].fechar').hidden = obrigatoria;
      olhosSenha($('#modal'));
      if (obrigatoria && $('#loginSenha').value) $('#tsAtual').value = $('#loginSenha').value;
      $(obrigatoria && $('#tsAtual').value ? '#tsNova' : '#tsAtual').focus();
      $('#tsSalvar').addEventListener('click', function () {
        var atual = $('#tsAtual').value, nova = $('#tsNova').value, rep = $('#tsRepete').value, erros = [];
        if (!atual) erros.push('Digite a senha atual.');
        if (nova.length < (Api.modo === 'demo' ? 4 : 6)) erros.push('A nova senha precisa ter pelo menos 6 caracteres.');
        if (nova !== rep) erros.push('As duas senhas novas não são iguais.');
        if (erros.length) { $('#errosForm').innerHTML = '<div class="erros-form">' + erros.map(esc).join('<br>') + '</div>'; return; }
        var b = this; b.disabled = true;
        Api.trocarSenha(atual, nova).then(function () {
          S.modalTravado = false; $('#modal [data-fechar-modal].fechar').hidden = false;
          fecharModal(); aviso('Senha salva.', 'ok'); ok();
        }).catch(function (e) { b.disabled = false; $('#errosForm').innerHTML = '<div class="erros-form">' + esc(e.message) + '</div>'; });
      });
    });
  }

  function entrar() {
    S.sessao = Api.sessao();
    $('#telaLogin').hidden = true; $('#telaApp').hidden = false;
    $('#usuarioNome').textContent = S.sessao.usuario.nome;
    $('#usuarioPerfil').textContent = PERFIL_NOME[perfil()] || perfil();
    $('#avatar').textContent = (S.sessao.usuario.nome || '?').replace(/[^A-Za-zÀ-ú\s]/g, '').trim().split(/\s+/).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase();
    $$('[data-so-admin]').forEach(function (e) { e.hidden = perfil() !== 'ADMIN'; });
    $$('[data-so-gestao]').forEach(function (e) { e.hidden = perfil() !== 'ADMIN' && perfil() !== 'GESTOR'; });
    S.comp = R.competencia(R.hojeISO(), C.DIA_INICIO || 26);
    var tela = voltarOndeEstava();
    carregar().then(function () { irPara(tela); });
  }
  // F5 ou login de novo na mesma aba do navegador: volta para a página, o mês e a busca em que a pessoa estava
  var CHAVE_ONDE = 'rotina030303_onde', ONDE = ['tela', 'comp', 'aba', 'busca', 'xAba', 'pxAba', 'verMapa', 'indHist'];
  function guardarOnde() {
    if (!S.sessao || !S.dados) return;
    var o = { email: S.sessao.usuario.email }; ONDE.forEach(function (k) { o[k] = S[k]; });
    if (S.ind) o.ind = { termo: S.ind.termo, pes: S.ind.pes, comp: S.ind.comp, de: S.ind.de, ate: S.ind.ate };
    if (S.pxInd) o.pxInd = { termo: S.pxInd.termo, nome: S.pxInd.nome, comp: S.pxInd.comp, de: S.pxInd.de, ate: S.pxInd.ate };
    try { sessionStorage.setItem(CHAVE_ONDE, JSON.stringify(o)); } catch (e) { /* sem espaço: abre na primeira página */ }
  }
  function voltarOndeEstava() {
    var o = null; try { o = JSON.parse(sessionStorage.getItem(CHAVE_ONDE) || 'null'); } catch (e) { }
    if (!o || o.email !== S.sessao.usuario.email || !/^\d{4}-\d{2}$/.test(o.comp || '')) return 'rotina';
    ONDE.forEach(function (k) { if (o[k] !== undefined) S[k] = o[k]; });
    if (o.ind) S.ind = o.ind; if (o.pxInd) S.pxInd = o.pxInd;
    var b = $$('#menu button').filter(function (x) { return x.dataset.tela === o.tela; })[0];
    return b && !b.hidden ? o.tela : 'rotina';
  }
  // botão do alto, em todas as páginas: lê tudo de novo e continua na mesma página
  function atualizarTudo() {
    var b = $('#btnAtualizarTudo'), antes = S.dados, y = window.scrollY;
    if (b.disabled) return;
    if (novaVersao) { abrirVersaoNova(); return; }
    verVersao();
    b.disabled = true; b.classList.add('girando');
    S.conf = null; S.cidDia = null; S.pux = null; if (S.rem) S.rem.velho = true; if (S.ind) { S.ind.chave = ''; S.ind.regs = null; }
    S.recarregar = false;
    carregar().then(function () {
      b.disabled = false; b.classList.remove('girando');
      if (!S.dados) return;
      irPara(S.tela); window.scrollTo(0, y);
      if (S.dados !== antes) aviso('Dados atualizados.', 'ok');
    });
  }

  function periodo() { return R.periodoDaCompetencia(S.comp, diaIni()); }

  function carregar() {
    $('#conteudo').innerHTML = '<div class="carregando">Carregando…</div>';
    var p = R.periodoDaCompetencia(S.comp, (S.dados && S.dados.config.diaInicio) || C.DIA_INICIO || 26);
    return Api.carregar(p.de, p.ate).then(function (d) {
      S.dados = d;
      S.dados.config = S.dados.config || {};
      S.dados.config.fechadas = S.dados.config.fechadas || [];
      S.dados.config.reabertas = S.dados.config.reabertas || [];
      recalcular(); contarAnot();
      montarBarraCompetencia();
      var d0 = new Date();
      $('#ultimaAtualizacao').textContent = '| Última atualização: ' + R.dataBR(R.hojeISO()) + ' às ' + d0.toTimeString().slice(0, 5);
      atualizarSino();
      carregarConferencia(); // bases do dia em segundo plano (não trava a tela)
      return carregarChat().then(function (x) { if (window.Remuneracao && window.Remuneracao.adiantar) window.Remuneracao.adiantar(S, periodo()); return x; });
    }).catch(function (e) {
      falhou(e);
      if (/login|sess[aã]o expirou/i.test(e.message)) { Api.sair(); setTimeout(function () { location.reload(); }, 1500); }
    });
  }

  // ---------- alterações feitas por pessoas (sino no topo) ----------
  var CHAVE_VISTO = 'rotina030303_alteracoes_vistas';
  function alteracoesHumanas() {
    return (S.dados && S.dados.auditoria || []).filter(function (a) {
      return a.usuario && !/formul[aá]rio|^sistema$/i.test(a.usuario) && /ALTERAR|PROMAX|EXCLUIR|INCLUIR|IMPORTAR|XADREZ|CADASTRO|USUARIO|COMPETENCIA|CHAT/.test(a.acao || '');
    }).slice().reverse();
  }
  function vistoEm() { try { return localStorage.getItem(CHAVE_VISTO) || ''; } catch (e) { return ''; } }
  function atualizarSino() {
    var eu = S.sessao ? S.sessao.usuario.nome : '', visto = vistoEm();
    var grupos = {};
    alteracoesHumanas().forEach(function (a) { if (a.quando > visto && a.usuario !== eu) grupos[a.usuario + '|' + a.quando] = 1; });
    var n = Object.keys(grupos).length;
    var b = $('#nAlt'); if (!b) return;
    b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
  }
  function abrirPainelAlteracoes() {
    var pa = $('#painelAlt');
    if (!pa.hidden) { pa.hidden = true; return; }
    var visto = vistoEm(), lista = [];
    // várias linhas gravadas no mesmo segundo pela mesma pessoa = uma importação: vira um item só
    alteracoesHumanas().forEach(function (a) {
      var u = lista[lista.length - 1];
      if (u && u.usuario === a.usuario && u.quando === a.quando) { u.qtd = (u.qtd || 1) + 1; return; }
      if (lista.length < 40) lista.push({ quando: a.quando, usuario: a.usuario, acao: a.acao, alvo: a.alvo, detalhe: a.detalhe });
    });
    lista.forEach(function (a) { if (a.qtd > 1) { a.acao = 'LOTE'; a.alvo = a.qtd + ' linhas da rotina'; a.detalhe = 'Importação / atualização em lote'; } });
    pa.innerHTML = '<div class="pa-topo"><b>Últimas alterações</b><button class="btn pequeno" id="paTodas">Ver auditoria completa</button></div>' +
      (lista.length ? lista.map(function (a) {
        var m = a.acao === 'LOTE' ? null : /Mapa (\d+)/.exec(a.alvo || '');
        return '<div class="pa-item' + (a.quando > visto ? ' novo' : '') + '"' + (m ? ' data-mapa="' + m[1] + '"' : '') + '>' +
          '<div><b>' + esc(a.usuario) + '</b> · ' + esc(({ ALTERAR: 'alterou', PROMAX: 'marcou PROMAX', EXCLUIR: 'excluiu', INCLUIR: 'incluiu', IMPORTAR: 'importou', LOTE: 'importou/atualizou' })[a.acao] || a.acao.toLowerCase()) + '</div>' +
          '<div class="pa-alvo">' + esc(a.alvo || '') + '</div>' +
          (a.detalhe ? '<div class="pa-det">' + esc(String(a.detalhe).slice(0, 160)) + '</div>' : '') +
          '<small>' + esc(String(a.quando).slice(8, 10) + '/' + String(a.quando).slice(5, 7) + ' às ' + String(a.quando).slice(11, 16)) + '</small></div>';
      }).join('') : '<p class="pa-vazio">Nenhuma alteração feita por pessoas ainda.</p>');
    pa.hidden = false;
    try { localStorage.setItem(CHAVE_VISTO, agoraTxt()); } catch (e) { }
    atualizarSino();
    $('#paTodas').addEventListener('click', function () { pa.hidden = true; irPara('historico'); });
    $$('.pa-item[data-mapa]', pa).forEach(function (it) {
      it.addEventListener('click', function () { pa.hidden = true; S.busca = it.dataset.mapa; S.aba = ''; S.pagina = 1; irPara('rotina'); });
    });
  }

  // ---------- pedidos do chat da Central de Mapas ----------
  var CHAT_STATUS = { 'PENDENTE': 'Pendente', 'LANÇADO NA ROTINA': 'Lançado na ROTINA', 'RESOLVIDO': 'Resolvido', 'RECUSADO': 'Recusado', 'OK': 'OK', 'CORRIGIDO PELO AGENTE': 'Corrigido pelo agente, a conferir' };
  R.NOMES_ALERTA.PEDIDO_CHAT = 'Pedido no chat';
  function carregarChat() {
    var jaLidas = {};
    ((S.chat && S.chat.itens) || []).forEach(function (p) { if (p.base) jaLidas[p.protocolo] = p.base; });
    return Api.pedidosChat().then(function (c) {
      c.itens.forEach(function (p) { if (jaLidas[p.protocolo]) p.base = jaLidas[p.protocolo]; }); // vale enquanto as bases são lidas de novo
      S.chat = c; S.chatErro = ''; carregarBasesDosPedidos(c); })
      .catch(function (e) { S.chat = null; S.chatErro = e.message; });
  }
  // data, placa e equipe de cada pedido pelas bases, em segundo plano
  function carregarBasesDosPedidos(chat) {
    S.chatBases = !Api.pedidosBases ? Promise.resolve() : Api.pedidosBases().then(function (b) {
      chat.itens.forEach(function (p) { if (b[p.protocolo]) p.base = b[p.protocolo]; });
      if (S.redesenharCentral) S.redesenharCentral();
    }).catch(function () { /* sem as bases, vale o que veio no pedido */ });
  }
  function pedidosDoMapa(mapa) {
    if (!S.chat || !mapa) return [];
    return S.chat.itens.filter(function (p) { return String(p.mapa || '').replace(/\D/g, '') === String(mapa) || (p.mapas || []).map(String).indexOf(String(mapa)) >= 0; });
  }
  // equipe informada no pedido: {mot, aj1, aj2[, aj3]} — campo ausente = "não sabe" (mantém o que está)
  function equipeDoPedido(p) {
    var out = equipeInformada(p), e = (S.pedEsc || {})[p.protocolo] || {};
    Object.keys(e).forEach(function (k) { out[k] = { cod: e[k].cod, nome: e[k].nome }; });
    return out;
  }
  function equipeInformada(p) {
    var out = {}, cab = S.chat && S.chat.cabRotina;
    if (p.rotina && p.rotina.linha && cab && cab.length) {
      var reg = R.abaParaRegistros('chat', [cab, p.rotina.linha], Number(S.comp.slice(0, 4))).registros[0];
      if (reg) {
        ['mot', 'aj1', 'aj2', 'aj3'].forEach(function (k) {
          if (R.norm(reg[k + '_nome']) === 'NAO SABE') return;
          out[k] = { cod: reg[k + '_cod'], nome: reg[k + '_nome'] };
        });
        if (!out.aj3 || (!out.aj3.nome && out.aj3.cod == null)) delete out.aj3;
        completarMotorista(out); completarCodigos(out, p);
        out._data = reg.data; out._placa = reg.placa;
        return out;
      }
    }
    var e = p.equipe || {};
    [['mot', e.mot], ['aj1', e.aj1], ['aj2', e.aj2]].concat(e.mot2 ? [['mot2', e.mot2]] : []).forEach(function (x) {
      var t = R.norm(x[1]);
      if (t === 'NAO SABE') return;
      if (!t) { out[x[0]] = { cod: null, nome: '' }; return; }
      var y = aplicarValor({}, { tipo: 'nome', slot: x[0] }, x[1]);
      out[x[0]] = { cod: y[x[0] + '_cod'] == null ? null : y[x[0] + '_cod'], nome: y[x[0] + '_nome'] };
    });
    completarMotorista(out);
    completarPelasBases(out, p);
    completarCodigos(out, p);
    return out;
  }
  // "não sabe": romaneio online, depois a matriz do dia (só motorista), depois a 03.11.29 (quem escolhe é o servidor)
  function completarPelasBases(eq, p) {
    var b = p.base; if (!b) return;
    var doisIguais = b.mot && eq.mot2 && R.mesmaPessoa({ slot: 'mot', cod: b.mot.cod, nome: b.mot.nome }, { slot: 'mot', cod: eq.mot2.cod, nome: eq.mot2.nome });
    if (b.mot && !doisIguais && (!eq.mot || (!eq.mot.nome && eq.mot.cod == null))) eq.mot = { cod: b.mot.cod, nome: b.mot.nome, daBase: true };
    var ja = ['aj1', 'aj2', 'aj3'].map(function (k) { return eq[k]; }).filter(function (x) { return x && (x.nome || x.cod != null); });
    var sobra = (b.ajs || []).filter(function (a) { return !ja.some(function (x) { return (x.cod != null && a.cod != null) ? Number(x.cod) === Number(a.cod) : R.nomesConferem(x.nome, a.nome); }); });
    ['aj1', 'aj2'].forEach(function (k) { if (!eq[k] && sobra.length) { var a = sobra.shift(); eq[k] = { cod: a.cod, nome: a.nome, daBase: true }; } });
  }
  function naoSabe(t) { t = R.norm(t); return !t || t === 'NAO SABE' || t === 'NAO SEI'; }
  // o que as bases dizem do mapa do pedido, com a fonte de cada informação
  function textoBases(p) {
    var b = p.base, eq = p.equipe || {}, t = [];
    if (!b) return '';
    if (b.data) t.push('Data <b>' + R.dataBR(b.data) + '</b> (' + esc(b.dataDe) + ')');
    else if (p.dataMapa) t.push('Data ' + esc(p.dataMapa) + ' (do pedido, confira)');
    if (b.mot && naoSabe(eq.mot)) t.push('Motorista <b>' + esc(b.mot.nome || 'cód. ' + b.mot.cod) + '</b> (' + esc([b.motDe].concat(b.avisos || []).join(', ')) + ')');
    if ((b.ajs || []).length && (naoSabe(eq.aj1) || naoSabe(eq.aj2))) t.push('Ajudantes <b>' + b.ajs.map(function (a) { return esc(a.nome || 'cód. ' + a.cod); }).join(', ') + '</b> (' + esc(b.ajsDe) + ')');
    return '<div class="pelas-bases">' + (t.length ? 'Pelas bases: ' + t.join(' · ') : 'As bases não têm este mapa') + '</div>';
  }
  // nome escrito diferente no chat (falta sobrenome, letra trocada): usa o motorista do cadastro se só um servir
  function completarMotorista(eq) {
    var c = eq.mot && eq.mot.cod == null && / /.test(R.norm(eq.mot.nome)) && motoristaDoNome(eq.mot.nome);
    if (c) eq.mot = { cod: c.cod, nome: c.nome };
  }
  // quem ficou só com o nome ganha o código: a própria pessoa do pedido, depois as bases do mapa, depois o cadastro
  // (o cadastro e o Promax cortam o fim dos nomes compridos: "VILLARROE" é "VILLARROEL")
  function completarCodigos(eq, p) {
    var daBase = confirmadosDoMapa(p);
    ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) {
      var x = eq[k], t = x && R.norm(x.nome); if (!t || x.cod != null) return;
      function serve(c) { var n = R.norm(c.nome); return n.indexOf(' ') > 0 && t.indexOf(' ') > 0 && (n.indexOf(t) === 0 || t.indexOf(n) === 0); }
      var slot = k.indexOf('mot') === 0 ? 'MOT' : 'AJ', eu = p.identificado === 'SIM' && p.codigo !== '' && serve({ nome: p.nome }) && R.porCodigo(S.cad, Number(p.codigo), /^MOT/.test(R.norm(p.funcao)) ? 'MOT' : 'AJ');
      var l = eu && serve(eu) ? [eu] : slot === 'AJ' ? daBase.filter(function (a) { return a.cod != null && serve(a); }) : [];
      if (!l.length) l = S.cad.lista.filter(function (c) { return c.funcao === (slot === 'MOT' ? 'MOTORISTA' : 'AJUDANTE') && serve(c); });
      if (l.length === 1) { x.cod = Number(l[0].cod); x.nome = l[0].nome; }
    });
  }
  // ajudantes do mapa nas bases: o que veio com o pedido, senão a 03.11.29
  function confirmadosDoMapa(p) {
    if (p.base && (p.base.ajs || []).length) return p.base.ajs;
    var b = S.conf && S.conf.dados ? LC.buscar(lancIndice(), String(p.mapa || '').replace(/\D/g, '')) : null;
    return ((b && b.pxAjs) || []).filter(Boolean).map(function (cod) { var c = R.porCodigo(S.cad, cod, 'AJ'); return { cod: cod, nome: c ? c.nome : '' }; });
  }
  // ajudante em branco no pedido não tira da linha quem as bases confirmam junto com os que ele informou
  function manterConfirmados(novo, p) {
    var ajs = R.ajudantes(novo), base = confirmadosDoMapa(p);
    function igual(a, b) { return a.cod != null && b.cod != null ? Number(a.cod) === Number(b.cod) : R.nomesConferem(a.nome, b.nome); }
    if (!ajs.every(function (a) { return base.some(function (b) { return igual(a, b); }); })) return;
    base.forEach(function (b) {
      var vago = ['aj1', 'aj2'].filter(function (k) { return !novo[k + '_nome'] && novo[k + '_cod'] == null; })[0];
      if (!vago || R.ajudantes(novo).some(function (a) { return igual(a, b); }) || (novo.mot2_nome && R.nomesConferem(novo.mot2_nome, b.nome))) return;
      novo[vago + '_cod'] = b.cod == null ? null : Number(b.cod); novo[vago + '_nome'] = b.nome;
    });
  }
  function redesenharPedidos() {
    if (S.tela === 'rotina') desenharGrade();
    if (S.tela === 'painel') telaPainel();
    if (S.tela === 'individual') telaIndividual();
    if (S.tela === 'lancamento' && S.lancPrevia) { S.lancPrevia(); lancLista(); }
    if (!$('#gaveta').hidden && S.gavetaId) abrirDetalhes(S.gavetaId);
    if (S.redesenharCentral) S.redesenharCentral();
    if (S.tela === 'rotina') desenharResumo();
  }
  // a mesma pessoa pediu a mesma coisa do mesmo mapa mais de uma vez: tratar um trata os outros que estão pendentes (igual ao servidor)
  function pedidosIguais(p, status) {
    function chave(x) { var m = String(x.mapa || '').replace(/\D/g, ''); return m && [m, R.norm(x.funcao).slice(0, 3), String(x.codigo || '').replace(/\D/g, '') || R.norm(x.nome), R.norm(x.tipo), !!x.naoFez].join('|'); }
    var k = chave(p);
    return !k || status === 'PENDENTE' || status === 'RECUSADO' ? [] : S.chat.itens.filter(function (x) { return x !== p && x.status === 'PENDENTE' && chave(x) === k; });
  }
  // ---------- "Ver o que foi feito": como o mapa do pedido ficou na planilha, quem fez e quando ----------
  function marcarFeito(p) { S.feitos = [p.protocolo].concat((S.feitos || []).filter(function (x) { return x !== p.protocolo; })); }
  function foiFeito(p) { return p.status !== 'PENDENTE' && p.status !== 'RECUSADO'; }
  function botaoFeito(p) {
    var on = !!(S.pedVer || {})[p.protocolo];
    return '<button type="button" class="btn pequeno" data-ped-ver="' + esc(p.protocolo) + '" aria-expanded="' + on + '">' + (on ? 'Esconder o que foi feito' : 'Ver o que foi feito') + '</button>';
  }
  function painelFeito(p) {
    if (!(S.pedVer || {})[p.protocolo]) return '';
    function quando(t) { t = String(t || ''); return t ? ' em ' + R.dataBR(t.slice(0, 10)) + ' às ' + t.slice(11, 16) : ''; }
    function pes(x) { return x.length ? x.map(function (q) { return (q.cod != null && q.cod !== '' ? '<b>' + esc(q.cod) + '</b> - ' : '') + esc(q.nome || 'sem nome'); }).join('<br>') : '—'; }
    var ms = (p.mapas && p.mapas.length ? p.mapas : [String(p.mapa || '').replace(/\D/g, '')]).filter(Boolean);
    var h = '<p><b>Pedido:</b> ' + esc((CHAT_STATUS[p.status] || p.status).replace(/^[A-Z](?=[a-z])/, function (c) { return c.toLowerCase(); })) + (p.tratadoPor ? ' por ' + esc(p.tratadoPor) + quando(p.tratadoEm) : '') + (p.obs ? '. ' + esc(p.obs) : '') + '.</p>';
    ms.forEach(function (m) {
      var l = linhasDoMapa(m, true);
      l.forEach(function (r) {
        var eq = R.equipe(r);
        h += '<table class="compara"><tr><th colspan="2">Mapa ' + esc(r.mapa) + ' na planilha' + (R.segundaEquipe(r) ? ' (2ª equipe)' : '') + '</th></tr>' +
          '<tr><td>Data</td><td>' + R.dataBR(r.data) + '</td></tr><tr><td>Placa</td><td>' + esc(r.placa || '—') + '</td></tr>' +
          '<tr><td>Motorista</td><td>' + pes(eq.filter(function (q) { return q.slot.indexOf('mot') === 0; })) + '</td></tr>' +
          '<tr><td>Ajudantes</td><td>' + pes(R.ajudantes(r)) + '</td></tr>' +
          '<tr><td>PROMAX</td><td>' + (r.promax === 'OK' ? 'OK' : 'Pendente') + '</td></tr>' +
          (r.obs ? '<tr><td>OBS</td><td>' + esc(r.obs) + '</td></tr>' : '') +
          '<tr><td>Linha criada</td><td>' + esc(r.criado_por || '—') + quando(r.criado_em) + '</td></tr>' +
          (r.alterado_em && r.alterado_em !== r.criado_em ? '<tr><td>Última mudança</td><td>' + esc(r.alterado_por || '—') + quando(r.alterado_em) + '</td></tr>' : '') + '</table>';
      });
      if (!l.length) h += '<p>O mapa ' + esc(m) + (S.plan && S.plan.lendo ? ': procurando nos outros meses…' : ' não está na planilha.') + '</p>';
      var hist = (S.dados.auditoria || []).filter(function (a) { return new RegExp('^Mapa ' + m + '(\\D|$)').test(a.alvo || ''); }).slice(-4).reverse();
      if (hist.length) h += '<div class="hist"><b>O que mudou no mapa ' + esc(m) + '</b>' + hist.map(function (a) { return '<div>' + esc(a.usuario) + quando(a.quando) + '<br>' + esc(a.detalhe) + '</div>'; }).join('') + '</div>';
    });
    return '<div class="ped-feito">' + h + '</div>';
  }
  // depois de salvar o formulário aberto pela Central, volta para ela já mostrando como ficou
  function voltarCentral(p) {
    if (S.daCentral !== p.protocolo) return;
    S.daCentral = ''; S.pedVer = {}; S.pedVer[p.protocolo] = true;
    setTimeout(function () { if ($('#modal').hidden) reabrirCentral(); }, 0);
  }
  // a tela muda na hora; se a planilha não gravar, volta como estava
  function mudarStatusPedido(p, status, obs) {
    var l = [p].concat(pedidosIguais(p, status)), era = l.map(function (x) { return { status: x.status, tratadoPor: x.tratadoPor, tratadoEm: x.tratadoEm }; });
    l.forEach(function (x) { x.status = status; });
    if (foiFeito(p)) marcarFeito(p);
    S.gravando = (S.gravando || 0) + 1; redesenharPedidos();
    return Api.statusChat(p.protocolo, status, obs || '').then(function (r) {
      S.gravando--; S.recarregar = true;
      l.forEach(function (x) { x.status = r.status; x.tratadoPor = r.tratadoPor; x.tratadoEm = r.tratadoEm; if (obs) x.obs = obs; });
      redesenharPedidos();
      aviso((l.length > 1 ? 'Pedidos ' : 'Pedido ') + l.map(function (x) { return x.protocolo; }).join(' e ') + ': ' + (CHAT_STATUS[r.status] || r.status) + '.', 'ok');
    }).catch(function (e) { S.gravando--; l.forEach(function (x, i) { Object.assign(x, era[i]); }); redesenharPedidos(); falhou(e); });
  }
  // o servidor viu que o mapa gravado atende (ou deixou de atender) pedidos: a Central e os avisos mudam na hora
  Api.aoMudarCentral = function (c) {
    (c.mudou || []).forEach(function (m) {
      var p = S.chat && S.chat.itens.filter(function (x) { return x.protocolo === m.protocolo; })[0];
      if (p) { p.status = m.status; p.obs = m.obs; p.tratadoPor = m.tratadoPor; p.tratadoEm = m.tratadoEm; if (foiFeito(p)) marcarFeito(p); }
    });
    function nomes(l) { return l.map(function (x) { return x.nome ? R.primeirosNomes(R.norm(x.nome)) : x.protocolo; }).filter(function (n, i, a) { return a.indexOf(n) === i; }).join(', '); }
    var ok = (c.mudou || []).filter(function (x) { return x.status === 'RESOLVIDO'; }), volta = (c.mudou || []).filter(function (x) { return x.status === 'PENDENTE'; }), t = [];
    if (ok.length) t.push('Central: ' + (ok.length > 1 ? ok.length + ' pedidos resolvidos' : 'pedido resolvido') + ' (' + nomes(ok) + ').');
    if (volta.length) t.push('Central: pedido reaberto (' + nomes(volta) + ').');
    (c.abertos || []).slice(0, 3).forEach(function (x) { t.push('Pedido de ' + nomes([x]) + ' continua aberto: ' + x.falta + '.'); });
    if (c.erro) t.push('Os pedidos da Central não puderam ser conferidos agora.');
    if (!t.length) return;
    setTimeout(function () { // depois da mensagem de quem gravou
      if ((c.mudou || []).length) redesenharPedidos();
      var el = $('#aviso'), era = el.hidden ? '' : el.textContent + ' ', ruim = /\berro\b/.test(el.className) && era;
      aviso(era + t.join(' '), ruim ? 'erro' : 'ok');
      clearTimeout(tAviso); tAviso = setTimeout(function () { el.hidden = true; }, 7000);
    }, 400);
  };
  // o mapa ficou resolvido: fecha na Central os pedidos dessa pessoa para ele
  function fecharPedidosDoMapa(r, pes) {
    if (obsStatus(r).st !== 'OK') return Promise.resolve();
    var p = pedidosDaPessoa(pes).filter(function (x) { return x.status === 'PENDENTE' && String(x.mapa || '').replace(/\D/g, '') === String(r.mapa); })[0];
    return p ? mudarStatusPedido(p, 'RESOLVIDO', 'Mapa resolvido na Consulta individual').then(function () { if (p.status === 'RESOLVIDO') return fecharPedidosDoMapa(r, pes); }) : Promise.resolve();
  }
  // nome incompleto no pedido ("JESUS", "OUTRO JESUS"): quem pode ser, pelo Xadrez; sem ninguém lá, pelo cadastro
  function sugestoesDeNome(p) {
    if (p.status !== 'PENDENTE' || p.naoFez) return [];
    var eq = equipeDoPedido(p), esc0 = (S.pedEsc || {})[p.protocolo] || {}, mapa = p.base && p.base.data ? R.competencia(p.base.data, diaIni()) : S.comp;
    return ['mot', 'mot2', 'aj1', 'aj2'].map(function (k) {
      var t = R.norm((p.equipe || {})[k]), x = eq[k], mot = k.indexOf('mot') === 0;
      if (naoSabe(t) || !x || (x.cod != null && !esc0[k])) return null;
      var pal = t.replace(/[^A-Z0-9 ]/g, ' ').split(' ').filter(function (w) { return w.length > 2 && !/^(OUTRO|OUTRA|NAO|SEI|SABE|LEMBRO|ACHO|QUE|UM|DOS|DAS|COM|NOME|AJUDANTE|MOTORISTA|SOBRENOME)$/.test(w); });
      if (!pal.length) return null;
      function serve(c) { var n = R.norm(c.nome).split(' '); return pal.every(function (w) { return n.some(function (y) { return y.indexOf(w) === 0; }); }); }
      var xs = S.dados.xadrez.filter(function (y) { return y.mes === mapa; }), vistos = {}, l = [];
      if (!xs.length) xs = S.dados.xadrez;
      xs.forEach(function (y) { (mot ? ['mot'] : ['aj1', 'aj2', 'aj3']).forEach(function (z) { var c = { cod: y[z + '_cod'], nome: y[z + '_nome'], daEquipe: !mot && eq.mot && eq.mot.cod != null && Number(y.mot_cod) === Number(eq.mot.cod) }; if (c.cod == null || vistos[c.cod] || !serve(c)) return; vistos[c.cod] = 1; l.push(c); }); });
      if (!l.length) l = S.cad.lista.filter(function (c) { return c.funcao === (mot ? 'MOTORISTA' : 'AJUDANTE') && !/^INATIV/.test(R.norm(c.status)) && serve(c); }).map(function (c) { return { cod: c.cod, nome: c.nome }; });
      var comeca = l.filter(function (c) { return R.norm(c.nome).indexOf(pal[0]) === 0; }); // "JESUS" é antes quem se chama JESUS do que quem tem JESUS no meio
      l = (comeca.length ? comeca : l).filter(function (c) { return !['mot', 'mot2', 'aj1', 'aj2'].some(function (o) { return o !== k && (o.indexOf('mot') === 0) === mot && eq[o] && Number(eq[o].cod) === Number(c.cod) && eq[o].cod != null; }); });
      l.sort(function (a, b) { return (b.daEquipe ? 1 : 0) - (a.daEquipe ? 1 : 0); });
      return l.length ? { k: k, texto: t, l: l.slice(0, 6), sel: esc0[k] && esc0[k].cod } : null;
    }).filter(Boolean);
  }
  function textoSugestoes(p, ed) {
    var l = sugestoesDeNome(p); if (!l.length) return '';
    return '<div class="sugere">' + l.map(function (g) {
      return '<div><span>' + { mot: 'Motorista', mot2: 'Motorista 2', aj1: 'Ajudante 1', aj2: 'Ajudante 2' }[g.k] + ' <b>' + esc(g.texto) + '</b> pode ser:</span> ' + g.l.map(function (c) {
        var on = Number(g.sel) === Number(c.cod), t = c.cod + ' ' + esc(c.nome) + (c.daEquipe ? ' <small>(equipe dele no Xadrez)</small>' : '');
        return ed ? '<button type="button" class="btn pequeno' + (on ? ' principal' : '') + '" data-ped-nome="' + esc(p.protocolo) + '|' + g.k + '|' + c.cod + '">' + (on ? '✓ ' : '') + t + '</button>' : '<b>' + t + '</b>';
      }).join(' ') + '</div>';
    }).join('') + (ed ? '<small>Clique no nome certo e depois no botão azul abaixo.</small>' : '') + '</div>';
  }
  function cartaoPedido(p, ed, temLinha) {
    if (temLinha === undefined) temLinha = !!S.gavetaId;
    var eq = p.equipe || {}, naGaveta = arguments.length < 3, linhas = temLinha && ed ? linhasDoMapa(String(p.mapa || '').replace(/\D/g, ''), true) : [];
    // o pedido fala de um motorista que não está em nenhuma linha do mapa: pode ser a 2ª equipe
    var outraEquipe = linhas.length && !p.naoFez && !naoSabe(eq.mot) && !linhas.some(function (r) { return [r.mot_nome, r.mot2_nome].some(function (n) { return n && R.nomesConferem(n, eq.mot); }); });
    var botoes = ed ? ['LANÇADO NA ROTINA', 'RESOLVIDO', 'RECUSADO', 'PENDENTE'].filter(function (st) { return st !== p.status; })
      .map(function (st) {
        return '<button class="btn pequeno' + (st === 'RECUSADO' ? ' perigo' : '') + '" data-ped-status="' + esc(p.protocolo) + '|' + st + '">' +
          { 'LANÇADO NA ROTINA': 'Lançado', 'RESOLVIDO': 'Resolvido', 'RECUSADO': 'Recusar', 'PENDENTE': 'Voltar a pendente' }[st] + '</button>';
      }).join(' ') : '';
    return '<div class="pedido' + (p.status === 'PENDENTE' ? ' pendente' : '') + '">' +
      '<div class="pedido-topo"><b>' + esc(p.tipo) + '</b><span class="st">' + esc(CHAT_STATUS[p.status] || p.status) + '</span></div>' +
      '<small>' + esc(p.protocolo) + ' · ' + esc(p.data) + ' ' + esc(p.hora || '') + ' · mapa ' + esc(p.mapa || '—') + '</small>' +
      '<div>Pedido de <b>' + esc(p.nome) + '</b> (' + esc(p.funcao) + ' ' + esc(p.codigo) + ')' + (p.identificado === 'SIM' ? '' : ' · <i>não identificado</i>') + '</div>' +
      ((eq.mot || eq.aj1 || eq.aj2) ? '<div>Equipe informada: Mot. <b>' + esc(eq.mot || '—') + '</b>' + (eq.mot2 ? ' · Mot. 2 <b>' + esc(eq.mot2) + '</b>' : '') + ' · Aj.1 <b>' + esc(eq.aj1 || '—') + '</b> · Aj.2 <b>' + esc(eq.aj2 || '—') + '</b></div>' : '') +
      (p.naoFez ? '<div class="nao-fez">Diz que <b>não fez</b> este mapa</div>' : '') + textoBases(p) + textoSugestoes(p, ed) +
      (p.descricao ? '<div>💬 "' + esc(p.descricao) + '"</div>' : '') +
      (p.tratadoPor ? '<small>Último tratamento: ' + esc(p.tratadoPor) + ' · ' + esc(p.tratadoEm || '') + '</small>' : '') +
      (ed ? avisoFechar(p) + '<div class="pedido-acoes">' + (p.naoFez ? '<button class="btn pequeno principal" data-ped-tirar="' + esc(p.protocolo) + '">Tirar do mapa</button> ' : (eq.mot || eq.aj1 || eq.aj2 || (p.rotina && p.rotina.linha)) ? '<button class="btn pequeno principal" data-ped-usar="' + esc(p.protocolo) + '">' + (temLinha ? 'Usar equipe do pedido no mapa' : 'Criar linha com esta equipe') + '</button> ' : '') +
        (linhas.length && !naGaveta && podeEditar(linhas[0].data) ? '<button class="btn pequeno" data-ped-editar="' + esc(p.protocolo) + '">Editar linha</button> ' : '') +
        (outraEquipe ? '<button class="btn pequeno" data-ped-segunda="' + esc(p.protocolo) + '" title="Mantém a equipe que já está no mapa e inclui esta em outra linha">Incluir como 2ª equipe</button> ' : '') + botoes + '</div>' : '') +
      (!naGaveta && foiFeito(p) ? '<div class="pedido-acoes">' + botaoFeito(p) + '</div>' + painelFeito(p) : '') +
      '</div>';
  }
  // "não fiz este mapa": tira só essa pessoa da linha
  function tirarDoMapa(p) {
    var mapa = (p.mapas || [])[0] || p.mapa, r = registroDoPedido(Object.assign({}, p, { mapa: mapa }));
    if (!r && procurandoFora()) { S.plan.promessa.then(function () { tirarDoMapa(p); }); return; }
    if (!r) { aviso('O mapa ' + (mapa || '—') + ' não está na Planilha Operacional.', 'erro'); return; }
    if (mesFechado(r)) return;
    var eu = { slot: 'aj', cod: p.codigo === '' ? null : Number(p.codigo), nome: p.nome };
    var dele = R.equipe(r).filter(function (x) { return R.mesmaPessoa({ slot: 'aj', cod: x.cod, nome: x.nome }, eu); })[0];
    if (!dele) { aviso(R.primeirosNomes(p.nome) + ' já não está no mapa ' + r.mapa + '.', 'erro'); return; }
    var novo = copia(r);
    if (dele.slot === 'mot') {
      var b = p.base && p.base.mot && !R.mesmaPessoa({ slot: 'aj', cod: p.base.mot.cod, nome: p.base.mot.nome }, eu) ? p.base.mot : { cod: null, nome: '' };
      novo.mot_cod = b.cod; novo.mot_nome = b.nome;
      abrirFormRegistro(novo, null, function () { mudarStatusPedido(p, 'LANÇADO NA ROTINA', 'Motorista trocado: não fez o mapa'); voltarCentral(p); });
      return;
    }
    novo[dele.slot + '_cod'] = null; novo[dele.slot + '_nome'] = '';
    confirmar('Tirar ' + dele.nome + ' do mapa ' + r.mapa + ' de ' + R.dataBR(r.data) + '?', 'Tirar do mapa').then(function (ok) {
      if (!ok) return;
      salvarRegistro(novo, 'Nome retirado do mapa.').then(function () { mudarStatusPedido(p, 'LANÇADO NA ROTINA', 'Nome retirado do mapa ' + r.mapa); voltarCentral(p); });
    });
  }
  function ligarPedidos(raiz, r0) {
    $$('[data-ped-ver]', raiz).forEach(function (b) {
      b.addEventListener('click', function () { var k = b.dataset.pedVer; S.pedVer = S.pedVer || {}; S.pedVer[k] = !S.pedVer[k]; redesenharPedidos(); });
    });
    $$('[data-ped-usar],[data-ped-editar],[data-ped-segunda],[data-ped-tirar]', raiz).forEach(function (b) {
      b.addEventListener('click', function () { S.daCentral = raiz.id === 'chatLista' || raiz.id === 'chatLado' ? b.dataset.pedUsar || b.dataset.pedEditar || b.dataset.pedSegunda || b.dataset.pedTirar : ''; });
    });
    $$('[data-ped-juntos]', raiz).forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation(); var m = b.dataset.pedJuntos, g = pedidosJuntos(m), r = g && registroDoMapa(m, true); if (!g) return;
        b.disabled = true; b.textContent = 'Conferindo nas bases…';
        Promise.resolve(!r && procurandoFora() ? S.plan.promessa : null).then(function () { r = registroDoMapa(m, true); return Promise.all(g.l.reduce(function (a, p) { return a.concat(basesQueFaltam(p, r)); }, [])); })
          .then(function () { usarJuntos(m, raiz.id === 'chatLista'); });
      });
    });
    $$('[data-ped-nome]', raiz).forEach(function (b) {
      b.addEventListener('click', function () {
        var x = b.dataset.pedNome.split('|'), T = S.pedEsc = S.pedEsc || {}, e = T[x[0]] = T[x[0]] || {}, k = x[1], p = pedidoDe(x[0]);
        var g = sugestoesDeNome(p).filter(function (y) { return y.k === k; })[0], c = g && g.l.filter(function (y) { return String(y.cod) === x[2]; })[0]; if (!c) return;
        if (e[k] && String(e[k].cod) === x[2]) e[k] = undefined; else e[k] = { cod: Number(c.cod), nome: c.nome };
        T[x[0]] = JSON.parse(JSON.stringify(e)); redesenharPedidos();
      });
    });
    $$('[data-ped-tirar]', raiz).forEach(function (b) {
      b.addEventListener('click', function () { var p = S.chat.itens.filter(function (i) { return i.protocolo === b.dataset.pedTirar; })[0]; if (p) tirarDoMapa(p); });
    });
    $$('[data-ped-status]', raiz).forEach(function (b) {
      b.addEventListener('click', function () {
        var x = b.dataset.pedStatus.split('|'), p = S.chat.itens.filter(function (i) { return i.protocolo === x[0]; })[0];
        if (!p) return;
        function fechar() { S.pedAviso = ''; mudarStatusPedido(p, x[1], x[1] === 'LANÇADO NA ROTINA' ? 'Pelo site da ROTINA' : ''); }
        if (x[2] || !/^(LANÇADO NA ROTINA|RESOLVIDO)$/.test(x[1])) { fechar(); return; }
        // fechar o pedido não lança o mapa: avisa antes se quem pediu ainda não está na planilha
        var espera = faltaLancar(p) && procurandoFora(); if (espera) { b.disabled = true; b.textContent = 'Conferindo…'; }
        Promise.resolve(espera ? S.plan.promessa : null).then(function () {
          if (!faltaLancar(p)) { fechar(); return; }
          S.pedAviso = p.protocolo + '|' + x[1]; redesenharPedidos();
        });
      });
    });
    $$('[data-ped-usar]', raiz).forEach(function (b) {
      b.addEventListener('click', function () {
        var p = pedidoDe(b.dataset.pedUsar);
        if (!p) return;
        if (r0 === undefined && !registroDoPedido(p) && procurandoFora()) { // o mapa pode ser de outro mês: espera a leitura para não criar linha repetida
          b.dataset.rotulo = b.textContent; b.disabled = true; b.textContent = 'Procurando o mapa…';
          S.plan.promessa.then(function () { usarDepoisDasBases(p, r0, b); });
          return;
        }
        usarDepoisDasBases(p, r0, b);
      });
    });
    $$('[data-ped-editar]', raiz).forEach(function (b) {
      b.addEventListener('click', function () { var p = pedidoDe(b.dataset.pedEditar), r = p && (registroPorId(b.dataset.linha) || registroDoPedido(p)); if (r) abrirFormRegistro(r, null, function (s) {
        // fecha o pedido se a linha ficou OK ou se quem pediu entrou na equipe agora
        if (p.status === 'PENDENTE' && (obsStatus(s).st === 'OK' || (!p.naoFez && !estaNaLinha(r, p.nome) && estaNaLinha(s, p.nome)))) mudarStatusPedido(p, 'RESOLVIDO', 'Linha corrigida e resolvida no site');
        voltarCentral(p);
      }); });
    });
    $$('[data-ped-segunda]', raiz).forEach(function (b) {
      b.addEventListener('click', function () {
        var p = pedidoDe(b.dataset.pedSegunda), r = p && registroDoMapa(p.mapa, true); if (!r || mesFechado(r)) return;
        var eq = equipeDoPedido(p), pre = {};
        ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) { if (eq[k] && !eq[k].daBase) { pre[k + '_cod'] = eq[k].cod; pre[k + '_nome'] = eq[k].nome; } });
        novaSegundaEquipe(r, pre, function () { mudarStatusPedido(p, 'LANÇADO NA ROTINA', 'Incluído como 2ª equipe do mapa'); voltarCentral(p); });
      });
    });
  }
  // o pedido é para entrar no mapa e a pessoa ainda não está nele: o que falta, em palavras
  function faltaLancar(p) {
    if (!pedeInclusao(p)) return '';
    var m = mapasDoPedido(p)[0], l = linhasDoMapa(m, true), q = quemPediu(p);
    if (!l.length) return 'O mapa ' + m + ' não está na Planilha Operacional.' + textoExcluido(m);
    return l.some(function (r) { return R.equipe(r).some(function (x) { return igualPes(x, q); }); }) ? '' : R.primeirosNomes(q.nome) + ' não está na linha do mapa ' + m + '.';
  }
  function avisoFechar(p) {
    var x = String(S.pedAviso || '').split('|'); if (x[0] !== p.protocolo) return '';
    var f = faltaLancar(p); if (!f) return '';
    return '<div class="ped-aviso" role="alert"><b>⚠ ' + esc(f) + '</b><span>Este botão só fecha o pedido, não lança o mapa. Para lançar, use o botão azul abaixo.</span><button type="button" class="btn pequeno" data-ped-status="' + esc(p.protocolo) + '|' + esc(x[1]) + '|sim">Só fechar o pedido</button></div>';
  }
  // linha do mapa que alguém excluiu (a mais recente)
  function excluidoDoMapa(m) {
    return (S.dados.registros || []).concat((S.plan && S.plan.regs) || []).filter(function (r) { return r.excluido && String(r.mapa) === String(m); }).sort(function (a, b) { return String(a.alterado_em) < String(b.alterado_em) ? 1 : -1; })[0] || null;
  }
  function textoExcluido(m) {
    var r = excluidoDoMapa(m), t = r ? String(r.alterado_em || '') : '';
    return r ? ' A linha dele foi excluída' + (t ? ' em ' + R.dataBR(t.slice(0, 10)) + ' às ' + t.slice(11, 16) : '') + (r.alterado_por ? ' por ' + r.alterado_por : '') + '.' : '';
  }
  function pedidoDe(protocolo) { return S.chat.itens.filter(function (i) { return i.protocolo === protocolo; })[0]; }
  // só espera a leitura das bases quando o pedido depende delas (linha nova, "não sabe", ajudante em branco, nome sem código, placa)
  function basesQueFaltam(p, r) {
    var eq = equipeDoPedido(p), l = [];
    if (!p.base && (!r || ['mot', 'aj1', 'aj2'].some(function (k) { var x = eq[k]; return naoSabe((p.equipe || {})[k]) || !x || (x.nome && x.cod == null); }))) l.push(S.chatBases);
    if ((l.length || !r || !r.placa) && !(S.conf && S.conf.dados)) l.push(carregarConferencia());
    return l;
  }
  function usarDepoisDasBases(p, r0, b) {
    var espera = basesQueFaltam(p, r0 !== undefined ? r0 : registroDoPedido(p)), rotulo = b.dataset.rotulo || b.textContent;
    if (!espera.length) { b.disabled = false; b.textContent = rotulo; usarPedido(p, r0); return; }
    b.disabled = true; b.textContent = 'Conferindo nas bases…';
    Promise.all(espera).then(function () { b.disabled = false; b.textContent = rotulo; usarPedido(p, r0); });
  }
  function estaNaLinha(r, nome) { return !!R.norm(nome) && R.equipe(r).some(function (x) { return R.nomesConferem(x.nome, nome); }); }
  function mesFechado(r) {
    if (podeEditar(r.data)) return false;
    aviso('O mapa ' + r.mapa + ' é de ' + R.dataBR(r.data) + ', de um mês fechado para correção.', 'erro'); return true;
  }
  function usarPedido(p, r0) {
    var eq = equipeDoPedido(p);
    var r = r0 !== undefined ? r0 : registroDoPedido(p);
    if (r) { // linha já existe: troca a equipe
      if (mesFechado(r)) return;
      var novo = copia(r);
      ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) {
        if (!eq[k] || (eq[k].daBase && (r[k + '_nome'] || r[k + '_cod'] != null))) return; // o que o pedido não sabe não troca o que já está na linha
        novo[k + '_cod'] = eq[k].cod; novo[k + '_nome'] = eq[k].nome;
      });
      // o pedido não sabe um dos ajudantes: quem já estava na linha continua, no lugar do que veio só das bases
      R.ajudantes(r).forEach(function (x) {
        if (R.ajudantes(novo).some(function (y) { return x.cod != null && y.cod != null ? Number(x.cod) === Number(y.cod) : R.nomesConferem(x.nome, y.nome); })) return;
        var k = ['aj1', 'aj2'].filter(function (s) { var t = (p.equipe || {})[s]; return R.norm(t) && naoSabe(t) && (!eq[s] || eq[s].daBase); })[0];
        if (k && !R.ajudantes(r).some(function (y) { return y.slot === k; })) { novo[k + '_cod'] = x.cod; novo[k + '_nome'] = x.nome; }
      });
      manterConfirmados(novo, p);
      // quem também pediu este mapa e já está na linha não sai porque o outro pedido não fala dele
      R.ajudantes(r).forEach(function (x) {
        if (R.ajudantes(novo).some(function (y) { return igualPes(x, y); }) || !pedidosDoMapa(r.mapa).some(function (o) { return o !== p && o.status !== 'RECUSADO' && pedeInclusao(o) && !/^MOT/.test(R.norm(o.funcao)) && igualPes(quemPediu(o), x); })) return;
        var k = ['aj1', 'aj2', 'aj3', 'aj4'].filter(function (s) { return !novo[s + '_nome'] && novo[s + '_cod'] == null; })[0];
        if (k) { novo[k + '_cod'] = x.cod; novo[k + '_nome'] = x.nome; }
      });
      if (!novo.placa) novo.placa = placaDoMapa(novo, p.placa).placa;
      // pedido do gestor: usar a equipe já deixa PROMAX OK e status OK
      var nota = obsStatus(r).nota;
      novo.promax = 'OK'; novo.obs = montarObs('OK', /RECARGA/.test(R.norm(r.obs)) ? 'RECARGA' : /VERIFICAR/.test(R.norm(nota)) ? '' : nota);
      novo.obs = comSegunda(novo.obs, R.segundaEquipe(r));
      novo.obs = comTerc(novo.obs, R.terceirizado(r) && !R.ajudantes(novo).length);
      var semCod = R.equipe(novo).some(function (x) { return x.cod == null; });
      if (semCod) aviso('Não achei o código de alguém da equipe no cadastro. Complete e salve.', 'erro');
      if (semCod || R.validarRegistro(novo, S.cad).length) { // falta algo (ex.: placa): abre para completar em vez de só dar erro
        abrirFormRegistro(novo, { _placa: p.placa }, function () { mudarStatusPedido(p, 'LANÇADO NA ROTINA', 'Equipe aplicada pelo site da ROTINA'); voltarCentral(p); });
        return;
      }
      var c = S.conf && S.conf.dados ? CF.compararPromax(novo, lancIndice().promax) : null;
      aplicarNaHora(r, novo, p, 'LANÇADO NA ROTINA', 'Equipe aplicada pelo site da ROTINA', 'Equipe do pedido aplicada, com PROMAX e status OK.')
        .then(function (ok) { if (ok && c && c.st !== 'OK') aviso('Mapa ' + novo.mapa + ' ficou com PROMAX OK, mas na 03.11.29 está diferente: ' + c.txt + '.', 'erro'); });
    } else { // mapa não está na rotina: abre o formulário já preenchido
      var pre = { mapa: String(p.mapa || '').replace(/\D/g, ''), data: (p.base && p.base.data) || eq._data || R.brParaISO(p.dataMapa) || R.brParaISO(p.data), _data: (p.base && p.base.data) ? 'Data: ' + p.base.dataDe : p.dataMapa ? 'Data do pedido, confira' : 'Dia do pedido, confira a data do mapa', placa: eq._placa || '', _placa: p.placa || (p.base && p.base.placa) };
      ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) { if (eq[k]) { pre[k + '_cod'] = eq[k].cod; pre[k + '_nome'] = eq[k].nome; } });
      abrirFormRegistro(null, pre, function () { mudarStatusPedido(p, 'LANÇADO NA ROTINA', 'Linha criada pelo site da ROTINA'); voltarCentral(p); });
    }
  }

  function trocarNaTela(r) {
    guardarNoPlano(r);
    [S.dados.registros, (S.ind && S.ind.regs) || []].forEach(function (l) { l.forEach(function (x, i) { if (x.id === r.id) l[i] = r; }); });
    recalcular(); if (S.ind && S.ind.regs) analisarInd();
  }
  // a tela muda na hora e a gravação (linha e status do pedido juntos) segue por trás; se falhar, volta como estava
  function aplicarNaHora(antes, novo, p, status, obs, msg) {
    var era = { status: p.status, tratadoPor: p.tratadoPor, tratadoEm: p.tratadoEm }, iguais = pedidosIguais(p, status);
    function osIguais(x) { iguais.forEach(function (i) { Object.assign(i, x); }); }
    osIguais({ status: status });
    S.gravando = (S.gravando || 0) + 1;
    trocarNaTela(novo); p.status = status; marcarFeito(p); redesenharPedidos(); aviso('Mapa ' + novo.mapa + ': aplicado. Gravando na planilha…', 'ok');
    return Api.salvarRegistro(novo, { protocolo: p.protocolo, status: status, obs: obs }).then(function (salvo) {
      var st = salvo._pedido, falha = salvo._pedidoErro; delete salvo._pedido; delete salvo._pedidoErro;
      S.gravando--; S.recarregar = true; trocarNaTela(salvo);
      if (st) { p.tratadoPor = st.tratadoPor; p.tratadoEm = st.tratadoEm; p.obs = obs; osIguais({ tratadoPor: st.tratadoPor, tratadoEm: st.tratadoEm }); } else { p.status = era.status; osIguais({ status: 'PENDENTE' }); }
      redesenharPedidos(); atualizarSino();
      if (!st) { aviso('Mapa ' + novo.mapa + ' gravado, mas o pedido continua pendente' + (falha ? ': ' + falha : '.'), 'erro'); return false; }
      aviso('Mapa ' + novo.mapa + ': ' + msg, 'ok'); return true;
    }, function (e) {
      S.gravando--; Object.assign(p, era); osIguais({ status: 'PENDENTE' }); trocarNaTela(antes); redesenharPedidos();
      aviso('O mapa ' + novo.mapa + ' NÃO foi gravado e voltou como estava: ' + e.message, 'erro'); return false;
    });
  }
  window.addEventListener('beforeunload', function (ev) { if (S.gravando) { ev.preventDefault(); ev.returnValue = ''; } });

  function pedidosPendentes() { return S.chat ? S.chat.itens.filter(function (p) { return p.status === 'PENDENTE'; }) : []; }
  function registroDoMapa(mapa, outrosMeses) {
    var m = String(mapa || '').replace(/\D/g, '');
    var l = m ? linhasDoMapa(m, outrosMeses) : [];
    return l.filter(function (r) { return !R.segundaEquipe(r); })[0] || l[0] || null;
  }
  function linhasDoMapa(m, outrosMeses) {
    var ids = {}, P = outrosMeses && S.plan, per = periodo();
    // no mês aberto vale o que está na tela; leitura antiga dos outros meses não traz de volta linha que saiu dele
    var fora = !P || !P.regs ? [] : P.dados === S.dados ? P.regs : P.regs.filter(function (r) { return r.data < per.de || r.data > per.ate; });
    return (S.dados.registros || []).concat((S.ind && S.ind.regs) || [], fora).filter(function (r) {
      if (String(r.mapa) !== String(m) || ids[r.id]) return false;
      ids[r.id] = true;
      return !r.excluido;
    });
  }
  // mapa com duas equipes: a linha em que está quem pediu, ou o motorista que a pessoa informou
  function registroDoPedido(p) {
    var l = linhasDoMapa(String(p.mapa || '').replace(/\D/g, ''), true), eq = p.equipe || {};
    return (l.length > 1 && (l.filter(function (r) { return estaNaLinha(r, p.nome); })[0] || l.filter(function (r) { return estaNaLinha(r, eq.mot); })[0])) || registroDoMapa(p.mapa, true);
  }

  // ---------- várias pessoas pedindo o mesmo mapa: uma equipe só, com todos ----------
  function pedeInclusao(p) { return !p.naoFez && /FALTANDO|CORRECAO/.test(R.norm(p.tipo)) && mapasDoPedido(p).length === 1; }
  function igualPes(a, b) { // "BRUNO" no pedido é o BRUNO CHENA que também pediu
    if (a.cod != null && b.cod != null) return Number(a.cod) === Number(b.cod);
    function dentro(x, y) { var n = R.norm(y.nome).split(' '), t = R.norm(x.nome); return x.cod == null && t.length > 2 && t.split(' ').every(function (w) { return n.indexOf(w) >= 0; }); }
    return R.nomesConferem(a.nome, b.nome) || dentro(a, b) || dentro(b, a);
  }
  // quem pediu, como está no cadastro
  function quemPediu(p) {
    var mot = /^MOT/.test(R.norm(p.funcao)), cod = Number(String(p.codigo || '').replace(/\D/g, '')) || null, c = cod && R.porCodigo(S.cad, cod, mot ? 'MOT' : 'AJ');
    if (c && !R.nomesConferem(c.nome, p.nome)) c = null;
    if (!c) { var l = S.cad.lista.filter(function (x) { return x.cod != null && x.funcao === (mot ? 'MOTORISTA' : 'AJUDANTE') && / /.test(R.norm(p.nome)) && R.nomesConferem(x.nome, p.nome); }); c = l.length === 1 ? l[0] : null; }
    return { mot: mot, cod: c ? Number(c.cod) : null, nome: c ? c.nome : R.norm(p.nome) };
  }
  // pedidos pendentes de pessoas diferentes para o mesmo mapa; null se for uma pessoa só
  function pedidosJuntos(mapa) {
    var l = pedidosDoMapa(mapa).filter(function (p) { return p.status === 'PENDENTE' && pedeInclusao(p); }).reverse(), pes = []; // quem pediu primeiro vem primeiro
    l.forEach(function (p) { var q = quemPediu(p); if (!pes.some(function (x) { return x.mot === q.mot && igualPes(x, q); })) pes.push(q); });
    return pes.length > 1 ? { mapa: String(mapa), l: l, pes: pes } : null;
  }
  // a equipe que sai da linha de hoje + quem pediu + quem eles informaram
  function equipeJunta(g) {
    var linhas = linhasDoMapa(g.mapa, true), r = linhas[0] || null, mots = [], mot2 = null, ajs = [], avisos = [], base = null;
    function por(l, x) { if (x && (x.nome || x.cod != null) && !l.some(function (y) { return igualPes(x, y); })) l.push({ cod: x.cod == null ? null : Number(x.cod), nome: x.nome }); }
    var eqs = g.l.map(function (p) { if (p.base && p.base.mot && !base) base = p.base.mot; return equipeDoPedido(p); });
    eqs.forEach(function (e) { if (e.mot2 && !mot2 && (e.mot2.nome || e.mot2.cod != null)) mot2 = { cod: e.mot2.cod, nome: e.mot2.nome }; });
    g.pes.forEach(function (q) { if (!q.mot) por(ajs, q); else if (!(mot2 && igualPes(mot2, q))) por(mots, q); });
    eqs.forEach(function (e) { if (e.mot && !e.mot.daBase && !(mot2 && igualPes(mot2, e.mot))) por(mots, e.mot); });
    eqs.forEach(function (e) { ['aj1', 'aj2', 'aj3'].forEach(function (k) { if (e[k] && !e[k].daBase) por(ajs, e[k]); }); });
    if (r) R.ajudantes(r).forEach(function (a) { por(ajs, a); });
    var atual = r && (r.mot_nome || r.mot_cod != null) ? { cod: r.mot_cod, nome: r.mot_nome } : null, mot = mots[0] || atual || base;
    if (!mot2 && r && (r.mot2_nome || r.mot2_cod != null)) mot2 = { cod: r.mot2_cod, nome: r.mot2_nome };
    if (linhas.length > 1) avisos.push('Este mapa já tem 2 equipes na planilha: confira em qual delas cada um entra.');
    else if (mots.length > 1) avisos.push('Os pedidos falam de motoristas diferentes (' + mots.map(pesSug2).join(' e ') + '): pode ser um mapa com 2 equipes.');
    else {
      if (mots[0] && atual && !igualPes(mots[0], atual)) avisos.push('Hoje a planilha está com o motorista ' + pesSug2(atual) + '.');
      if (!mot) avisos.push('Ninguém informou o motorista.');
      if (ajs.length > 2) avisos.push('Ficam ' + ajs.length + ' ajudantes: confira se todos foram.');
      var bs = g.l.map(function (p) { return p.base; }).filter(Boolean)[0], alem = bs ? (bs.ajs || []).filter(function (x) { return !ajs.some(function (y) { return igualPes(x, y); }); }) : [];
      if (alem.length) avisos.push('As bases mostram também ' + alem.map(pesSug2).join(' e ') + (bs.ajsDe ? ' (' + bs.ajsDe + ')' : '') + ': confira.');
    }
    return { r: r, mot: mot, mot2: mot2, ajs: ajs, avisos: avisos, pode: linhas.length < 2 && mots.length < 2 && ajs.length <= 4 };
  }
  function pesSug2(q) { return (q.cod != null ? q.cod + ' - ' : '') + (q.nome || 'sem nome'); }
  function caixaJuntos(g, ed) {
    var e = equipeJunta(g), todos = e.r && g.pes.every(function (q) { return R.equipe(e.r).some(function (x) { return igualPes(x, q); }); });
    return '<div class="juntos"><b>' + g.pes.length + ' pessoas pediram o mapa ' + esc(g.mapa) + '</b><div>' + g.pes.map(function (q) { return esc((q.mot ? 'Motorista ' : 'Ajudante ') + pesSug2(q)); }).join(' <br>') + '</div>' +
      (todos ? '<div>✓ Todos já estão na linha deste mapa.</div>' : e.pode ? '<div>Sugestão de equipe: Mot. <b>' + esc(e.mot ? pesSug2(e.mot) : '—') + '</b>' + (e.mot2 ? ' · Mot. 2 <b>' + esc(pesSug2(e.mot2)) + '</b>' : '') + e.ajs.map(function (a, i) { return ' · Aj.' + (i + 1) + ' <b>' + esc(pesSug2(a)) + '</b>'; }).join('') + '</div>' : '') +
      e.avisos.map(function (t) { return '<small>⚠ ' + esc(t) + '</small>'; }).join('') +
      (ed && e.pode && !todos && (!e.r || podeEditar(e.r.data)) ? '<div class="pedido-acoes"><button type="button" class="btn pequeno principal" data-ped-juntos="' + esc(g.mapa) + '">' + (e.r ? 'Colocar todos no mapa' : 'Criar linha com todos') + '</button><small>Abre a linha preenchida para você conferir e salvar.</small></div>' : '') + '</div>';
  }
  // abre a linha já com todos; ao salvar, fecha os pedidos de quem entrou
  function usarJuntos(mapa, daCentral) {
    var g = pedidosJuntos(mapa); if (!g) return;
    var e = equipeJunta(g), r = e.r, p0 = g.l[0]; if (!e.pode || (r && mesFechado(r))) return;
    var novo = r ? copia(r) : {};
    if (e.mot) { novo.mot_cod = e.mot.cod; novo.mot_nome = e.mot.nome; }
    if (e.mot2) { novo.mot2_cod = e.mot2.cod; novo.mot2_nome = e.mot2.nome; }
    ['aj1', 'aj2', 'aj3', 'aj4'].forEach(function (k, i) { var a = e.ajs[i]; novo[k + '_cod'] = a ? a.cod : null; novo[k + '_nome'] = a ? a.nome : ''; });
    if (e.ajs.length < 2) manterConfirmados(novo, p0);
    S.daCentral = daCentral ? p0.protocolo : '';
    function fim(s) {
      var salvo = s && s.mapa ? s : registroDoMapa(mapa, true);
      g.l.filter(function (p) { return p.status === 'PENDENTE' && salvo && R.equipe(salvo).some(function (x) { return igualPes(x, quemPediu(p)); }); }).reduce(function (a, p) {
        return a.then(function () { if (p.status === 'PENDENTE') return mudarStatusPedido(p, 'LANÇADO NA ROTINA', 'Equipe de ' + g.pes.length + ' pedidos do mesmo mapa'); });
      }, Promise.resolve());
      voltarCentral(p0);
    }
    if (r) { if (e.ajs.length) novo.obs = comTerc(novo.obs, false); abrirFormRegistro(novo, { _placa: p0.placa }, fim); return; }
    var b = g.l.map(function (p) { return p.base; }).filter(function (x) { return x && x.data; })[0], dp = g.l.map(function (p) { return R.brParaISO(p.dataMapa); }).filter(Boolean)[0], pl = g.l.map(function (p) { return p.placa; }).filter(Boolean)[0];
    novo.mapa = String(mapa); novo.data = (b && b.data) || dp || R.brParaISO(p0.data); novo._data = b ? 'Data: ' + b.dataDe : dp ? 'Data do pedido, confira' : 'Dia do pedido, confira a data do mapa'; novo._placa = pl || (b && b.placa);
    abrirFormRegistro(null, novo, fim);
  }

  // ao lado da solicitação: a linha do mapa na Planilha Operacional, comparada com o que o colaborador informou
  function mapasDoPedido(p) { return (p.mapas && p.mapas.length ? p.mapas.map(String) : [String(p.mapa || '').replace(/\D/g, '')]).filter(Boolean); }
  function pedidoNaPlanilha(p) {
    var ms = mapasDoPedido(p), eq = p.equipe || {}, h = '';
    function pes(l) { return l.map(function (q) { return (q.cod != null && q.cod !== '' ? '<b>' + esc(q.cod) + '</b> - ' : '') + esc(q.nome || 'sem nome'); }).join('<br>') || '—'; }
    function info(r, ks) { // nome que o colaborador deu: está ou não está na linha
      var l = ks.map(function (k) { return eq[k]; }).filter(function (n) { return n && !naoSabe(n); });
      return l.length ? l.map(function (n) { var sim = estaNaLinha(r, n); return '<span class="' + (sim ? 'esta' : 'falta') + '">' + (sim ? '✓ ' : '≠ ') + esc(n) + '</span>'; }).join('<br>') : p.naoFez ? '—' : 'não informou';
    }
    ms.forEach(function (m) {
      var l = linhasDoMapa(m, true);
      l.forEach(function (r) {
        var e = R.equipe(r), dentro = e.some(function (x) { return R.mesmaPessoa({ slot: 'aj', cod: x.cod, nome: x.nome }, { slot: 'aj', cod: p.codigo === '' || p.codigo == null ? null : Number(p.codigo), nome: p.nome }); }) || estaNaLinha(r, p.nome), nome = esc(R.primeirosNomes(R.norm(p.nome))), d = (p.base && p.base.data) || R.brParaISO(p.dataMapa);
        h += '<h3>Mapa ' + esc(m) + (R.segundaEquipe(r) ? ' · 2ª equipe' : '') + '</h3>' +
          '<p class="' + (dentro === !p.naoFez ? 'esta' : 'falta') + '">' + (p.naoFez ? (dentro ? '⚠ ' + nome + ' diz que não fez, mas está nesta linha' : '✓ ' + nome + ' não está nesta linha') : dentro ? '✓ ' + nome + ' já está nesta linha' : '⚠ ' + nome + ' não está nesta linha') + '</p>' +
          '<table class="compara"><tr><th></th><th>Solicitação</th><th>Planilha Operacional</th></tr>' +
          '<tr><td>Data</td><td>' + (d ? R.dataBR(d) : '—') + '</td><td>' + R.dataBR(r.data) + '</td></tr>' +
          '<tr><td>Placa</td><td>' + esc(p.placa || '—') + '</td><td>' + esc(r.placa || '—') + '</td></tr>' +
          '<tr><td>Motorista</td><td>' + info(r, ['mot', 'mot2']) + '</td><td>' + pes(e.filter(function (q) { return q.slot.indexOf('mot') === 0; })) + '</td></tr>' +
          '<tr><td>Ajudantes</td><td>' + info(r, ['aj1', 'aj2']) + '</td><td>' + pes(R.ajudantes(r)) + '</td></tr>' +
          '<tr><td>PROMAX</td><td>—</td><td>' + (r.promax === 'OK' ? 'OK' : 'Pendente') + '</td></tr>' +
          (r.obs ? '<tr><td>OBS</td><td>—</td><td>' + esc(r.obs) + '</td></tr>' : '') + '</table>' +
          '<div class="pedido-acoes">' + (podeEditar(r.data) ? '<button class="btn pequeno principal" data-ped-editar="' + esc(p.protocolo) + '" data-linha="' + esc(r.id) + '">✎ Editar linha</button>' : '<small>Mês fechado para correção.</small>') +
          '<button class="btn pequeno" data-ver-mapa="' + esc(r.id) + '">Abrir na rotina</button></div>';
      });
      if (!l.length) h += '<h3>Mapa ' + esc(m) + '</h3><p>' + (S.plan && S.plan.lendo ? 'Procurando nos outros meses…' : 'Ainda não está na Planilha Operacional.' + esc(textoExcluido(m))) + '</p>';
    });
    return h || '<p>Esta solicitação não diz o número do mapa.</p>';
  }
  // volta para a Central como ela estava: mesmo filtro, busca, solicitação e altura da lista
  function reabrirCentral() { S.centralVolta = S.centralEstado; abrirCentralChat(); }
  // Central de Mapas: resolver pelo site os pedidos que chegam no chat
  function abrirCentralChat(mapa) {
    var volta = S.centralVolta; S.centralVolta = null;
    var busca = volta ? volta.busca : typeof mapa === 'string' ? mapa : '', filtro = volta ? volta.filtro : busca ? 'TODOS' : 'PENDENTE', sel = volta ? volta.sel : ''; // aberta de um mapa: já mostra os pedidos dele
    if (!S.chat) {
      abrirModal('Central de Mapas — pedidos do chat',
        '<div class="erros-form">Não consegui ler os pedidos do chat agora.<br><small>' + esc(S.chatErro || 'Sem conexão') + '</small></div>',
        '<button class="btn" data-fechar-modal>Fechar</button><button class="btn principal" id="chatTentar">Tentar de novo</button>');
      $('#chatTentar').addEventListener('click', function () { carregarChat().then(function () { fecharModal(); if (S.tela === 'rotina') desenharResumo(); abrirCentralChat(mapa); }); });
      return;
    }
    abrirModal('Central de Mapas — pedidos do chat',
      (perfil() === 'ADMIN' || perfil() === 'GESTOR' ? '<div class="central-abas"><button class="btn pequeno ativo" data-central="pedidos">Pedidos</button><button class="btn pequeno" data-central="agente">Agente<span class="ag-n" id="agSugN" title="Números errados do formulário" hidden></span></button></div><div id="painelAgente" hidden></div>' : '') +
      '<p class="central-prazo">Correção aceita: ' + (mesesDoPrazo().filter(function (c) { return !compFechada(c); }).map(linhaPrazo).join(' · ') || 'nenhum período') +
        (perfil() === 'ADMIN' ? ' <button class="btn pequeno" id="chatPrazo">Alterar prazo</button>' : '') + '</p>' +
      '<div class="central-topo"><div class="chips" id="chatFiltros"></div>' +
      '<label class="f-caixa busca">' + icone('lupa') + '<input id="chatBusca" placeholder="Buscar protocolo, nome, código ou mapa…" value="' + esc(busca) + '"></label></div>' +
      '<div class="central-duas"><div id="chatLista" class="central-lista"></div></div>',
      '<a class="btn" href="' + esc(C.CHAT_URL || '#') + '" target="_blank" rel="noopener">Abrir o chat</a><button class="btn principal" data-fechar-modal>Fechar</button>');
    $('#modal .modal-caixa').classList.add('central-caixa');
    if ($('#chatPrazo')) $('#chatPrazo').addEventListener('click', function () { fecharModal(); abrirPrazo(abrirCentralChat); });
    if ($('#painelAgente') && !S.agente && !S.agPre && Api.modo === 'planilha') S.agPre = Api.agentePainel(true).catch(function () { return null; });
    function desenhar() {
      var todos = S.chat.itens, cont = {};
      todos.forEach(function (p) { cont[p.status] = (cont[p.status] || 0) + 1; });
      var ops = [['PENDENTE', 'Pendentes'], ['CORRIGIDO PELO AGENTE', 'A conferir'], ['LANÇADO NA ROTINA', 'Lançados'], ['RESOLVIDO', 'Resolvidos'], ['RECUSADO', 'Recusados'], ['TODOS', 'Todos']];
      $('#chatFiltros').innerHTML = ops.map(function (o) {
        var n = o[0] === 'TODOS' ? todos.length : (cont[o[0]] || 0) + (o[0] === 'RESOLVIDO' ? (cont.OK || 0) : 0);
        return '<button class="chip' + (filtro === o[0] ? ' ativo' : '') + (o[0] === 'PENDENTE' && n ? ' alerta' : '') + '" data-f="' + o[0] + '">' + o[1] + '<span class="n">' + n + '</span></button>';
      }).join('');
      var t = R.norm(busca), topo = $('#chatLista').scrollTop;
      function bate(p) { return !t || R.norm([p.protocolo, p.nome, p.codigo, p.mapa, p.tipo, p.descricao].join(' ')).indexOf(t) >= 0; }
      var lista = todos.filter(function (p) { return (filtro === 'TODOS' || p.status === filtro || (filtro === 'RESOLVIDO' && p.status === 'OK')) && bate(p); });
      // pedidos pendentes do mesmo mapa ficam um embaixo do outro, com a sugestão em cima
      var grupos = {}, primeiro = {};
      lista.forEach(function (p) { var m = p.status === 'PENDENTE' && pedeInclusao(p) ? mapasDoPedido(p)[0] : ''; if (m && !(m in grupos)) grupos[m] = pedidosJuntos(m); if (m && grupos[m] && !primeiro[m]) primeiro[m] = p; });
      function grupoDe(p) { var m = p.status === 'PENDENTE' && pedeInclusao(p) ? mapasDoPedido(p)[0] : ''; return m && grupos[m] ? m : ''; }
      lista = lista.reduce(function (a, p) { var m = grupoDe(p); return !m ? a.concat(p) : primeiro[m] === p ? a.concat(lista.filter(function (x) { return grupoDe(x) === m; })) : a; }, []);
      if (!lista.slice(0, 150).some(function (p) { return p.protocolo === sel; })) sel = lista.length ? lista[0].protocolo : '';
      var ed = podeEditar(), per = periodo();
      lerPlanilhaToda(); // o pedido pode ser de um mapa de outro mês (o mês vira no dia 26)
      // na lista de pendentes, o que acabou de ser tratado fica em cima, para conferir
      var feitos = filtro === 'PENDENTE' ? (S.feitos || []).map(pedidoDe).filter(function (p) { return p && foiFeito(p) && bate(p); }).slice(0, 3) : [];
      $('#chatLista').innerHTML = (feitos.length ? '<div class="feito-agora"><b>✓ Feito agora</b>' + feitos.map(function (p) {
        return '<div class="feito-item"><span>Mapa <b>' + esc(p.mapa || '—') + '</b> · ' + esc(p.nome) + ' · ' + esc(CHAT_STATUS[p.status] || p.status) + '</span> ' + botaoFeito(p) + painelFeito(p) + '</div>';
      }).join('') + '</div>' : '') + (lista.length ? lista.slice(0, 150).map(function (p) {
        var r = registroDoPedido(p), P = S.plan, gr = grupoDe(p);
        return (gr && primeiro[gr] === p ? caixaJuntos(grupos[gr], ed) : '') + '<div class="central-item' + (gr ? ' do-grupo' : '') + '" data-ped-sel="' + esc(p.protocolo) + '">' + cartaoPedido(p, ed, !!r) +
          '<div class="central-mapa">' + (r ? '<button type="button" class="link">Ver ao lado o mapa ' + esc(r.mapa) + ' na planilha (' + R.dataBR(r.data) + ')</button>' + (r.data < per.de || r.data > per.ate ? '<span class="outro-mes">de ' + esc(R.nomeCompetencia(R.competencia(r.data, diaIni()))) + '</span>' : '')
            : '<span class="sem-linha">Mapa ' + esc(p.mapa || '—') + (P.lendo ? ': procurando nos outros meses…' : P.regs ? ' não está na planilha' : ' não está na rotina deste mês') + '</span>') + '</div></div>';
      }).join('') : '<p class="sem-dados">Nenhum pedido ' + (filtro === 'PENDENTE' ? 'pendente' : 'aqui') + '.</p>');
      $$('#chatFiltros [data-f]').forEach(function (b) { b.addEventListener('click', function () { filtro = b.dataset.f; $('#chatLista').scrollTop = 0; desenhar(); }); });
      ligarPedidos($('#chatLista'));
      $$('#chatLista [data-ped-sel]').forEach(function (el) { el.addEventListener('click', function () { if (el.isConnected && sel !== el.dataset.pedSel) { sel = el.dataset.pedSel; lado(); } }); });
      lado(); $('#chatLista').scrollTop = topo;
    }
    // a planilha ao lado da solicitação clicada (no celular, logo abaixo dela)
    function lado() {
      var per = periodo(), p = sel && pedidoDe(sel), el = $('#chatLado'), item;
      S.centralEstado = { busca: busca, filtro: filtro, sel: sel, topo: $('#chatLista').scrollTop };
      if (el) el.remove();
      $$('#chatLista [data-ped-sel]').forEach(function (x) { var on = x.dataset.pedSel === sel; x.classList.toggle('sel', on); if (on) item = x; });
      if (!p || !item) return;
      el = document.createElement('div'); el.id = 'chatLado'; el.className = 'central-lado'; el.setAttribute('aria-live', 'polite'); el.innerHTML = pedidoNaPlanilha(p);
      if (window.matchMedia('(max-width: 900px)').matches) item.appendChild(el); else $('.central-duas').appendChild(el);
      ligarPedidos(el);
      $$('[data-ver-mapa]', el).forEach(function (b) {
        b.addEventListener('click', function () { var id = b.dataset.verMapa, r = registroPorId(id); fecharModal();
          if (r.data < per.de || r.data > per.ate) { abrirDetalhes(id); return; }
          S.aba = r.data; S.busca = ''; S.pagina = 1; irPara('rotina'); abrirDetalhes(id); });
      });
    }
    $('#chatBusca').addEventListener('input', function () { busca = this.value; $('#chatLista').scrollTop = 0; desenhar(); });
    $('#chatLista').addEventListener('scroll', function () { S.centralEstado.topo = this.scrollTop; });
    S.redesenharCentral = function () { if (!$('#modal').hidden && $('#chatLista')) desenhar(); };
    $$('[data-central]').forEach(function (b) {
      b.addEventListener('click', function () {
        var ag = b.dataset.central === 'agente';
        $$('[data-central]').forEach(function (x) { x.classList.toggle('ativo', x === b); });
        $('#painelAgente').hidden = !ag; $('.central-topo').hidden = ag; $('#chatLista').hidden = ag;
        if (ag) carregarAgente(); else desenhar();
      });
    });
    desenhar(); contarSug();
    if (!(S.conf && S.conf.dados)) carregarConferencia().then(sugRefazer);
    if (S.plan && S.plan.lendo) S.plan.promessa.then(sugRefazer);
    if (volta) $('#chatLista').scrollTop = volta.topo;
  }

  // ---------- agente da Central: três filas e histórico ----------
  var FILAS = [['VERDE', 'Verde', 'As bases confirmam'], ['AMARELO', 'Amarelo', 'Tem dúvida: precisa de você'], ['VERMELHO', 'Vermelho', 'O agente não mexe'], ['FORM', 'Formulário', ''], ['FORA', 'Fora do mês', 'Mapa de um mês que já fechou'], ['HISTORICO', 'Histórico', ''], ['APROVAR', 'Aprovar', ''], ['APROVADOS', 'Aprovados', '']];
  var AG_ACAO = { INCLUIR: 'Incluir o mapa', ALTERAR: 'Corrigir a equipe', RETIRAR: 'Tirar a pessoa', FECHAR: 'Só fechar o pedido', FORA: 'Mapa fora do mês', HUMANO: 'Precisa de uma pessoa', NADA: 'Não mexer' };
  function carregarAgente() {
    var el = $('#painelAgente'); if (!el) return;
    // mostra na hora a última conferência guardada; a completa (alguns segundos, lê as bases inteiras) entra sozinha depois
    var vez = S.agVez = (S.agVez || 0) + 1, pronto = false;
    if (S.agente) { S.agente.conferindo = true; desenharAgente(); }
    else el.innerHTML = '<p class="sem-dados">Abrindo a última conferência…</p>';
    agenteGuardado(vez).then(function (d) {
      if (pronto || vez !== S.agVez) return;
      if (d) { d.conferindo = true; S.agente = d; desenharAgente(); }
      else if (!S.agente && el.isConnected) el.innerHTML = '<p class="sem-dados">Primeira conferência com as bases, leva alguns segundos…</p>';
    });
    return Api.agentePainel().then(function (d) { pronto = true; if (vez === S.agVez) { S.agente = d; desenharAgente(); } }).catch(function (e) {
      pronto = true; if (vez !== S.agVez) return;
      if (S.agente) { S.agente.conferindo = false; desenharAgente(); aviso('Não consegui conferir de novo com as bases. Você está vendo a conferência anterior.', 'erro'); }
      else if (el.isConnected) el.innerHTML = '<div class="erros-form">' + esc(e.message) + '</div>';
    });
  }
  // ao abrir a Central já deixa a última conferência pronta, antes de clicar em Agente
  function agenteGuardado(vez) {
    var g = S.agPre; S.agPre = null;
    return (vez === 1 && g) || Api.agentePainel(true).catch(function () { return null; });
  }
  function desenharAgente() {
    var el = $('#painelAgente'), d = S.agente; if (!el || !d) return;
    var histFora = d.historico.filter(function (h) { return h.acao === 'FORA'; }), hist = d.historico.filter(function (h) { return h.acao !== 'FORA'; });
    var fila = S.agFila || 'VERDE', aprov = hist.filter(function (h) { return h.situacao === 'APROVADO'; }), falta = hist.filter(function (h) { return h.situacao === 'A CONFERIR'; }), cont = { HISTORICO: hist.length, APROVAR: falta.length, APROVADOS: aprov.length, FORA: histFora.filter(function (h) { return h.situacao !== 'DESFEITO'; }).length };
    d.itens.forEach(function (r) { cont[r.fila] = (cont[r.fila] || 0) + 1; });
    var sug = sugestoes().l; cont.FORM = sug.length;
    var atras = d.bases.filter(function (b) { return b.atrasada; });
    var h = '<div class="ag-topo"><div><b>' + (d.ligado ? '● Agente ligado' : '○ Agente desligado: só simulação, nada muda sozinho') + '</b>' + (d.ultimaRodada ? '<small>Última rodada: ' + esc(dataHoraBR(d.ultimaRodada)) + '</small>' : '') + '<small class="ag-quando">Conferido em ' + esc(dataHoraBR(d.geradoEm)) + (d.conferindo ? ' · <b>conferindo novidades com as bases…</b>' : '') + '</small></div>' +
      '<div><button class="btn pequeno" id="agAtualizar">Atualizar</button> ' + (perfil() === 'ADMIN' ? '<button class="btn pequeno' + (d.ligado ? ' perigo' : ' principal') + '" id="agLigar">' + (d.ligado ? 'Desligar' : 'Ligar o agente') + '</button>' : '') + '</div></div>' +
      (d.parado.length ? '<div class="erros-form"><b>Agente parado:</b> ' + esc(d.parado.join('; ')) + '. Importe o arquivo na Conferência.</div>' : '') +
      (d.limiteDia ? '<div class="erros-form"><b>Agente em pausa até amanhã:</b> já usou o tempo do dia. O botão Aplicar continua funcionando.</div>' : '') +
      '<p class="ag-bases">Resolve sozinho o que as bases confirmam. Caixa zerada: olha a Remuneração. 2 ou 3 mapas no dia: só com recarga na matriz ou com a pessoa em todos na 03.11.29. Mais de 3 mapas, "não sei" para motorista e ajudante ou dúvida: espera por você.</p>' +
      '<p class="ag-bases">' + d.bases.map(function (b) { return esc(b.nome) + ' até <b' + (b.atrasada ? ' class="atras"' : '') + '>' + (b.ultimo ? R.dataBR(b.ultimo).slice(0, 5) : 'nenhum dia') + '</b>'; }).join(' · ') + '</p>' +
      '<div class="chips">' + FILAS.map(function (f) { return '<button class="chip ag-' + f[0].toLowerCase() + (fila === f[0] ? ' ativo' : '') + '" data-ag="' + f[0] + '">' + f[1] + '<span class="n">' + (cont[f[0]] || 0) + '</span></button>'; }).join('') + '</div><div class="central-lista">';
    if (fila === 'FORM') h += '<p class="ag-bases">Linhas da planilha com mapa que não existe em nenhuma base ou com código fora do cadastro, quase sempre digitado errado no formulário do Google. O agente só sugere: nada muda sem o seu clique.</p>' +
      (sug.length ? sug.map(cartaoSug).join('') : '<p class="sem-dados">' + (S.conf && S.conf.dados ? 'Nenhum número errado.' : S.conf && S.conf.erro ? 'Não consegui ler as bases agora.' : 'Lendo as bases…') + '</p>');
    else if (fila === 'HISTORICO') h += hist.length ? hist.map(cartaoHistorico).join('') : '<p class="sem-dados">Nenhuma correção ainda.</p>';
    else if (fila === 'APROVAR') h += falta.length ? falta.map(cartaoHistorico).join('') : '<p class="sem-dados">Nada para aprovar.</p>';
    else if (fila === 'APROVADOS') h += aprov.length ? aprov.map(cartaoHistorico).join('') : '<p class="sem-dados">Nenhum pedido aprovado ainda.</p>';
    else {
      if (fila === 'FORA') h += '<p class="ag-bases">Pedidos de mapas emitidos antes do mês que ainda aceita correção, pela data da 03.11.20, da matriz ou das outras bases. O agente marca como resolvido e não muda a ROTINA. Para reabrir um pedido, clique em Desfazer.</p>';
      var l = d.itens.filter(function (r) { return r.fila === fila; });
      h += l.length ? l.map(function (r) { return cartaoAgente(r, d.itens.indexOf(r)); }).join('') : fila === 'FORA' && histFora.length ? '' : '<p class="sem-dados">Nenhum pedido nesta fila.</p>';
      if (fila === 'FORA') h += histFora.map(cartaoHistorico).join('');
    }
    el.innerHTML = h + '</div>';
    $$('[data-ag]', el).forEach(function (b) { b.addEventListener('click', function () { S.agFila = b.dataset.ag; desenharAgente(); }); });
    $('#agAtualizar').addEventListener('click', carregarAgente);
    if ($('#agLigar')) $('#agLigar').addEventListener('click', function () {
      if (!d.ligado && !window.confirm('Ligar o agente? A cada 10 minutos ele corrige sozinho os pedidos da fila verde. Tudo fica no histórico, com Desfazer.')) return;
      Api.agenteLigar(!d.ligado).then(function () { aviso(d.ligado ? 'Agente desligado.' : 'Agente ligado.', 'ok'); carregarAgente(); }).catch(falhou);
    });
    $$('[data-ag-aplicar]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = d.itens[Number(b.dataset.agAplicar)]; b.disabled = true;
        Api.agenteAplicar(r).then(function () { aviso(r.mapa + ': ' + AG_ACAO[r.acao].toLowerCase() + ', feito.', 'ok'); return depoisDoAgente(); }).catch(function (e) { b.disabled = false; falhou(e); });
      });
    });
    $$('[data-ag-mao]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = d.itens[Number(b.dataset.agMao)], p = S.chat.itens.filter(function (x) { return x.protocolo === r.protocolo; })[0];
        if (!registroDoMapa(r.mapa, true) && procurandoFora()) { b.disabled = true; b.textContent = 'Procurando o mapa…'; S.plan.promessa.then(function () { b.disabled = false; b.textContent = 'Fazer à mão'; if (b.isConnected && !$('#modal').hidden) b.click(); }); return; }
        var linha = registroDoMapa(r.mapa, true), fim = function () { if (p) mudarStatusPedido(p, 'LANÇADO NA ROTINA', 'Feito à mão pelo painel do agente'); };
        if (linha && mesFechado(linha)) return;
        if (linha) abrirFormRegistro(r.depois ? Object.assign(copia(linha), camposEquipe(r.depois)) : copia(linha), null, fim);
        else abrirFormRegistro(null, r.depois ? Object.assign({}, r.depois) : { mapa: r.mapa, data: r.data || (p && R.brParaISO(p.dataMapa)) || '' }, fim);
      });
    });
    $$('[data-ag-recusar]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = d.itens[Number(b.dataset.agRecusar)], l = [r.protocolo].concat(r.repetidos || []).map(function (k) { return S.chat.itens.filter(function (x) { return x.protocolo === k; })[0]; }).filter(Boolean);
        if (!window.confirm('Recusar o pedido de ' + r.pessoa + ' (mapa ' + (r.mapa || '—') + ')?')) return;
        l.reduce(function (a, p) { return a.then(function () { return mudarStatusPedido(p, 'RECUSADO', 'Recusado no painel do agente'); }); }, Promise.resolve()).then(carregarAgente);
      });
    });
    $$('[data-ag-dec]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var x = b.dataset.agDec.split('|'); b.disabled = true;
        Api.agenteDecidir(x[0], x[1]).then(function () { aviso(x[1] === 'APROVAR' ? 'Correção aprovada.' : 'Correção desfeita.', 'ok'); return depoisDoAgente(); }).catch(function (e) { b.disabled = false; falhou(e); });
      });
    });
  }
  function camposEquipe(o) { var c = { placa: o.placa, data: o.data }; ['mot', 'mot2', 'aj1', 'aj2', 'aj3', 'aj4'].forEach(function (k) { c[k + '_cod'] = o[k + '_cod']; c[k + '_nome'] = o[k + '_nome']; }); return c; }
  function dataHoraBR(t) { t = String(t || ''); return R.dataBR(t.slice(0, 10)) + ' ' + t.slice(11, 16); }
  // a linha mudou no servidor: recarrega a rotina e os pedidos e volta para o painel
  function depoisDoAgente() {
    return carregar().then(function () { irPara(S.tela); return carregarAgente(); });
  }
  function cartaoAgente(r, i) {
    var pode = r.fila !== 'VERMELHO' && r.acao !== 'HUMANO' && r.acao !== 'NADA', rot = { INCLUIR: 'Incluir mapa', ALTERAR: 'Aplicar correção', RETIRAR: 'Tirar do mapa', FECHAR: r.caixas ? 'Marcar como resolvido' : 'Fechar pedido', FORA: 'Marcar como resolvido' }[r.acao];
    return '<div class="pedido ag-cartao ag-' + r.fila.toLowerCase() + '"><div class="pedido-topo"><b>Mapa ' + esc(r.mapa || '—') + ' · ' + esc(r.pessoa) + ' (' + esc(r.funcao) + ' ' + esc(r.codigo) + ')</b><span class="st">' + AG_ACAO[r.acao] + '</span></div>' +
      '<small>' + esc(r.tipo) + ' · ' + esc(r.protocolo) + ' · ' + esc(r.quando) + (r.repetidos.length ? ' · pedido repetido ' + (r.repetidos.length + 1) + ' vezes' : '') + '</small>' +
      (r.descricao ? '<div>💬 "' + esc(r.descricao) + '"</div>' : '') +
      '<ul class="ag-motivos">' + r.motivos.map(function (m) { return '<li>' + esc(m.charAt(0).toUpperCase() + m.slice(1)) + '</li>'; }).join('') + r.confirmado.map(function (m) { return '<li class="ok">' + esc(m) + '</li>'; }).join('') + '</ul>' +
      (r.textoAntes ? '<div class="ag-linha"><span>Hoje</span>' + esc(r.textoAntes) + '</div>' : r.acao === 'INCLUIR' ? '<div class="ag-linha"><span>Hoje</span>não está na ROTINA</div>' : '') +
      (r.textoDepois ? '<div class="ag-linha novo"><span>Fica</span>' + esc(r.textoDepois) + '</div>' + (r.acao === 'INCLUIR' ? '<small>Data: ' + esc(r.dataDe) + (r.placaDe ? ' · Placa: ' + esc(r.placaDe) : '') + '</small>' : '') : '') +
      '<div class="pedido-acoes">' + (pode ? '<button class="btn pequeno principal" data-ag-aplicar="' + i + '">' + rot + '</button>' : '') +
      (r.mapa && r.acao !== 'FECHAR' && r.acao !== 'FORA' ? '<button class="btn pequeno" data-ag-mao="' + i + '">' + (r.acao !== 'INCLUIR' && registroDoMapa(r.mapa, true) ? 'Editar linha' : 'Fazer à mão') + '</button>' : '') + '<button class="btn pequeno perigo" data-ag-recusar="' + i + '">Recusar</button></div></div>';
  }
  function cartaoHistorico(h) {
    var sit = { 'A CONFERIR': 'Corrigido pelo agente, a conferir', RESOLVIDO: 'Resolvido pelo agente', APROVADO: 'Aprovado', DESFEITO: 'Desfeito' }[h.situacao] || h.situacao;
    return '<div class="pedido ag-cartao"><div class="pedido-topo"><b>Mapa ' + esc(h.mapa) + ' · ' + esc(h.pessoa) + '</b><span class="st">' + esc(sit) + '</span></div>' +
      '<small>' + esc(AG_ACAO[h.acao] || h.acao) + ' · ' + esc(h.protocolo) + ' · ' + esc(dataHoraBR(h.quando)) + ' por ' + esc(h.quem) + (h.decidido_em && h.situacao !== 'A CONFERIR' && h.situacao !== 'RESOLVIDO' ? ' · ' + esc(sit.toLowerCase()) + ' por ' + esc(h.decidido_por) + ' em ' + esc(dataHoraBR(h.decidido_em)) : '') + '</small>' +
      '<div>' + esc(h.motivo) + '</div>' + (h.textoAntes ? '<div class="ag-linha"><span>Antes</span>' + esc(h.textoAntes) + '</div>' : '') + (h.textoDepois ? '<div class="ag-linha novo"><span>Depois</span>' + esc(h.textoDepois) + '</div>' : '') +
      (h.situacao === 'DESFEITO' ? '' : '<div class="pedido-acoes">' + (h.situacao === 'A CONFERIR' ? '<button class="btn pequeno principal" data-ag-dec="' + esc(h.id) + '|APROVAR">Aprovar</button>' : '') + '<button class="btn pequeno perigo" data-ag-dec="' + esc(h.id) + '|DESFAZER">Desfazer</button></div>') + '</div>';
  }

  // Copiar imagem: desenha a lista que está na tela (sem PROMAX) e copia para colar no WhatsApp
  function copiarImagem() {
    var todos = S.listaTela || [], lista = todos.filter(function (r) { return !oculto(r); }), nOcultos = todos.length - lista.length;
    if (nOcultos) aviso(nOcultos + ' mapa(s) oculto(s) ficaram fora da imagem.', 'ok');
    if (!lista.length) { aviso(nOcultos ? 'Todas as linhas da tela estão ocultas da consulta.' : 'Não há linhas na tela para copiar.', 'erro'); return; }
    if (lista.length > 120) { aviso('São ' + lista.length + ' linhas: escolha uma data (ou filtre) para a imagem ficar legível.', 'erro'); return; }
    var esc2 = 2, W = 1080, pad = 24, cab = 92, th = 34, F = '"Segoe UI", Roboto, Arial, sans-serif';
    var cols = [{ t: 'MOTORISTA / AJUDANTES', x: pad, w: 470 }, { t: 'DATA', x: pad + 480, w: 110 }, { t: 'MAPA', x: pad + 595, w: 110 }, { t: 'PLACA', x: pad + 710, w: 120 }, { t: 'SITUAÇÃO', x: pad + 840, w: 190 }];
    var linhas = lista.map(function (r) {
      var gente = [{ n: r.mot_nome || '(sem motorista)', c: r.mot_cod, mot: true }];
      if (r.mot2_nome) gente.push({ n: '2º mot.: ' + r.mot2_nome, c: r.mot2_cod });
      R.ajudantes(r).forEach(function (a) { gente.push({ n: a.nome || '—', c: a.cod }); });
      return { r: r, gente: gente, h: Math.max(44, 14 + gente.length * 21) };
    });
    var H = cab + th + linhas.reduce(function (a, l) { return a + l.h; }, 0) + 46;
    var cv = document.createElement('canvas'); cv.width = W * esc2; cv.height = H * esc2;
    var g = cv.getContext('2d'); g.scale(esc2, esc2);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#0f8a3c'; g.fillRect(0, 0, W, cab);
    g.fillStyle = '#fff'; g.font = '800 26px ' + F; g.fillText(C.NOME_SISTEMA, pad, 40);
    g.font = '500 16px ' + F;
    var titulo = (S.aba ? 'Mapas de ' + R.dataBR(S.aba) : 'Mapas de ' + R.nomeCompetencia(S.comp)) + ' · ' + lista.length + ' mapa(s)';
    g.fillText(titulo, pad, 70);
    var y = cab;
    g.fillStyle = '#e9f6ee'; g.fillRect(0, y, W, th);
    g.fillStyle = '#0f6b31'; g.font = '800 12.5px ' + F;
    cols.forEach(function (c) { g.fillText(c.t, c.x, y + 22); });
    y += th;
    linhas.forEach(function (l, i) {
      var r = l.r, erro = temErroR(r);
      if (i % 2) { g.fillStyle = '#f7f9fb'; g.fillRect(0, y, W, l.h); }
      if (erro) { g.fillStyle = '#e02424'; g.fillRect(0, y, 4, l.h); }
      l.gente.forEach(function (p, j) {
        var yy = y + 22 + j * 21;
        g.fillStyle = p.mot ? '#111827' : '#374151'; g.font = (p.mot ? '700 15px ' : '400 14px ') + F;
        var txt = (p.mot ? '' : '↳ ') + p.n;
        g.fillText(txt, pad + (p.mot ? 0 : 6), yy, 400);
        if (p.c != null && p.c !== '') {
          var wTxt = Math.min(400, g.measureText(txt).width);
          g.fillStyle = '#8a94a3'; g.font = '600 12px ' + F; g.fillText('#' + p.c, pad + (p.mot ? 0 : 6) + wTxt + 8, yy);
        }
      });
      g.fillStyle = '#111827'; g.font = '600 14px ' + F; g.fillText(R.dataBR(r.data), cols[1].x, y + 22);
      g.font = '700 15px ' + F; g.fillText(String(r.mapa || '—'), cols[2].x, y + 22);
      g.font = '600 14px Consolas, monospace'; g.fillText(r.placa || '—', cols[3].x, y + 22);
      var sit = erro ? 'VERIFICAR' : (obsStatus(r).st === 'RECARGA' ? 'RECARGA' : 'OK');
      g.font = '800 12.5px ' + F;
      var wS = g.measureText(sit).width + 22;
      g.fillStyle = erro ? '#fde8e8' : (sit === 'RECARGA' ? '#fff1b8' : '#e3f6e8');
      redondo(g, cols[4].x, y + 8, wS, 22, 11); g.fill();
      g.fillStyle = erro ? '#c81e1e' : (sit === 'RECARGA' ? '#5c4400' : '#157a39'); g.fillText(sit, cols[4].x + 11, y + 23);
      g.strokeStyle = '#edf0f3'; g.beginPath(); g.moveTo(0, y + l.h - .5); g.lineTo(W, y + l.h - .5); g.stroke();
      y += l.h;
    });
    g.fillStyle = '#6b7280'; g.font = '400 12.5px ' + F;
    var agoraTxt2 = new Date();
    g.fillText('Gerado em ' + R.dataBR(R.hojeISO()) + ' às ' + agoraTxt2.toTimeString().slice(0, 5) + ' · Achou erro? Aponte no chat Central de Mapas.', pad, H - 18);
    copiarCanvas(cv, 'ROTINA ' + (S.aba ? R.dataBR(S.aba).replace(/\//g, '-') : S.comp) + '.png');
  }
  function copiarCanvas(cv, nome) {
    cv.toBlob(function (blob) {
      function baixar() {
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome;
        document.body.appendChild(a); a.click(); a.remove();
        aviso('Não deu para copiar direto: a imagem foi baixada (' + nome + '). É só anexar no WhatsApp.', 'ok');
      }
      if (navigator.clipboard && window.ClipboardItem) {
        navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
          .then(function () { aviso('Imagem copiada! Abra o WhatsApp e cole (Ctrl+V).', 'ok'); })
          .catch(baixar);
      } else baixar();
    }, 'image/png');
  }
  function redondo(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  // Cada pessoa com um nome só: o do cadastro (Distribuição). A planilha e o Xadrez trazem às vezes o nome comprido do RH.
  // O código manda; o nome só troca se for mesmo a pessoa, porque motorista e ajudante podem ter o mesmo código.
  function nomesDoCadastro(linhas) {
    var porCod = {}, feito = {};
    S.cad.lista.forEach(function (c) { (porCod[c.cod] = porCod[c.cod] || []).push(c); });
    function certo(cod, nome, mot) {
      var n = R.norm(nome), l;
      if (cod != null && cod !== '') {
        l = (porCod[Number(cod)] || []).filter(function (c) { return R.nomesConferem(c.nome, n); });
        return (l.filter(function (c) { return (c.funcao === 'MOTORISTA') === mot; })[0] || l[0] || { nome: nome }).nome;
      }
      if (n.split(' ').length < 3) return nome;
      l = S.cad.lista.filter(function (c) { return c.nome.split(' ').length > 2 && (n.indexOf(c.nome) === 0 || c.nome.indexOf(n) === 0); });
      return l.length && l.every(function (c) { return c.nome === l[0].nome; }) ? l[0].nome : nome;
    }
    (linhas || []).forEach(function (r) {
      R.CAMPOS_PESSOA.forEach(function (k) {
        var nome = r[k + '_nome']; if (!nome) return;
        var mot = k.indexOf('mot') === 0, ch = mot + '|' + r[k + '_cod'] + '|' + nome;
        if (feito[ch] === undefined) feito[ch] = certo(r[k + '_cod'], nome, mot);
        r[k + '_nome'] = feito[ch];
      });
    });
  }
  function inativo(status) { return /^INATIV/.test(R.norm(status)); }
  // Regra do usuário: quem foi de ajudante a motorista aparece uma vez só, como motorista. Devolve o cadastro que vale para a pessoa.
  // Junta com o mesmo código e nome; com código diferente, só quando o outro cadastro já está inativo e o nome é igual.
  function pessoaAtual(p) {
    var X = S.cad.pes = S.cad.pes || { cod: {}, nome: {}, feito: {} };
    if (!X.pronto) {
      X.pronto = true;
      S.cad.lista.forEach(function (c) {
        if (c.funcao === 'PUXADOR') return;
        (X.cod[c.cod] = X.cod[c.cod] || []).push(c); (X.nome[c.nome] = X.nome[c.nome] || []).push(c);
      });
    }
    var n = R.norm(p.nome), ch = p.funcao + '|' + p.cod + '|' + n;
    if (X.feito[ch] !== undefined) return X.feito[ch];
    function comSlot(x) { return { cod: x.cod, nome: x.nome, slot: x.funcao === 'MOTORISTA' ? 'mot' : 'aj' }; }
    function melhor(l) { return l.filter(function (c) { return c.funcao === 'MOTORISTA'; })[0] || l[0]; }
    function ativo(c) { return !inativo(c.status); }
    var l = (X.cod[Number(p.cod)] || []).filter(function (c) { return R.mesmaPessoa(comSlot(c), comSlot(p)); });
    var fora = !l.some(ativo) && n.split(' ').length > 2 ? (X.nome[n] || []).filter(ativo) : [];
    return X.feito[ch] = melhor(l.filter(ativo)) || (l.length ? melhor(fora) : null) || melhor(l) || null;
  }
  function recalcular() {
    S.cad = R.montarCadastro(S.dados.colaboradores);
    nomesDoCadastro(S.dados.registros); nomesDoCadastro(S.dados.xadrez);
    S.dv = R.divergencias(S.dados.registros, S.cad, S.dados.xadrez);
    var mot = [], aj = [];
    S.cad.lista.forEach(function (c) {
      if (inativo(c.status)) return;
      var o = '<option value="' + esc(c.nome) + '" label="' + c.cod + ' · ' + esc(c.funcao.toLowerCase()) + '">';
      if (c.funcao === 'MOTORISTA') mot.push(o); else aj.push(o);
    });
    $('#dlMotoristas').innerHTML = mot.join('');
    $('#dlAjudantes').innerHTML = aj.join('') + mot.join('');
    var pux = {}; S.dados.xadrez.forEach(function (x) { if (x.puxador) pux[x.puxador] = 1; });
    S.dados.colaboradores.forEach(function (c) { if (R.norm(c.funcao) === 'PUXADOR') pux[c.nome] = 1; });
    $('#dlPuxadores').innerHTML = Object.keys(pux).sort().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('');
    if (S.conf && S.conf.dados) recalcularConferencia();
  }

  // ---------- competência ----------
  function montarBarraCompetencia() {
    var comps = {};
    comps[S.comp] = 1;
    comps[R.competencia(R.hojeISO(), diaIni())] = 1;
    (S.dados.competencias || []).forEach(function (c) { comps[c] = 1; });
    S.dados.registros.forEach(function (r) { if (r.data) comps[R.competencia(r.data, diaIni())] = 1; });
    var lista = Object.keys(comps).sort().reverse();
    $('#selComp').innerHTML = lista.map(function (c) {
      return '<option value="' + c + '"' + (c === S.comp ? ' selected' : '') + '>' + R.nomeCompetencia(c) + '</option>';
    }).join('');
    var p = periodo();
    var prazo = R.prazoDaCompetencia(S.comp, cfg());
    $('#periodoComp').textContent = R.dataBR(p.de) + ' a ' + R.dataBR(p.ate) + ' · ';
    $('#btnPrazo').textContent = 'prazo ' + R.dataBR(prazo).slice(0, 5) + (perfil() === 'ADMIN' ? ' ✎' : '');
    $('#periodoComp').title = 'Mapas de ' + R.dataBR(p.de) + ' a ' + R.dataBR(p.ate) + ' · prazo para finalizar: ' + R.dataBR(prazo);
    var sitTxt = R.situacaoCompetencia(S.comp, cfg());
    var fechada = compFechada(S.comp);
    var sit = $('#situacaoComp');
    sit.textContent = { ABERTA: 'Aberta', REABERTA: 'Reaberta', FECHADA: 'Fechada', PRAZO_ENCERRADO: 'Prazo encerrado' }[sitTxt];
    sit.className = 'situacao ' + (fechada ? 'fechada' : 'aberta');
    var b = $('#btnFecharComp');
    b.hidden = perfil() !== 'ADMIN';
    b.textContent = fechada ? 'Reabrir competência' : 'Fechar competência';
    $('#btnPrazo').disabled = perfil() !== 'ADMIN';
    var mc = cfg().mesConsulta, bm = $('#btnMesCons');
    bm.hidden = !mc; bm.disabled = perfil() !== 'ADMIN';
    if (mc) bm.textContent = 'consulta até ' + R.dataBR(R.periodoDaCompetencia(mc, diaIni()).ate).slice(0, 5) + (perfil() === 'ADMIN' ? ' ✎' : '');
  }
  // até que dia cada mês aceita correção: vale para o site, o chat da Central, o agente e os puxadores
  function mesesDoPrazo() {
    var c = R.competencia(R.hojeISO(), diaIni()), l = [c];
    for (var i = 0; i < 2; i++) { var d = new Date(R.periodoDaCompetencia(c, diaIni()).de + 'T12:00:00'); d.setDate(d.getDate() - 1); c = R.competencia(d.toISOString().slice(0, 10), diaIni()); l.push(c); }
    return l;
  }
  function linhaPrazo(c) {
    var p = R.periodoDaCompetencia(c, diaIni()), sit = R.situacaoCompetencia(c, cfg()), ate = R.dataBR(R.prazoDaCompetencia(c, cfg()));
    return '<b>' + R.dataBR(p.de).slice(0, 5) + ' a ' + R.dataBR(p.ate).slice(0, 5) + '</b> ' +
      { ABERTA: 'até ' + ate, REABERTA: 'reaberto, sem data para fechar', FECHADA: 'fechado', PRAZO_ENCERRADO: 'encerrou em ' + ate }[sit];
  }
  function abrirPrazo(volta) {
    var ms = mesesDoPrazo(), abertos = ms.slice(1).filter(function (c) { return !compFechada(c); });
    if (ms.indexOf(S.comp) < 0) ms.push(S.comp);
    // quem abre quase sempre quer o mês que está para fechar
    var ini = S.comp !== ms[0] ? S.comp : abertos[0] || S.comp;
    abrirModal('Prazo para corrigir', '<p class="conf-ajuda">Até esse dia o mês aceita correção no chat da Central de Mapas, no agente, na conferência dos puxadores e nas alterações dos gestores. Você, Administrador, altera sempre.</p>' +
      '<div class="form-grade"><div class="campo c3"><label for="pzMes">Mês dos mapas</label><select id="pzMes">' + ms.map(function (c) { return '<option value="' + c + '"' + (c === ini ? ' selected' : '') + '>' + esc(R.rotuloMes(c, diaIni())) + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo c3"><label for="pzData">Aceita correção até</label><input type="date" id="pzData"></div></div><p id="pzSit"></p>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="pzSalvar">Salvar prazo</button>');
    function mostrar() {
      var c = $('#pzMes').value;
      $('#pzData').min = R.periodoDaCompetencia(c, diaIni()).ate; $('#pzData').value = R.prazoDaCompetencia(c, cfg());
      $('#pzSit').innerHTML = 'Agora: ' + linhaPrazo(c) + '.';
    }
    $('#pzMes').addEventListener('change', mostrar); mostrar();
    $('#pzSalvar').addEventListener('click', function () {
      var c = $('#pzMes').value, d = $('#pzData').value, b = this;
      if (!d || d < $('#pzData').min) { aviso('Escolha uma data a partir de ' + R.dataBR($('#pzData').min) + '.', 'erro'); return; }
      b.disabled = true;
      Api.alterarPrazo(c, d).then(function (novo) {
        ['fechadas', 'reabertas', 'prazos'].forEach(function (k) { S.dados.config[k] = novo[k]; });
        S.recarregar = true; fecharModal(); montarBarraCompetencia(); irPara(S.tela);
        aviso('Prazo salvo: ' + R.rotuloMes(c, diaIni()) + ' aceita correção até ' + R.dataBR(d) + '.', 'ok');
        if (volta) volta();
      }).catch(function (e) { b.disabled = false; falhou(e); });
    });
  }
  // "Mês dos mapas" da consulta dos colaboradores: só muda por aqui
  function abrirMesConsulta() {
    var mc = cfg().mesConsulta, ms = mesesDoPrazo(); if (ms.indexOf(mc) < 0) ms.push(mc);
    abrirModal('Mês que aparece para os colaboradores', '<p class="conf-ajuda">Na consulta dos colaboradores, a caixa "Mês dos mapas (começa e termina)" mostra este mês e os 2 anteriores. Ele não muda sozinho no dia 26: o mês novo só aparece quando você trocar aqui.</p>' +
      '<div class="form-grade"><div class="campo c4"><label for="mcMes">Mês dos mapas (começa e termina)</label><select id="mcMes">' + ms.map(function (c) { return '<option value="' + c + '"' + (c === mc ? ' selected' : '') + '>' + esc(R.rotuloMes(c, diaIni())) + (c === mc ? ' (agora)' : '') + '</option>'; }).join('') + '</select></div></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="mcSalvar">Mostrar este mês</button>');
    $('#mcSalvar').addEventListener('click', function () {
      var c = $('#mcMes').value, b = this; b.disabled = true;
      Api.alterarMesConsulta(c).then(function (novo) {
        S.dados.config.mesConsulta = novo.mesConsulta; S.recarregar = true; fecharModal(); montarBarraCompetencia();
        aviso('Os colaboradores agora veem ' + R.rotuloMes(c, diaIni()) + '.', 'ok');
      }).catch(function (e) { b.disabled = false; falhou(e); });
    });
  }
  // os outros meses também aparecem dentro do filtro de data: escolher um deles troca a competência
  function opcoesMes() {
    var l = $$('#selComp option').map(function (o) { return o.value; }).filter(function (c) { return c !== S.comp && c <= R.competencia(R.hojeISO(), diaIni()); }).slice(0, 4);
    return !l.length ? '' : '<optgroup label="Mudar o mês">' + l.map(function (c) {
      var p = R.periodoDaCompetencia(c, diaIni());
      return '<option value="mes:' + c + '">' + esc(R.nomeCompetencia(c)) + ' (' + R.dataBR(p.de).slice(0, 5) + ' a ' + R.dataBR(p.ate).slice(0, 5) + ')</option>';
    }).join('') + '</optgroup>';
  }
  function escolheuMes(v) { if (!/^mes:/.test(v)) return false; trocarCompetencia(v.slice(4)); return true; }
  function trocarCompetencia(c) {
    S.comp = c; S.aba = null; S.abaAntes = ''; S.pagina = 1; S.sel = null;
    if (Api.modo === 'planilha') carregar().then(function () { irPara(S.tela); });
    else { montarBarraCompetencia(); irPara(S.tela); }
  }
  function alternarFechamento() {
    var fechar = !compFechada(S.comp);
    var msg = fechar
      ? 'Fechar a competência ' + R.nomeCompetencia(S.comp) + ' agora? Depois disso só o Administrador consegue alterar as linhas dela. (Ela também trava sozinha depois de ' + R.dataBR(R.prazoDaCompetencia(S.comp, cfg())) + '.)'
      : 'Reabrir a competência ' + R.nomeCompetencia(S.comp) + '? Os gestores voltam a poder alterar, mesmo depois de ' + R.dataBR(R.prazoDaCompetencia(S.comp, cfg())) + ', até você fechar de novo.';
    confirmar(msg, fechar ? 'Fechar' : 'Reabrir').then(function (ok) {
      if (!ok) return;
      Api.fecharCompetencia(S.comp, fechar).then(function () {
        var c = S.dados.config, comp = S.comp;
        c.fechadas = c.fechadas.filter(function (x) { return x !== comp; });
        c.reabertas = c.reabertas.filter(function (x) { return x !== comp; });
        (fechar ? c.fechadas : c.reabertas).push(comp);
        S.recarregar = true;
        montarBarraCompetencia(); irPara(S.tela);
        aviso(fechar ? 'Competência fechada.' : 'Competência reaberta.', 'ok');
      }).catch(falhou);
    });
  }

  // ---------- navegação ----------
  function irPara(tela) {
    S.tela = tela;
    $$('#menu button').forEach(function (b) { b.classList.toggle('ativo', b.dataset.tela === tela); });
    fecharGaveta();
    var f = { rotina: telaRotina, conferencia: telaConferencia, lancamento: telaLancamento, vermapa: telaVerMapa, anotacoes: telaAnotacoes, puxadores: telaPuxadores, remuneracao: telaRemuneracao, individual: telaIndividual, painel: telaPainel, xadrez: telaXadrez, colaboradores: telaColaboradores, historico: telaHistorico, usuarios: telaUsuarios }[tela];
    if ((tela === 'historico' || tela === 'usuarios') && S.recarregar) {
      S.recarregar = false;
      carregar().then(f);
    } else f();
  }

  // =====================================================================
  // ROTINA (grade estilo Excel)
  // =====================================================================
  function registrosDoPeriodo() {
    var p = periodo();
    return S.dados.registros.filter(function (r) { return !r.excluido && r.data >= p.de && r.data <= p.ate; });
  }
  // Até 26/12/2026 a tela de edição não tinha "Resolvido": linha que uma pessoa editou depois do formulário,
  // com PROMAX OK e sem VERIFICAR, já vale como resolvida (não precisa editar de novo)
  function aceitoNaEdicao(r) {
    if (!r.editado_no_site || r.promax !== 'OK' || /VERIFICAR|OCULTO/.test(obsStatus(r).st)) return false;
    if (!r.alterado_por || /importa[cç][aã]o|formul[aá]rio|^agente$/i.test(r.alterado_por)) return false;
    var f = String(r.form_hora || '').match(/^(\d{2})\/(\d{2})\/(\d{4}) (.+)$/), em = String(r.alterado_em || '');
    return em < '2026-12-27' && !!f && em > f[3] + '-' + f[2] + '-' + f[1] + ' ' + f[4];
  }
  function alertas(r) {
    // linha de fora do mês aberto (Consulta individual): os avisos vêm do período consultado
    var p0 = periodo(), foraDoMes = S.dvInd && S.ind && S.ind.regs && (r.data < p0.de || r.data > p0.ate) && S.ind.regs.some(function (x) { return x.id === r.id; });
    var a = ((foraDoMes ? S.dvInd : S.dv.porId)[r.id] || []).map(function (x) { return x.rep ? verificarRepetido(x) : x; });
    if (aceitoNaEdicao(r)) a = a.filter(function (x) { return x.tipo !== 'MANUAL_X_ONLINE'; });
    pedidosDoMapa(r.mapa).forEach(function (p) {
      if (p.status === 'PENDENTE') a.push({ tipo: 'PEDIDO_CHAT', nivel: 'erro', msg: 'Pedido no chat (' + p.protocolo + '): ' + p.tipo + ' — ' + p.nome + (p.descricao ? ' · "' + p.descricao + '"' : '') });
      else if (p.status === 'LANÇADO NA ROTINA') a.push({ tipo: 'PEDIDO_CHAT', nivel: 'info', msg: 'Pedido do chat ' + p.protocolo + ' já lançado na ROTINA' });
    });
    var sg = sugestaoDe(r);
    if (sg) {
      if (sg.mapa) a = a.filter(function (x) { return x.tipo !== 'RECARGA'; }); // não é recarga: é o mesmo mapa com o número errado
      textosSug(sg).forEach(function (t) { a.unshift({ tipo: 'SUGESTAO', nivel: t.fraco ? 'info' : 'erro', msg: t.txt }); });
    }
    var cf = S.confRes && S.confRes.porRegistro[r.id];
    if (cf) cf.forEach(function (it) { a.push({ tipo: 'CONFERENCIA', nivel: 'info', msg: it.nome + ' — ' + it.base.join(' | ') }); });
    return a;
  }
  // ---------- número errado no formulário: mapa que não existe nas bases e código que não está no cadastro ----------
  R.NOMES_ALERTA.SUGESTAO = 'Número errado?';
  var SG = window.Sugestao;
  // { porId, l }: refaz só quando mudam as linhas ou as bases
  function sugestoes() {
    var d = S.conf && S.conf.dados, px = (S.plan && S.plan.regs) || null, c = S.sug;
    if (!d || !S.dv) return { porId: {}, l: [] };
    if (c && c.dv === S.dv && c.d === d && c.px === px) return c;
    if (!S.sugBase || S.sugBase.d !== d) S.sugBase = { d: d, p: SG.preparar(d, lancIndice()) };
    c = S.sug = { dv: S.dv, d: d, px: px, porId: {}, l: [] };
    var ids = {}, todos = (S.dados.registros || []).concat(px || []).filter(function (r) { if (ids[r.id] || r.excluido) return false; return ids[r.id] = true; });
    todos.forEach(function (r) {
      if (r.promax === 'OK' || r.data < S.conf.lidoDe || r.data > S.conf.lidoAte || obsStatus(r).st === 'OK') return;
      var m = SG.deMapa(r, S.sugBase.p, todos), k = SG.deCodigos(r, S.sugBase.p, S.cad, S.dados.xadrez);
      if (m || k.length) { c.porId[r.id] = { r: r, mapa: m, cods: k }; c.l.push(c.porId[r.id]); }
    });
    c.l.sort(function (a, b) { return a.r.data < b.r.data ? 1 : a.r.data > b.r.data ? -1 : 0; });
    return c;
  }
  function sugestaoDe(r) { return gestao() ? sugestoes().porId[r.id] : null; }
  function pesSug(q) { return q.cod + ' - ' + q.nome; }
  function textosSug(s) {
    var t = [], m = s.mapa;
    if (m) t.push({ txt: 'O mapa ' + (m.mapa || 'sem número') + ' não existe na matriz, na 03.11.20, na 03.11.29 nem no BEES. ' +
      (m.certo ? 'Parece ser o ' + m.l[0].mapa + ' (' + m.l[0].porque.join(', ') + ')' + (m.l[0].linha ? ', que já está na planilha: esta linha é repetida.' : '.') : m.l.length ? 'Pode ser: ' + m.l.map(function (x) { return x.mapa; }).join(', ') + '.' : 'Não achei um parecido, confira com a equipe.') });
    s.cods.forEach(function (c) {
      var n = NOME_SLOT[c.slot] + ': ';
      if (c.dois) t.push({ txt: n + 'o código ' + c.cod + ' parece ser dois juntos: ' + c.dois.map(pesSug).join(' e ') + '.' });
      else if (c.troca) t.push({ fraco: true, txt: n + 'está ' + c.cod + ' - ' + c.nome + ', mas a 03.11.29 mostra ' + pesSug(c.l[0]) + ' neste mapa.' });
      else t.push({ txt: n + 'o código ' + c.cod + ' não está no cadastro. ' + (c.l.length ? (c.certo ? 'Parece ser ' : 'Pode ser ') + c.l.slice(0, c.certo ? 1 : 3).map(function (q) { return pesSug(q) + ' (' + q.porque.join(', ') + ')'; }).join(' ou ') + '.' : 'Não achei um parecido.') });
    });
    t.forEach(function (x) { x.txt = x.txt.replace(/\.\.$/, '.'); });
    return t;
  }
  function botoesSug(s, naLista) {
    var r = s.r, m = s.mapa, h = '', um = true;
    function b(acao, v, txt, cls) { return '<button type="button" class="btn pequeno' + (cls || '') + '" data-sug="' + acao + '" data-sug-id="' + esc(r.id) + '" data-sug-v="' + esc(v) + '">' + esc(txt) + '</button>'; }
    function pri() { var c = um ? ' principal' : ''; um = false; return c; }
    if (!podeEditar(r.data)) return '<div class="pedido-acoes"><small>Mês fechado para correção.</small></div>';
    if (m) m.l.slice(0, m.certo ? 1 : 3).forEach(function (x) {
      if (!x.linha) h += b('mapa', x.mapa, 'Trocar para ' + x.mapa, m.certo ? pri() : '');
      else h += (m.certo ? b('excluir', '', 'Excluir esta linha repetida', ' perigo') : '') + b('ver', x.linha.id, 'Ver o ' + x.mapa);
    });
    s.cods.forEach(function (c) {
      if (c.dois) h += b('dois', c.slot, 'Usar ' + c.dois[0].cod + ' e ' + c.dois[1].cod, pri());
      else c.l.slice(0, c.certo ? 1 : 3).forEach(function (q) { h += b('cod', c.slot + '|' + q.cod, 'Trocar ' + c.cod + ' por ' + pesSug(q), c.certo ? pri() : ''); });
    });
    return '<div class="pedido-acoes">' + h + (naLista ? b('editar', '', '✎ Editar linha') : '') + b('certo', '', 'Está certo, tirar o aviso') + '</div>';
  }
  function cartaoSug(s) {
    var r = s.r, c = s.mapa ? s.mapa.certo : s.cods.every(function (x) { return x.certo; });
    return '<div class="pedido ag-cartao ag-' + (c ? 'amarelo' : 'vermelho') + '"><div class="pedido-topo"><b>Mapa ' + esc(r.mapa || '—') + ' · ' + R.dataBR(r.data) + '</b><span class="st">' + (s.mapa ? 'Mapa não existe' : s.cods.every(function (x) { return x.troca; }) ? 'Ajudante diferente na 03.11.29' : 'Código errado') + '</span></div>' +
      '<small>' + esc(ORIGEM_NOME[r.origem] || r.origem) + (r.form_hora ? ' · formulário enviado em ' + esc(r.form_hora) : '') + '</small>' +
      '<div class="ag-linha"><span>Hoje</span>' + esc([r.placa].concat(R.equipe(r).map(function (p) { return [p.cod, p.nome || '(sem nome)'].filter(function (v) { return v != null && v !== ''; }).join(' - '); })).filter(Boolean).join(' · ')) + '</div>' +
      '<ul class="ag-motivos">' + textosSug(s).map(function (t) { return '<li>' + esc(t.txt) + '</li>'; }).join('') + '</ul>' + botoesSug(s, true) + '</div>';
  }
  function sugRefazer() { if (!$('#modal').hidden && $('#painelAgente') && !$('#painelAgente').hidden) desenharAgente(); contarSug(); }
  function contarSug() { var el = $('#agSugN'), n = gestao() ? sugestoes().l.length : 0; if (el) { el.hidden = !n; el.textContent = n; } }
  function reabrirAgente() { S.agFila = 'FORM'; reabrirCentral(); var b = $('[data-central="agente"]'); if (b) b.click(); }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-sug]'); if (!b) return;
    var s = sugestoes().porId[b.dataset.sugId], k = b.dataset.sug, v = b.dataset.sugV, central = !!b.closest('#painelAgente'); if (!s) return;
    var r = registroPorId(s.r.id) || s.r, n = copia(r), msg = '';
    if (mesFechado(r)) return;
    if (k === 'editar') { abrirFormRegistro(r, null, central ? reabrirAgente : null); return; }
    if (k === 'ver') { if (central) fecharModal(); abrirDetalhes(v); return; }
    if (k === 'excluir') { excluirMapa(r, central ? reabrirAgente : null, 'Número errado, o certo é o ' + s.mapa.l[0].mapa); return; }
    if (k === 'certo') { n = resolver(r); msg = 'Conferido: o aviso saiu.'; }
    else if (k === 'mapa') {
      var c = s.mapa.l.filter(function (x) { return x.mapa === v; })[0]; if (!c) return;
      n.mapa = c.mapa; if (c.data) n.data = c.data; if (!R.placaValida(n.placa) && c.placa) n.placa = c.placa;
      msg = 'Mapa ' + (r.mapa || 'sem número') + ' trocado para ' + c.mapa + '.';
    } else {
      var x = v.split('|'), e = s.cods.filter(function (y) { return y.slot === x[0]; })[0]; if (!e) return;
      if (k === 'dois') {
        var livre = ['aj1', 'aj2', 'aj3', 'aj4'].filter(function (z) { return z !== e.slot && !n[z + '_nome'] && n[z + '_cod'] == null; })[0];
        [e.slot, livre].forEach(function (z, i) { n[z + '_cod'] = e.dois[i].cod; n[z + '_nome'] = e.dois[i].nome; });
        msg = 'Código ' + e.cod + ' separado em ' + e.dois.map(pesSug).join(' e ') + '.';
      } else {
        var q = e.l.filter(function (y) { return String(y.cod) === x[1]; })[0]; if (!q) return;
        n[e.slot + '_cod'] = q.cod; n[e.slot + '_nome'] = q.nome; msg = 'Código ' + e.cod + ' trocado por ' + pesSug(q) + '.';
      }
    }
    b.disabled = true;
    salvarRegistro(n, msg).then(sugRefazer).catch(function () { b.disabled = false; });
  });
  // Pessoa em 2 mapas no dia: confere com a 03.11.29 antes de chamar de problema
  function verificarRepetido(a) {
    var px = lancIndice().promax, todos = [a.rep.aqui].concat(a.rep.outros).map(function (o) {
      var r = registroPorId(o.id), m = px && r && px.mapas[CF.chaveMapa(r.mapa)];
      return { r: r, tem: m ? (o.p.slot.indexOf('mot') === 0 ? [m.motCod] : m.ajs).indexOf(Number(o.p.cod)) >= 0 : null };
    }), aqui = todos[0], nome = a.rep.aqui.p.nome;
    if (todos.some(function (x) { return !x.r; }) || a.rep.aqui.p.cod == null) return a;
    function mapas(l) { return l.map(function (x) { return x.r.mapa + ' (' + R.primeirosNomes(x.r.mot_nome) + ')'; }).join(', '); }
    var sim = todos.filter(function (x) { return x.tem; }), nao = todos.filter(function (x) { return !x.tem; });
    if (!sim.length) return px && px.dias[aqui.r.data] ? { tipo: a.tipo, nivel: 'erro', msg: a.msg + '. A 03.11.29 não mostra em qual deles, confira com a equipe' } : a;
    if (!nao.length) return { tipo: a.tipo, nivel: 'info', msg: nome + ' trabalhou mesmo em ' + todos.length + ' mapas no dia: a 03.11.29 confirma ' + mapas(todos) };
    if (aqui.tem) return { tipo: a.tipo, nivel: 'info', msg: 'A 03.11.29 confirma ' + nome + ' neste mapa. Confira o outro: ' + mapas(nao) };
    return { tipo: a.tipo, nivel: 'erro', msg: 'Na 03.11.29, ' + nome + ' está no mapa ' + mapas(sim) + ' e não neste' };
  }
  function temPedidoPendente(r) { return pedidosDoMapa(r.mapa).some(function (p) { return p.status === 'PENDENTE'; }); }
  // OBS pode ter um status do gestor na frente: "OK", "VERIFICAR", "RECARGA" ou "OCULTO" (+ " - anotação")
  // OCULTO = em confirmação: não aparece na Consulta dos Colaboradores nem na imagem do WhatsApp
  function obsStatus(r) {
    var o = String(r.obs || '').trim(), m = /^(OK|VERIFICAR|RECARGA|OCULTO)\b\s*[-–·:]?\s*([\s\S]*)$/i.exec(o);
    return m ? { st: m[1].toUpperCase(), nota: m[2].trim() } : { st: '', nota: o };
  }
  function montarObs(st, nota) { nota = String(nota || '').trim(); return st ? st + (nota ? ' - ' + nota : '') : nota; }
  // põe ou tira a marca da 2ª equipe, sem mexer no resto da OBS
  function comSegunda(obs, sim) {
    var os = obsStatus({ obs: String(obs || '').replace(/\s*[-–·]?\s*\b2\S? EQUIPE\b/i, '') });
    return sim ? montarObs(os.st, [os.nota, '2ª EQUIPE'].filter(Boolean).join(' - ')) : montarObs(os.st, os.nota);
  }
  // põe ou tira a marca de ajudantes terceirizados (não têm código), sem mexer no resto da OBS
  function comTerc(obs, sim) {
    var os = obsStatus({ obs: String(obs || '').replace(/\s*[-–·]?\s*\b(AJUDANTES?\s+)?TERCEIRIZAD[OA]S?\b/i, '').replace(/^\s*[-–·]\s*/, '') });
    return sim ? montarObs(os.st, [os.nota, 'AJUDANTES TERCEIRIZADOS'].filter(Boolean).join(' - ')) : montarObs(os.st, os.nota);
  }
  function semAjTxt(r) { return R.terceirizado(r) ? 'ajudantes terceirizados' : 'sem ajudante'; }
  // marcou terceirizados, mas o Promax tem ajudante com código: pode ter sido só esquecido
  function avisoTerc(r) {
    var p = S.conf && S.conf.dados ? lancIndice().promax.mapas[String(r.mapa)] : null;
    return p && p.ajs.length ? 'Confira o mapa ' + r.mapa + ': na 03.11.29 ele tem ajudante, ' + p.ajs.map(function (c) { var x = R.porCodigo(S.cad, c, 'AJ'); return c + (x ? ' - ' + R.primeirosNomes(x.nome) : ''); }).join(' e ') + '.' : '';
  }
  // "OK" marcado pelo gestor = conferido: a linha deixa de contar como problema
  function temErroR(r) { var os = obsStatus(r).st; if (os === 'OK') return false; return R.temErro(alertas(r)) || os === 'VERIFICAR' || os === 'OCULTO'; }
  // o gestor resolveu: status OK (guarda a anotação) e vale a equipe do site, não a do formulário
  function resolver(r0) {
    var r = copia(r0), os = obsStatus(r);
    r.obs = montarObs('OK', os.st === 'RECARGA' ? montarObs('RECARGA', os.nota) : /^VERIFICAR$/i.test(os.nota) ? '' : os.nota);
    if (r.origem === 'AMBOS' && r.online) r.online_conferido = true;
    return r;
  }
  function pendenciasDe(r) {
    var er = alertas(r).filter(function (a) { return a.nivel === 'erro'; }), os = obsStatus(r);
    return er.map(function (a) { return a.msg; }).join(' | ') || (os.st === 'OCULTO' ? 'Oculto da consulta, em confirmação' : 'Marcado para verificar') + (os.nota ? ': ' + os.nota : '');
  }
  function analisarInd() { S.dvInd = R.divergencias(S.ind.regs, S.cad, S.dados.xadrez).porId; }
  function oculto(r) { return obsStatus(r).st === 'OCULTO'; }

  function datasDoPeriodo() {
    var d = {};
    registrosDoPeriodo().forEach(function (r) { d[r.data] = 1; });
    return Object.keys(d).sort();
  }
  function textoLinha(r) {
    return R.norm([r.mapa, r.placa, codPlaca(r.placa), r.mot_nome, r.mot_cod, r.mot2_nome, r.aj1_nome, r.aj1_cod, r.aj2_nome, r.aj2_cod,
      r.aj3_nome, r.aj3_cod, r.aj4_nome, r.aj4_cod, r.obs, R.dataBR(r.data), ORIGEM_NOME[r.origem],
      r.online ? R.equipe(r.online).map(function (p) { return p.cod + ' ' + p.nome; }).join(' ') : ''].join(' '));
  }
  function valorTexto(r, col) {
    var v = r[col.k];
    if (col.tipo === 'data') return R.dataBR(v);
    if (col.tipo === 'datamapa') return R.dataBR(r.data) + ' ' + (r.mapa || '') + ' ' + (r.placa || '');
    if (col.tipo === 'operacao') return (r.mapa || '') + ' ' + (r.placa || '') + ' PROMAX ' + (r.promax === 'OK' ? 'OK' : 'PENDENTE');
    if (col.tipo === 'equipe') return R.equipe(r).map(function (p) { return p.nome + ' ' + (p.cod == null ? '' : p.cod); }).join(' ');
    if (col.tipo === 'origem') return ORIGEM_NOME[v] || '';
    if (col.tipo === 'obs') return temErroR(r) ? 'VERIFICAR' : (v || (alertas(r).some(function (a) { return a.tipo === 'RECARGA'; }) ? 'RECARGA' : ''));
    return v == null ? '' : String(v);
  }
  function sairDaBusca() { if (!mapaBuscado()) return; S.busca = ''; S.abaAntes = ''; if ($('#busca')) $('#busca').value = ''; }
  function mapaBuscado() { var t = String(S.busca || '').trim(); return /^\d{6}$/.test(t) ? t : ''; }
  // o número do mapa vale mais que o dia, o mês e os filtros da tela: aparece onde estiver
  function linhasDaBusca(m) { lerPlanilhaToda(); return linhasNaPlanilha(m); }
  function semMapa(m) {
    var P = S.plan;
    if (lendoPlanilha() && !P.regs) return 'Procurando o mapa <b>' + m + '</b> em todos os meses…';
    return 'O mapa <b>' + m + '</b> não está na Planilha Operacional. ' + (P && P.erro ? 'Só consegui olhar o mês aberto; clique em Atualizar.' : P && P.regs ? 'Procurei de ' + R.dataBR(P.de) + ' a ' + R.dataBR(P.ate) + '.' : '');
  }
  function linhasVisiveis() {
    if (mapaBuscado()) return linhasDaBusca(mapaBuscado());
    var lista = registrosDoPeriodo();
    if (S.aba) lista = lista.filter(function (r) { return r.data === S.aba; });
    if (S.origem !== 'TODAS') lista = lista.filter(function (r) { return r.origem === S.origem; });
    if (S.soErro) lista = lista.filter(temErroR);
    if (S.sit === 'OCULTO') lista = lista.filter(oculto);
    else if (S.sit) lista = lista.filter(function (r) { return statusDe(r) === S.sit; });
    if (S.tipoAlerta === 'PEDIDO_CHAT') lista = lista.filter(temPedidoPendente);
    else if (S.tipoAlerta) lista = lista.filter(function (r) { return alertas(r).some(function (a) { return a.tipo === S.tipoAlerta; }); });
    if (S.busca) {
      var t = R.norm(S.busca);
      lista = lista.filter(function (r) { return textoLinha(r).indexOf(t) >= 0; });
    }
    Object.keys(S.filtrosCol).forEach(function (k) {
      var col = colPorK(k), t = R.norm(S.filtrosCol[k]);
      lista = lista.filter(function (r) { return R.norm(valorTexto(r, col)).indexOf(t) >= 0; });
    });
    if (S.ordem) {
      var col = colPorK(S.ordem.k), dir = S.ordem.dir;
      lista.sort(function (a, b) {
        var x = valorTexto(a, col), y = valorTexto(b, col);
        if (col.tipo === 'cod' || col.tipo === 'mapa' || col.tipo === 'operacao') { x = Number(a.mapa) || 0; y = Number(b.mapa) || 0; }
        if (col.tipo === 'data' || col.tipo === 'datamapa') { x = a.data + (a.mapa || ''); y = b.data + (b.mapa || ''); }
        return (x < y ? -1 : x > y ? 1 : 0) * dir;
      });
    } else {
      lista.sort(function (a, b) {
        return a.data < b.data ? -1 : a.data > b.data ? 1 : R.norm(a.mot_nome) < R.norm(b.mot_nome) ? -1 : R.norm(a.mot_nome) > R.norm(b.mot_nome) ? 1 : 0;
      });
    }
    return lista;
  }

  // equipe do formulário, encaixada nas posições da linha (para mostrar os dois nomes)
  function alternativas(r) {
    if (!R.divergeDoFormulario(r)) return {};
    var alt = {}, o = r.online;
    function id(p) { return p.cod != null ? 'C' + p.cod : R.primeirosNomes(p.nome); }
    function tem(p) { return !!(p.nome || p.cod != null); }
    ['mot', 'mot2'].forEach(function (k) {
      var a = { cod: r[k + '_cod'], nome: r[k + '_nome'] }, b = { cod: o[k + '_cod'], nome: o[k + '_nome'] };
      if ((tem(a) || tem(b)) && id(a) !== id(b)) alt[k] = tem(b) ? b : { cod: null, nome: '(vazio)', nada: true };
    });
    var man = ['aj1', 'aj2', 'aj3', 'aj4'].map(function (k) { return { k: k, cod: r[k + '_cod'], nome: r[k + '_nome'] }; });
    var onl = ['aj1', 'aj2', 'aj3', 'aj4'].map(function (k) { return { cod: o[k + '_cod'], nome: o[k + '_nome'] }; }).filter(tem);
    var idsMan = man.filter(tem).map(id), idsOnl = onl.map(id);
    var extras = onl.filter(function (p) { return idsMan.indexOf(id(p)) < 0; });
    man.forEach(function (p) {
      if (tem(p) && idsOnl.indexOf(id(p)) >= 0) return;
      var e = extras.shift();
      if (e) alt[p.k] = e;
      else if (tem(p)) alt[p.k] = { cod: null, nome: 'não consta', nada: true };
    });
    return alt;
  }

  function telaRotina() {
    var ed = podeEditar();
    $('#conteudo').innerHTML =
      '<section class="hero">' +
      '  <div class="hero-txt"><h1>' + esc(C.NOME_SISTEMA === 'ROTINA 03.03.03' ? 'Rotina 03.03.03' : C.NOME_SISTEMA) + '</h1>' +
      '  <p>Acompanhe, consulte e confirme as operações de logística.</p><small id="heroPeriodo"></small></div>' +
      '  <div class="kpis" id="kpis"></div>' +
      '</section>' +
      '<div class="filtros">' +
      '  <button class="btn hoje" id="btnTodos" title="Mostrar os mapas de todos os dias do mês aberto">Todos</button>' +
      '  <button class="btn hoje" id="btnHoje" title="Mostrar os mapas de hoje">' + icone('calendario') + 'Hoje</button>' +
      '  <label class="f-caixa"><span>Data:</span><select id="fData"></select></label>' +
      '  <label class="f-caixa"><span>Origem:</span><select id="fOrigem">' +
      '    <option value="TODAS">Todas</option><option value="MANUAL">Manual</option><option value="ONLINE">Online</option><option value="AMBOS">Manual + Online</option></select></label>' +
      '  <label class="f-caixa"><span>Status:</span><select id="fSit"><option value="">Todos</option><option value="OK">OK</option><option value="PENDENTE">Pendente</option><option value="PROBLEMA">Problema</option><option value="OCULTO">Ocultos da consulta</option></select></label>' +
      '  <label class="f-caixa"><span>Ordenar:</span><select id="fOrdem"><option value="">Motorista</option><option value="mapa">Mapa</option><option value="placa">Placa</option><option value="data">Data</option></select></label>' +
      '  <label class="f-caixa busca">' + icone('lupa') + '<input id="busca" placeholder="Nº do mapa (todos os meses), nome, código ou placa…" value="' + esc(S.busca) + '"></label>' +
      (ed ? '<button class="btn azul" id="btnImportar">' + icone('nuvem') + 'Importar Excel</button>' : '') +
      '  <button class="btn verde" id="btnExportar">' + icone('baixar') + 'Exportar</button>' +
      (ed ? '<button class="btn" id="btnNova" title="Nova linha">+ Nova linha</button>' : '') +
      '  <button class="btn verde-claro" id="btnCopiarImg" title="Copia a lista da tela como imagem, para colar no WhatsApp">' + icone('imagem') + 'Copiar imagem</button>' +
      '  <button class="btn quadrado" id="btnAtualizar" title="Atualizar dados">' + icone('atualizar') + '</button>' +
      '</div>' +
      '<section class="cartao-grade rotina">' +
      '<div class="faixa-rotina">' + esc(C.NOME_SISTEMA) + ' · OPERAÇÕES DO DIA</div>' +
      '<div class="chips" id="chipsOrigem"></div>' +
      '<div class="grade-wrap" id="gradeWrap"></div>' +
      '<div class="abas-planilha" id="abasDatas"></div>' +
      '<div class="barra-status" id="barraStatus"></div>' +
      '</section>' +
      '<div class="inferior">' +
      '  <section class="bloco-b" id="resumo"></section>' +
      '  <section class="bloco-b acoes-rapidas"><h3>' + icone('raio') + 'Ações Rápidas</h3>' +
      (ed ? '<button class="btn azul" data-acao="importar">' + icone('nuvem') + 'Importar Planilha</button>' : '') +
      '    <button class="btn contorno" data-acao="exportar">' + icone('baixar') + 'Exportar Excel</button>' +
      (perfil() === 'ADMIN' ? '<button class="btn contorno" data-acao="usuarios">' + icone('pessoas') + 'Gerenciar Usuários</button>' : '') +
      '    <button class="btn contorno" data-acao="xadrez">' + icone('grade') + 'Ver Xadrez do mês</button>' +
      '    <button class="btn contorno" data-acao="painel">' + icone('doc') + 'Ver Relatórios</button>' +
      '  </section>' +
      '</div>';
    $('#busca').addEventListener('input', function () {
      S.busca = this.value; S.pagina = 1;
      // número de mapa procura em todos os dias; ao apagar, volta para o dia de antes
      if (mapaBuscado()) { if (S.aba) { S.abaAntes = S.aba; S.aba = ''; } }
      else if (S.abaAntes) { if (!S.aba) S.aba = S.abaAntes; S.abaAntes = ''; }
      desenharGrade();
    });
    $('#busca').addEventListener('focus', lerPlanilhaToda); // já vai lendo os outros meses
    $('#btnTodos').addEventListener('click', function () { S.aba = ''; S.abaAntes = ''; S.pagina = 1; S.sel = null; desenharGrade(); });
    if ($('#btnNova')) $('#btnNova').addEventListener('click', function () { abrirFormRegistro(null); });
    if ($('#btnImportar')) $('#btnImportar').addEventListener('click', abrirImportar);
    $('#btnExportar').addEventListener('click', exportarRotina);
    $('#btnAtualizar').addEventListener('click', atualizarTudo);
    $('#fData').addEventListener('change', function () { if (escolheuMes(this.value)) return; sairDaBusca(); S.aba = this.value; S.pagina = 1; S.sel = null; desenharGrade(); });
    $('#btnHoje').addEventListener('click', function () {
      sairDaBusca();
      var atual = R.competencia(R.hojeISO(), diaIni());
      if (S.comp !== atual) { trocarCompetencia(atual); return; } // hoje é de outro mês
      S.aba = R.hojeISO(); S.pagina = 1; S.sel = null; desenharGrade(); });
    $('#btnCopiarImg').addEventListener('click', copiarImagem);
    $('#fOrigem').addEventListener('change', function () { S.origem = this.value; S.pagina = 1; desenharGrade(); });
    $('#fSit').value = S.sit || '';
    $('#fSit').addEventListener('change', function () { S.sit = this.value; S.pagina = 1; desenharGrade(); });
    $('#fOrdem').value = S.ordem && ['mapa', 'placa', 'data'].indexOf(S.ordem.k) >= 0 ? S.ordem.k : '';
    $('#fOrdem').addEventListener('change', function () { S.ordem = this.value ? { k: this.value, dir: 1 } : null; desenharGrade(); });
    $$('[data-acao]').forEach(function (b) {
      b.addEventListener('click', function () {
        var a = b.dataset.acao;
        if (a === 'importar') abrirImportar();
        else if (a === 'exportar') exportarRotina();
        else irPara(a);
      });
    });
    if (S.aba === null && mapaBuscado()) S.aba = '';
    if (S.aba === null) {
      var ds = datasDoPeriodo(), hoje = R.hojeISO();
      S.aba = ds.indexOf(hoje) >= 0 ? hoje : (ds[ds.length - 1] || '');
    }
    desenharGrade();
  }

  // cartões do topo + resumo do período (sempre o período inteiro da competência)
  function desenharResumo() {
    var regs = registrosDoPeriodo(), n = regs.length;
    var mots = {}, ajs = {};
    regs.forEach(function (r) {
      R.equipe(r).forEach(function (p) {
        var k = p.cod != null ? 'C' + p.cod : R.primeirosNomes(p.nome);
        (p.slot.indexOf('mot') === 0 ? mots : ajs)[k] = 1;
      });
    });
    var erro = regs.filter(temErroR).length;
    var conf = regs.filter(function (r) { return r.promax === 'OK' && !temErroR(r); }).length;
    var pend = n - erro - conf;
    var okTot = regs.filter(function (r) { return r.promax === 'OK'; }).length;
    function pct(x) { return n ? Math.round(x * 100 / n) : 0; }
    var p = periodo();
    if ($('#heroPeriodo')) $('#heroPeriodo').textContent = 'Competência ' + R.nomeCompetencia(S.comp) + ' · ' + R.dataBR(p.de) + ' a ' + R.dataBR(p.ate);
    if ($('#kpis')) $('#kpis').innerHTML =
      '<div class="kpi azul-escuro">' + icone('volante') + '<b>' + num(Object.keys(mots).length) + '</b><span>Motoristas</span></div>' +
      '<div class="kpi azul">' + icone('pessoas') + '<b>' + num(Object.keys(ajs).length) + '</b><span>Ajudantes</span></div>' +
      '<div class="kpi verde">' + icone('caminhao') + '<b>' + num(n) + '</b><span>Operações</span></div>' +
      '<div class="kpi branco" title="Linhas com PROMAX OK">' + icone('check') + '<b>' + pct(okTot) + '%</b><span>Confirmadas</span></div>' +
      '<button class="kpi chat' + (pedidosPendentes().length ? ' alerta' : '') + '" id="kpiChat" title="Pedidos dos colaboradores no chat Central de Mapas">' + icone('chat') +
      '<b>' + (S.chat ? pedidosPendentes().length : '—') + '</b><span>Central de Mapas</span><small>' + (S.chat ? 'pedidos pendentes' : 'sem conexão') + '</small></button>';
    if ($('#kpiChat')) $('#kpiChat').addEventListener('click', abrirCentralChat);
    if (!$('#resumo')) return;
    var porDia = {};
    regs.forEach(function (r) { porDia[r.data] = (porDia[r.data] || 0) + 1; });
    var datas = Object.keys(porDia).sort();
    $('#resumo').innerHTML = '<h3>' + icone('barras') + 'Resumo do Período</h3>' +
      '<div class="resumo-nums">' +
      '<div>' + icone('calendario') + '<span>Operações</span><b>' + num(n) + '</b></div>' +
      '<div class="ok">' + icone('check') + '<span>Confirmadas</span><b>' + num(conf) + ' <small>(' + pct(conf) + '%)</small></b></div>' +
      '<div class="pend">' + icone('relogio') + '<span>Pendentes</span><b>' + num(pend) + ' <small>(' + pct(pend) + '%)</small></b></div>' +
      '<div class="erro" data-so-erro title="Ver só as linhas com divergência">' + icone('alerta') + '<span>Divergências</span><b>' + num(erro) + ' <small>(' + pct(erro) + '%)</small></b></div>' +
      '</div>' + graficoLinha(datas, datas.map(function (d) { return porDia[d]; }));
    var be = $('#resumo [data-so-erro]');
    be.addEventListener('click', function () { S.soErro = true; S.aba = ''; S.pagina = 1; desenharGrade(); $('#gradeWrap').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    $$('#resumo [data-dia]').forEach(function (c) {
      c.addEventListener('click', function () { S.aba = c.getAttribute('data-dia'); S.pagina = 1; desenharGrade(); });
    });
  }

  // gráfico de linha simples (operações por dia)
  function graficoLinha(datas, vals) {
    if (!datas.length) return '<p class="sem-dados">Sem operações no período.</p>';
    var W = 640, H = 190, e = 40, d = 24, t = 12, b = 28;
    var max = Math.max.apply(null, vals), topo = Math.max(10, Math.ceil(max / 10) * 10);
    function x(i) { return datas.length === 1 ? (e + W - d) / 2 : e + i * (W - e - d) / (datas.length - 1); }
    function y(v) { return t + (H - t - b) * (1 - v / topo); }
    var pts = vals.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); });
    var passo = Math.ceil(datas.length / 8);
    var g = '<svg class="grafico" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Operações por dia">' +
      '<defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e5eff" stop-opacity=".28"/><stop offset="1" stop-color="#1e5eff" stop-opacity="0"/></linearGradient></defs>';
    [0, topo / 2, topo].forEach(function (v) {
      g += '<line x1="' + e + '" x2="' + (W - d) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="g-grade"/><text x="' + (e - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + num(v) + '</text>';
    });
    g += '<polygon points="' + x(0) + ',' + y(0) + ' ' + pts.join(' ') + ' ' + x(vals.length - 1) + ',' + y(0) + '" fill="url(#gArea)"/>' +
      '<polyline points="' + pts.join(' ') + '" class="g-linha"/>';
    vals.forEach(function (v, i) {
      g += '<g class="g-ponto" data-dia="' + datas[i] + '"><circle cx="' + x(i) + '" cy="' + y(v) + '" r="4.5"/><title>' + R.dataBR(datas[i]) + ': ' + v + ' operações</title></g>';
      if (i % passo === 0 || i === vals.length - 1) g += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + datas[i].slice(8, 10) + '/' + datas[i].slice(5, 7) + '</text>';
    });
    return g + '</svg>';
  }

  function desenharGrade() {
    var todos = registrosDoPeriodo();
    var doDia = S.aba ? todos.filter(function (r) { return r.data === S.aba; }) : todos;
    // chips
    function conta(f) { return doDia.filter(f).length; }
    var chips = [
      ['TODAS', 'Todas as operações', doDia.length],
      ['MANUAL', 'Manual', conta(function (r) { return r.origem === 'MANUAL'; })],
      ['ONLINE', 'Online', conta(function (r) { return r.origem === 'ONLINE'; })],
      ['AMBOS', 'Manual + Online', conta(function (r) { return r.origem === 'AMBOS'; })]
    ];
    var nErro = conta(temErroR);
    $('#chipsOrigem').innerHTML = '<span class="chips-rot">' + (S.aba ? R.dataBR(S.aba) : 'Todas as datas') + ' · ' +
      chips.filter(function (c) { return c[0] === S.origem; }).map(function (c) { return c[1] + ': <b>' + c[2] + '</b>'; })[0] +
      ' · PROMAX pendente: <b>' + conta(function (r) { return r.promax !== 'OK'; }) + '</b></span>' +
      '<button class="chip alerta' + (S.soErro ? ' ativo' : '') + '" id="chipErro">Com divergência<span class="n">' + nErro + '</span></button>' +
      (S.chat && S.tipoAlerta !== 'PEDIDO_CHAT' ? '<button class="chip alerta" id="chipChat">💬 Pedidos do chat<span class="n">' + conta(temPedidoPendente) + '</span></button>' : '') +
      (S.tipoAlerta ? '<button class="chip alerta ativo" id="chipTipo">' + esc(R.NOMES_ALERTA[S.tipoAlerta]) + ' ×</button>' : '') +
      (Object.keys(S.filtrosCol).length ? '<button class="chip ativo" id="chipLimpar">Limpar filtros ×</button>' : '');
    $$('#chipsOrigem [data-origem]').forEach(function (b) {
      b.addEventListener('click', function () { S.origem = b.dataset.origem; S.pagina = 1; desenharGrade(); });
    });
    $('#chipErro').addEventListener('click', function () { S.soErro = !S.soErro; S.pagina = 1; desenharGrade(); });
    if ($('#chipTipo')) $('#chipTipo').addEventListener('click', function () { S.tipoAlerta = ''; desenharGrade(); });
    if ($('#chipChat')) $('#chipChat').addEventListener('click', function () { S.tipoAlerta = 'PEDIDO_CHAT'; S.pagina = 1; desenharGrade(); });
    if ($('#chipLimpar')) $('#chipLimpar').addEventListener('click', function () { S.filtrosCol = {}; S.ordem = null; desenharGrade(); });

    // filtros do topo (data / origem)
    var dsel = datasDoPeriodo().slice();
    if (S.aba && dsel.indexOf(S.aba) < 0) { dsel.push(S.aba); dsel.sort(); }
    $('#fData').innerHTML = '<option value="">Todas (' + esc(R.nomeCompetencia(S.comp)) + ')</option>' + opcoesMes() + '<optgroup label="Dias de ' + esc(R.nomeCompetencia(S.comp)) + '">' +
      dsel.map(function (d) { return '<option value="' + d + '"' + (S.aba === d ? ' selected' : '') + '>' + R.dataBR(d) + (d === R.hojeISO() ? ' (hoje)' : '') + '</option>'; }).join('') + '</optgroup>';
    $('#fOrigem').value = S.origem;

    // grade
    var lista = linhasVisiveis();
    var paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    if (S.pagina > paginas) S.pagina = paginas;
    var ini = (S.pagina - 1) * POR_PAGINA, pag = lista.slice(ini, ini + POR_PAGINA);
    S.visiveis = pag; S.listaTela = lista;
    var ed0 = podeEditar();
    var h = '<table class="lista-rotina"><thead><tr>' +
      VCOLS.map(function (c, i) {
        var marca = S.ordem && S.ordem.k === c.k ? (S.ordem.dir > 0 ? ' ▲' : ' ▼') : '';
        return '<th data-col="' + i + '" class="c-' + c.k + (S.filtrosCol[c.k] ? ' filtrado' : '') + '"><span>' + c.t + marca + '</span>' +
          '<button class="funil" data-filtro="' + i + '" title="Ordenar e filtrar">' + icone('funil') + '</button></th>';
      }).join('') + '<th class="c-acoes"></th></tr></thead><tbody>';
    pag.forEach(function (r) { h += linhaRotina(r, ed0); });
    h += '</tbody></table>';
    var mb = mapaBuscado();
    if (!pag.length) h += '<div class="vazio-grade">' + (mb ? semMapa(mb) + '</div>' : 'Nenhuma linha ' + (S.busca || S.soErro || S.origem !== 'TODAS' ? 'com esses filtros' : 'nesta data') + '.</div>');
    var deFora = mb ? pag.map(function (r) { return R.competencia(r.data, diaIni()); }).filter(function (c, i, l) { return c !== S.comp && l.indexOf(c) === i; }) : [];
    if (deFora.length) h = '<div class="outro-mes">Mapa de <b>' + esc(R.nomeCompetencia(deFora[0])) + '</b>. O mês aberto continua ' + esc(R.nomeCompetencia(S.comp)) + '. <button type="button" class="btn pequeno" id="vzMes" data-comp="' + deFora[0] + '">Abrir ' + esc(R.nomeCompetencia(deFora[0])) + '</button></div>' + h;
    if (S.aba && !mb) h = htmlAnot(anotAbertas().filter(function (a) { return a.data === S.aba && !a.mapa && a.mot_cod == null && !a.mot_nome && a.aj_cod == null && !a.aj_nome; }).map(function (a) { return { a: a, n: 1 }; })) + h;
    var wrap = $('#gradeWrap');
    var rolagem = [wrap.scrollLeft, wrap.scrollTop];
    wrap.innerHTML = h;
    wrap.scrollLeft = rolagem[0]; wrap.scrollTop = rolagem[1];
    $('#btnTodos').classList.toggle('ativo', !S.aba); $('#btnHoje').classList.toggle('ativo', S.aba === R.hojeISO());
    if ($('#vzMes')) $('#vzMes').addEventListener('click', function () { S.abaAntes = ''; trocarCompetencia(this.dataset.comp); });

    $$('tbody tr', wrap).forEach(function (tr) {
      tr.addEventListener('click', function (ev) {
        var id = tr.dataset.id, r = registroPorId(id);
        var bp = ev.target.closest('[data-promax]'), be = ev.target.closest('[data-editar]'), bs = ev.target.closest('[data-st]');
        if (bs) {
          if (!podeEditar(r.data)) { aviso(perfil() === 'VISUALIZADOR' ? 'Seu perfil é só de consulta.' : 'Competência fechada: só o Administrador altera.', 'erro'); return; }
          var os = obsStatus(r), alvo = bs.dataset.st;
          if (alvo === 'OBS') { editarObs(r); return; }
          var novoSt = os.st === alvo ? '' : alvo; // clicar de novo desmarca
          var nv = copia(r); nv.obs = montarObs(novoSt, os.nota);
          salvarRegistro(nv, novoSt === 'OCULTO' ? 'Mapa oculto da consulta dos colaboradores.' : alvo === 'OCULTO' ? 'O mapa voltou a aparecer na consulta.' :
            novoSt ? 'Marcado como ' + novoSt + '.' : 'Status ' + alvo + ' desmarcado.');
          return;
        }
        if (bp) {
          if (!podeEditar(r.data)) { aviso(perfil() === 'VISUALIZADOR' ? 'Seu perfil é só de consulta.' : 'Competência fechada: só o Administrador altera.', 'erro'); return; }
          var novo = copia(r); novo.promax = r.promax === 'OK' ? '' : 'OK';
          salvarRegistro(novo, novo.promax === 'OK' ? 'PROMAX OK' : 'PROMAX desmarcado');
          return;
        }
        if (ev.target.closest('[data-terc]')) {
          if (!podeEditar(r.data)) { aviso('Competência fechada: só o Administrador altera.', 'erro'); return; }
          var sim = !R.terceirizado(r), nt = copia(r); nt.obs = comTerc(r.obs, sim);
          salvarRegistro(nt, sim ? 'Mapa ' + r.mapa + ' marcado com ajudantes terceirizados.' : 'Marca de terceirizados retirada.').then(function () { if (sim && avisoTerc(r)) aviso(avisoTerc(r), 'erro'); });
          return;
        }
        if (be) { abrirFormRegistro(r); return; }
        if (ev.target.closest('[data-excluir]') || ev.target.closest('[data-placa]')) {
          if (!podeEditar(r.data)) { aviso('Competência fechada: só o Administrador altera.', 'erro'); return; }
          if (ev.target.closest('[data-excluir]')) excluirMapa(r); else trocarPlaca(r);
          return;
        }
        abrirDetalhes(id);
      });
    });
    $$('thead th[data-col]', wrap).forEach(function (th) {
      th.addEventListener('click', function (ev) {
        var c = VCOLS[+th.dataset.col];
        var f = ev.target.closest('[data-filtro]');
        if (f) { abrirMenuFiltro(f, c); return; }
        S.ordem = S.ordem && S.ordem.k === c.k ? (S.ordem.dir > 0 ? { k: c.k, dir: -1 } : null) : { k: c.k, dir: 1 };
        desenharGrade();
      });
    });

    // abas das datas
    var datas = datasDoPeriodo();
    var comErro = {};
    todos.forEach(function (r) { if (temErroR(r)) comErro[r.data] = 1; });
    $('#abasDatas').innerHTML = '<button data-aba=""' + (!S.aba ? ' class="ativo"' : '') + '>Todas</button>' +
      datas.map(function (d) {
        return '<button data-aba="' + d + '"' + (S.aba === d ? ' class="ativo"' : '') + '>' + d.slice(8, 10) + '-' + d.slice(5, 7) +
          (comErro[d] ? '<span class="bolinha" title="Tem divergência"></span>' : '') + '</button>';
      }).join('');
    $$('#abasDatas button').forEach(function (b) {
      b.addEventListener('click', function () { sairDaBusca(); S.aba = b.dataset.aba; S.pagina = 1; S.sel = null; desenharGrade(); });
    });
    var ativa = $('#abasDatas .ativo'), barra = $('#abasDatas');
    if (ativa && barra) barra.scrollLeft = Math.max(0, ativa.offsetLeft - barra.clientWidth / 2);

    // barra de status
    var botoesPag = '';
    if (paginas > 1) {
      var nums = [], k;
      for (k = 1; k <= paginas; k++) if (k === 1 || k === paginas || Math.abs(k - S.pagina) <= 2) nums.push(k);
      botoesPag = '<button data-pag="1"' + (S.pagina <= 1 ? ' disabled' : '') + ' title="Primeira">«</button>' +
        '<button data-pag="' + (S.pagina - 1) + '"' + (S.pagina <= 1 ? ' disabled' : '') + ' title="Anterior">‹</button>';
      nums.forEach(function (x, i) {
        if (i && x - nums[i - 1] > 1) botoesPag += '<span>…</span>';
        botoesPag += '<button data-pag="' + x + '"' + (x === S.pagina ? ' class="atual"' : '') + '>' + x + '</button>';
      });
      botoesPag += '<button data-pag="' + (S.pagina + 1) + '"' + (S.pagina >= paginas ? ' disabled' : '') + ' title="Próxima">›</button>' +
        '<button data-pag="' + paginas + '"' + (S.pagina >= paginas ? ' disabled' : '') + ' title="Última">»</button>';
    }
    $('#barraStatus').innerHTML =
      '<span>Mostrando ' + (lista.length ? num(ini + 1) + ' a ' + num(ini + pag.length) : '0') + ' de ' + num(lista.length) + ' registros' +
      ' · Divergências ' + nErro + (podeEditar() ? '' : ' · Somente leitura') + (excluidosDoPeriodo().length ? ' · <button class="link" id="verExcluidos">Mapas excluídos (' + excluidosDoPeriodo().length + ')</button>' : '') + '</span>' +
      '<span class="paginas">' + botoesPag + '</span>';
    if ($('#verExcluidos')) $('#verExcluidos').addEventListener('click', abrirExcluidos);
    $$('#barraStatus [data-pag]').forEach(function (b) {
      b.addEventListener('click', function () { S.pagina = +b.dataset.pag; desenharGrade(); });
    });
    mostrarFormula();
    desenharResumo();
  }

  function celula(r, c, ci, al, alt, selecionada) {
    var cls = [], html = '', titulo = '', v = r[c.k];
    if (c.fixa) cls.push('fixa');
    switch (c.tipo) {
      case 'nome':
        html = esc(v || '');
        if (alt[c.slot]) html += '<span class="alt">' + esc(alt[c.slot].nome || ('cód. ' + alt[c.slot].cod)) + '</span>';
        break;
      case 'cod':
        cls.push('cod'); html = v == null ? '' : esc(v);
        if (alt[c.slot] && !alt[c.slot].nada) html += '<span class="alt">' + esc(alt[c.slot].cod == null ? '?' : alt[c.slot].cod) + '</span>';
        break;
      case 'data': cls.push('centro'); html = R.dataBR(v); break;
      case 'promax':
        if (v === 'OK') { cls.push('promax-ok'); html = 'OK'; } else { cls.push('promax-pend'); titulo = 'Pendente no PROMAX'; }
        break;
      case 'obs':
        var erros = al.filter(function (a) { return a.nivel === 'erro'; });
        var recarga = al.some(function (a) { return a.tipo === 'RECARGA'; });
        titulo = al.map(function (a) { return '• ' + a.msg; }).join('\n') + (v ? '\nOBS: ' + v : '');
        if (erros.length || v === 'VERIFICAR') { cls.push('obs-verificar'); html = 'VERIFICAR' + (erros.length > 1 ? ' (' + erros.length + ')' : '') + (temPedidoPendente(r) ? ' 💬' : ''); }
        else if (v === 'RECARGA' || recarga) { cls.push('obs-recarga'); html = esc(v || 'RECARGA'); }
        else if (v) { cls.push('centro'); html = esc(v); }
        else if (al.length) { cls.push('obs-info'); html = 'ⓘ'; }
        break;
      case 'origem': cls.push('centro'); html = '<span class="origem ' + v + '">' + (ORIGEM_NOME[v] || '') + '</span>'; break;
      default: cls.push('centro'); html = esc(v || '');
    }
    if (selecionada) cls.push('sel');
    return '<td data-ci="' + ci + '" class="' + cls.join(' ') + '"' + (titulo ? ' title="' + esc(titulo) + '"' : '') + '>' + html + '</td>';
  }

  // uma linha da lista: EQUIPE (motorista + ajudantes) | DATA | OPERAÇÃO (mapa, placa, PROMAX) | STATUS | detalhes
  function linhaRotina(r, ed) {
    var al = alertas(r), alt = alternativas(r), st = statusDe(r);
    function cod(c) { return c == null || c === '' ? '' : '<span class="cod">' + esc(c) + '</span>'; }
    function altTxt(k) {
      var a = alt[k]; if (!a) return '';
      return '<div class="alt" title="Versão do formulário">form.: ' + (a.nada ? esc(a.nome) : esc(a.nome || 'não cadastrado') + (a.cod != null ? ' · ' + esc(a.cod) : '')) + '</div>';
    }
    var h = '<tr data-id="' + r.id + '" class="st-' + st.toLowerCase() + '">';
    h += '<td class="c-equipe"><div class="p mot"><span class="nome">' + esc(r.mot_nome || '(sem motorista)') + '</span>' + cod(r.mot_cod) + '</div>' + altTxt('mot');
    if (r.mot2_nome || r.mot2_cod != null || alt.mot2) h += '<div class="p mot2"><span class="rot">2º mot.</span><span class="nome">' + esc(r.mot2_nome || '—') + '</span>' + cod(r.mot2_cod) + '</div>' + altTxt('mot2');
    var temAj = false;
    ['aj1', 'aj2', 'aj3', 'aj4'].forEach(function (k) {
      var tem = r[k + '_nome'] || r[k + '_cod'] != null;
      if (!tem && !alt[k]) return;
      temAj = true;
      h += '<div class="p aj"><span class="nome">' + esc(r[k + '_nome'] || '—') + '</span>' + cod(r[k + '_cod']) + '</div>' + altTxt(k);
    });
    if (!temAj) h += '<div class="p aj vazio">' + semAjTxt(r) + (ed ? ' <button type="button" class="mini-btn terc" data-terc title="' + (R.terceirizado(r) ? 'Tirar a marca de terceirizados' : 'Os ajudantes não têm código: o mapa fica só com o motorista') + '">' + (R.terceirizado(r) ? 'Desfazer' : 'São terceirizados') + '</button>' : '') + '</div>';
    h += '</td>';
    h += '<td class="c-data">' + R.dataBR(r.data) + '</td>';
    h += '<td class="c-operacao"><div class="op1"><span class="rot">Mapa</span> <b>' + esc(r.mapa || '—') + '</b> <span class="sep">·</span> ' + (ed ? '<button class="placa trocar" data-placa title="Trocar a placa">' + esc(r.placa || '—') + '</button>' : '<span class="placa">' + esc(r.placa || '—') + '</span>') + seloPlaca(r.placa) + '</div>' +
      '<div class="op2">' + '<button class="pill-promax ' + (r.promax === 'OK' ? 'ok' : 'pend') + '" data-promax' + (ed ? '' : ' disabled') + ' title="' + (ed ? 'Clique para marcar/desmarcar o PROMAX' : 'PROMAX') + '">PROMAX ' + (r.promax === 'OK' ? 'OK' : 'pendente') + '</button>' + '</div></td>';
    var erros = al.filter(function (a) { return a.nivel === 'erro'; });
    var titulo = esc(al.map(function (a) { return '• ' + a.msg; }).join('\n') + (r.obs ? '\nOBS: ' + r.obs : ''));
    var rot = { OK: '● OK', PENDENTE: '● Pendente', PROBLEMA: '● Problema' + (erros.length > 1 ? ' (' + erros.length + ')' : '') }[st];
    h += '<td class="c-obs"><span class="status ' + st.toLowerCase() + '"' + (titulo ? ' title="' + titulo + '"' : '') + '>' + rot + '</span>' +
      (temPedidoPendente(r) ? ' <span class="mini" title="Pedido no chat">💬</span>' : '') +
      (obsStatus(r).st === 'RECARGA' || al.some(function (a) { return a.tipo === 'RECARGA'; }) ? ' <span class="mini recarga">RECARGA</span>' : '') +
      (erros.length && st === 'PROBLEMA' ? '<div class="motivo">' + esc(R.NOMES_ALERTA[erros[0].tipo] || erros[0].tipo) + '</div>' : '') +
      (obsStatus(r).st === 'OK' && erros.length ? '<div class="motivo ok">conferido pelo gestor</div>' : '') +
      (oculto(r) ? '<div class="motivo oculto">🔒 oculto na consulta · em confirmação</div>' : '') +
      (obsStatus(r).nota ? '<div class="nota-obs" title="OBS">📝 ' + esc(obsStatus(r).nota) + '</div>' : '') +
      anotDe(ctxLinha(r), true).map(function (x) { return '<div class="nota-obs anot-g' + (x.n === 2 ? ' nao' : '') + '" title="Anotação">🗒 ' + esc(x.a.texto) + '</div>'; }).join('') +
      (ed ? '<div class="acoes-st">' +
        '<button class="mini-btn ok' + (obsStatus(r).st === 'OK' ? ' on' : '') + '" data-st="OK" title="Marcar como OK (conferido)">✓ OK</button>' +
        '<button class="mini-btn ver' + (obsStatus(r).st === 'VERIFICAR' ? ' on' : '') + '" data-st="VERIFICAR" title="Marcar para verificar">⚠ Verificar</button>' +
        '<button class="mini-btn ocu' + (oculto(r) ? ' on' : '') + '" data-st="OCULTO" title="Esconder da Consulta dos Colaboradores até confirmar">🔒 Ocultar</button>' +
        '<button class="mini-btn obs" data-st="OBS" title="Escrever uma observação">✎ Obs</button></div>' : '') +
      (r.alterado_por && !/formul[aá]rio/i.test(r.alterado_por) ? '<div class="quem" title="Última alteração feita no site">✎ ' + esc(r.alterado_por.replace(/\s*\(.*$/, '').split(' ').slice(0, 2).join(' ')) + ' · ' + esc(String(r.alterado_em || '').slice(8, 10) + '/' + String(r.alterado_em || '').slice(5, 7) + ' ' + String(r.alterado_em || '').slice(11, 16)) + '</div>' : '') + '</td>';
    h += '<td class="c-acoes">' + (ed ? '<button class="ac" data-editar title="Editar linha">' + icone('lapis') + '</button><button class="ac apagar" data-excluir title="Excluir mapa" aria-label="Excluir mapa ' + esc(r.mapa) + '">' + icone('lixeira') + '</button>' : '') +
      '<button class="ac" title="Ver detalhes">' + icone('info') + '</button></td>';
    return h + '</tr>';
  }

  function editarObs(r) {
    var os = obsStatus(r);
    abrirModal('Observação — mapa ' + (r.mapa || '') + ' · ' + R.dataBR(r.data),
      '<div class="campo"><label>Status do gestor</label><select id="obsSt"><option value="">(sem status)</option>' +
      [['OK', 'OK (conferido)'], ['VERIFICAR', 'VERIFICAR'], ['RECARGA', 'RECARGA'], ['OCULTO', 'OCULTO (em confirmação, some da consulta)']].map(function (x) { return '<option value="' + x[0] + '"' + (os.st === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo" style="margin-top:10px"><label>Observação</label><textarea id="obsNota" rows="3" maxlength="300" placeholder="Ex.: ajudante trocado no meio da rota; confirmado com o supervisor">' + esc(os.nota) + '</textarea></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="obsSalvar">Salvar</button>');
    $('#obsNota').focus();
    $('#obsSalvar').addEventListener('click', function () {
      var nv = copia(r); nv.obs = comSegunda(montarObs($('#obsSt').value, $('#obsNota').value), R.segundaEquipe(r));
      salvarRegistro(nv, 'Observação salva.').then(fecharModal);
    });
  }

  function registroPorId(id) {
    return S.dados.registros.filter(function (r) { return r.id === id; })[0] || ((S.ind && S.ind.regs) || []).concat((S.plan && S.plan.regs) || []).filter(function (r) { return r.id === id; })[0];
  }

  // ---------- código da placa (coluna Veiculo da 03.11.20): 353 = REW2A89 ----------
  var CHAVE_PLACAS = 'rotina030303_placas';
  function placas() {
    if (!S.placas) { try { S.placas = JSON.parse(localStorage.getItem(CHAVE_PLACAS) || '{}') || {}; } catch (e) { S.placas = {}; } }
    return S.placas;
  }
  function guardarPlacas(novas) { // devolve true se mudou alguma coisa
    if (!novas || !Object.keys(novas).length || JSON.stringify(novas) === JSON.stringify(placas())) return false;
    S.placas = novas;
    try { localStorage.setItem(CHAVE_PLACAS, JSON.stringify(novas)); } catch (e) { /* sem espaço: vale só nesta visita */ }
    return true;
  }
  function codPlaca(placa) { return placas()[R.normPlaca(placa)] || ''; }
  function seloPlaca(placa) { var c = codPlaca(placa); return c ? ' <span class="cod-placa" title="Código da placa">' + esc(c) + '</span>' : ''; }
  // aceita a placa ou o código dela (353 ou 006); código que não existe volta como foi digitado
  function lerPlaca(txt) {
    var t = String(txt == null ? '' : txt).trim();
    if (!/^\d{1,4}$/.test(t)) return R.normPlaca(t);
    var p = placas(), k = Object.keys(p).filter(function (x) { return Number(p[x]) === Number(t); })[0];
    return k || t;
  }
  function motoristaDoNome(nome) {
    var t = R.norm(nome), n = /^(?:MOTORISTA )?(\d{1,5})$/.exec(t);
    if (n) return R.porCodigo(S.cad, Number(n[1]), 'MOT');
    if (!/[A-Z]/.test(t)) return null;
    var mots = S.cad.lista.filter(function (x) { return x.funcao === 'MOTORISTA'; }), l = mots.filter(function (x) { return R.norm(x.nome) === t; });
    if (!l.length) l = mots.filter(function (x) { return CF.mesmaPessoa(x.nome, t); });
    return l.length === 1 ? l[0] : null;
  }
  // placa do mapa: a das bases (matriz ou 03.11.20), a do pedido do chat ou a do motorista no Xadrez
  function placaDoMapa(r, doPedido) {
    var b = r.mapa && S.conf && S.conf.dados ? LC.buscar(lancIndice(), r.mapa) : null;
    if (b && R.placaValida(b.placa)) return { placa: b.placa, de: 'Placa deste mapa nas bases' };
    if (R.placaValida(R.normPlaca(doPedido))) return { placa: R.normPlaca(doPedido), de: 'Placa que veio no pedido' };
    var c = r.mot_cod != null ? { cod: r.mot_cod, nome: r.mot_nome } : motoristaDoNome(r.mot_nome), x = c && LC.equipe(S.dados.xadrez, c.cod, r.data);
    return x && x.placa ? { placa: R.normPlaca(x.placa), de: 'Placa do Xadrez de ' + R.primeirosNomes(c.nome) + ', confira' } : { placa: '', de: '' };
  }
  // campo de placa: troca o código pela placa quando o usuário sai do campo
  function ligarPlaca(inp) {
    var dica = document.createElement('small'); dica.className = 'dica-placa';
    if (inp.nextElementSibling && inp.nextElementSibling.tagName === 'SMALL') inp.nextElementSibling.remove();
    inp.parentNode.appendChild(dica);
    function mostrar() {
      var t = inp.value.trim(), p = lerPlaca(t), c = codPlaca(p);
      dica.textContent = !t ? 'Placa ou código (ex.: 353)' : /^\d{1,4}$/.test(t) ? (p === t ? 'Código ' + t + ' não encontrado' : '= ' + p) : c ? 'Código ' + c : '';
    }
    inp.addEventListener('input', mostrar);
    inp.addEventListener('change', function () { inp.value = lerPlaca(inp.value); mostrar(); });
    mostrar();
  }
  function trocarPlaca(r, sugestao) {
    abrirModal('Trocar a placa do mapa ' + (r.mapa || '?'), '<p>Placa atual: <b>' + esc(r.placa || 'sem placa') + '</b>' + seloPlaca(r.placa) + '</p>' +
      '<div class="campo" style="max-width:260px"><label>Nova placa ou código da placa</label><input id="tpPlaca" maxlength="8" autocomplete="off"></div><div id="errosForm"></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="tpSalvar">Trocar placa</button>');
    var inp = $('#tpPlaca'); inp.value = sugestao || ''; ligarPlaca(inp); inp.focus();
    function gravar() {
      var p = lerPlaca(inp.value);
      if (!R.placaValida(p)) { $('#errosForm').innerHTML = '<div class="erros-form">' + (/^\d{1,4}$/.test(p) ? 'Não achei a placa do código ' + esc(p) + '.' : 'Digite uma placa (ex.: QAK7341) ou o código dela.') + '</div>'; return; }
      var novo = copia(r); novo.placa = p;
      salvarRegistro(novo, 'Placa trocada para ' + p + '.').then(fecharModal).catch(function () { });
    }
    inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); gravar(); } });
    $('#tpSalvar').addEventListener('click', gravar);
  }

  // ---------- excluir e restaurar mapa ----------
  function excluirMapa(r, depois, motivo0) {
    pedirTexto('Excluir o mapa ' + (r.mapa || '?') + ' de ' + R.dataBR(r.data) + ' (' + (R.primeirosNomes(r.mot_nome) || 'sem motorista') + ')? Ele sai da rotina e da consulta dos colaboradores, mas dá para restaurar em "Mapas excluídos". Se ainda estiver na planilha e você importar de novo, ele volta. Motivo:', 'Excluir mapa', motivo0).then(function (motivo) {
      if (motivo == null) { if (depois) depois(); return; }
      Api.excluirRegistro(r.id, motivo || 'sem motivo').then(function () {
        var x = registroPorId(r.id); if (x) x.excluido = true;
        if (S.plan && S.plan.regs) S.plan.regs.forEach(function (y) { if (y.id === r.id) y.excluido = true; });
        r.excluido = true; r.alterado_por = S.sessao.usuario.nome; r.alterado_em = agoraTxt(); S.recarregar = true;
        if (S.ind && S.ind.regs) { S.ind.regs = S.ind.regs.filter(function (x) { return x.id !== r.id; }); analisarInd(); }
        recalcular(); fecharGaveta();
        if (S.tela === 'rotina') desenharGrade();
        if (S.tela === 'individual') telaIndividual();
        if (S.tela === 'vermapa') verMapa();
        aviso('Mapa ' + r.mapa + ' excluído.', 'ok');
        if (depois) depois();
      }).catch(falhou);
    });
  }
  function excluidosDoPeriodo() {
    var p = periodo();
    return S.dados.registros.filter(function (r) { return r.excluido && r.data >= p.de && r.data <= p.ate; }).sort(function (a, b) { return a.alterado_em < b.alterado_em ? 1 : -1; });
  }
  function abrirExcluidos() {
    var lista = excluidosDoPeriodo();
    abrirModal('Mapas excluídos · ' + R.nomeCompetencia(S.comp), lista.length ? '<div class="tabela-wrap"><table class="lista"><tr><th>Data</th><th>Mapa</th><th>Placa</th><th>Motorista</th><th>Excluído por</th><th></th></tr>' +
      lista.map(function (r) {
        return '<tr><td>' + R.dataBR(r.data) + '</td><td><b>' + esc(r.mapa) + '</b></td><td>' + esc(r.placa) + '</td><td>' + esc(r.mot_nome) + '</td><td>' + esc(r.alterado_por || '') + ' ' + esc(r.alterado_em || '') + '</td><td>' +
          (podeEditar(r.data) ? '<button class="btn pequeno" data-restaurar="' + esc(r.id) + '">Restaurar</button>' : '') + '</td></tr>';
      }).join('') + '</table></div>' : '<p>Nenhum mapa excluído neste mês.</p>', '<button class="btn" data-fechar-modal>Fechar</button>');
    $('#modal .modal-caixa').classList.add('larga');
    $$('[data-restaurar]').forEach(function (b) {
      b.addEventListener('click', function () {
        var novo = copia(registroPorId(b.dataset.restaurar)); novo.excluido = false; b.disabled = true;
        salvarRegistro(novo, 'Mapa ' + novo.mapa + ' restaurado.').then(function () { abrirExcluidos(); }).catch(function () { b.disabled = false; });
      });
    });
  }

  function cliqueCelula(ev) {
    var td = ev.currentTarget, tr = td.parentNode, id = tr.dataset.id;
    if (td.dataset.detalhe) { abrirDetalhes(id); return; }
    var ci = +td.dataset.ci;
    selecionar(id, ci);
    var c = COLS[ci];
    if (c.tipo === 'obs' && (td.classList.contains('obs-verificar') || td.classList.contains('obs-info'))) abrirDetalhes(id);
    else if (c.tipo === 'promax' && podeEditar(registroPorId(id).data)) {
      var r = registroPorId(id);
      salvarRegistro(aplicarValor(r, c, r.promax === 'OK' ? '' : 'OK'), r.promax === 'OK' ? 'PROMAX desmarcado' : 'PROMAX OK');
    }
  }
  function selecionar(id, ci) {
    if (S.editando) return;
    var antes = S.sel;
    S.sel = { id: id, ci: ci };
    var wrap = $('#gradeWrap'); if (!wrap) return;
    if (antes) {
      var trA = $('tr[data-id="' + antes.id + '"]', wrap);
      if (trA) { trA.classList.remove('linha-sel'); var tdA = $('td[data-ci="' + antes.ci + '"]', trA); if (tdA) tdA.classList.remove('sel'); }
    }
    var tr = $('tr[data-id="' + id + '"]', wrap);
    if (tr) {
      tr.classList.add('linha-sel');
      var td = $('td[data-ci="' + ci + '"]', tr);
      if (td) { td.classList.add('sel'); td.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }
    mostrarFormula();
  }
  function mostrarFormula() {
    var ref = $('#fRef'), fv = $('#fValor');
    if (!ref) return;
    if (!S.sel) { ref.textContent = ''; fv.value = ''; fv.readOnly = true; return; }
    var r = registroPorId(S.sel.id), c = COLS[S.sel.ci];
    var idx = S.visiveis.indexOf(r);
    ref.textContent = LETRAS[S.sel.ci] + (idx >= 0 ? idx + 2 + (S.pagina - 1) * POR_PAGINA : '');
    fv.value = c.tipo === 'origem' ? (ORIGEM_NOME[r.origem] || '') : (c.tipo === 'data' ? R.dataBR(r.data) : (r[c.k] == null ? '' : r[c.k]));
    fv.readOnly = !(podeEditar(r.data) && c.tipo !== 'origem');
  }
  function gravarCelula(valor) {
    if (!S.sel) return;
    var r = registroPorId(S.sel.id), c = COLS[S.sel.ci];
    if (!podeEditar(r.data) || c.tipo === 'origem') return;
    if (c.tipo === 'data') valor = R.brParaISO(valor) || valor;
    var novo = aplicarValor(r, c, valor);
    if (JSON.stringify(novo) === JSON.stringify(r)) return;
    salvarRegistro(novo);
  }

  // edição dentro da célula (como no Excel)
  function iniciarEdicao(textoInicial) {
    if (!S.sel || S.editando) return;
    var r = registroPorId(S.sel.id), c = COLS[S.sel.ci];
    if (!podeEditar(r.data)) { aviso(perfil() === 'VISUALIZADOR' ? 'Seu perfil é só de consulta.' : 'Competência fechada: só o Administrador altera.', 'erro'); return; }
    if (c.tipo === 'origem') return;
    if (c.tipo === 'promax') { salvarRegistro(aplicarValor(r, c, r.promax === 'OK' ? '' : 'OK')); return; }
    var td = $('#gradeWrap tr[data-id="' + r.id + '"] td[data-ci="' + S.sel.ci + '"]');
    if (!td) return;
    var inp = document.createElement('input');
    if (c.tipo === 'data') { inp.type = 'date'; inp.value = r.data || ''; }
    else {
      inp.value = textoInicial != null ? textoInicial : (r[c.k] == null ? '' : r[c.k]);
      if (c.tipo === 'nome') inp.setAttribute('list', c.slot.indexOf('mot') === 0 ? 'dlMotoristas' : 'dlAjudantes');
      if (c.tipo === 'obs') inp.setAttribute('list', 'dlObs');
      if (c.tipo === 'cod' || c.tipo === 'mapa') inp.inputMode = 'numeric';
    }
    td.classList.add('editando'); td.innerHTML = ''; td.appendChild(inp);
    S.editando = { id: r.id, ci: S.sel.ci };
    inp.focus();
    if (textoInicial == null && inp.select) inp.select();
    var terminou = false;
    function fim(gravar, mover) {
      if (terminou) return; terminou = true;
      S.editando = null;
      var val = inp.value;
      if (gravar) {
        var novo = aplicarValor(r, c, val);
        if (JSON.stringify(novo) !== JSON.stringify(r)) { salvarRegistro(novo).then(function () { if (mover) mover(); }); return; }
      }
      desenharGrade();
      if (mover) mover();
    }
    inp.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); fim(true, function () { mover(1, 0); }); }
      else if (ev.key === 'Tab') { ev.preventDefault(); fim(true, function () { mover(0, ev.shiftKey ? -1 : 1); }); }
      else if (ev.key === 'Escape') { ev.preventDefault(); fim(false); }
      ev.stopPropagation();
    });
    inp.addEventListener('blur', function () { fim(true); });
  }

  function aplicarValor(r0, c, valor) {
    var r = copia(r0);
    var slotTipo = c.slot && c.slot.indexOf('mot') === 0 ? 'MOT' : 'AJ';
    switch (c.tipo) {
      case 'cod': {
        var n = String(valor == null ? '' : valor).replace(/\D/g, '');
        r[c.slot + '_cod'] = n ? Number(n) : null;
        if (n) { var achou = R.porCodigo(S.cad, Number(n), slotTipo); if (achou) r[c.slot + '_nome'] = achou.nome; }
        else r[c.slot + '_nome'] = '';
        break;
      }
      case 'nome': {
        var v = R.norm(valor);
        r[c.slot + '_nome'] = v;
        if (!v) { r[c.slot + '_cod'] = null; break; }
        var exatos = S.cad.lista.filter(function (x) { return x.nome === v; });
        var pref = exatos.filter(function (x) { return (slotTipo === 'MOT') === (x.funcao === 'MOTORISTA'); })[0];
        var c2 = pref || exatos[0] || R.porNome(S.cad, v, slotTipo);
        if (c2) { r[c.slot + '_cod'] = c2.cod; r[c.slot + '_nome'] = c2.nome; }
        break;
      }
      case 'data': r.data = R.paraISO(valor) || ''; break;
      case 'mapa': r.mapa = R.normMapa(valor); break;
      case 'placa': r.placa = lerPlaca(valor); break;
      case 'promax': r.promax = R.norm(valor).indexOf('OK') === 0 ? 'OK' : ''; break;
      case 'obs': r.obs = R.norm(valor); break;
    }
    return r;
  }

  function salvarRegistro(r, msgOk) {
    var certa = dataCerta(r);
    if (certa) { r = Object.assign(copia(r), { data: certa }); msgOk = (msgOk || 'Salvo.') + ' A data ficou ' + R.dataBR(certa) + ', a emissão na 03.11.20.'; }
    var eraPx = r.id && registroPorId(r.id);
    if (!eraPx || eraPx.promax === r.promax) r = comPromax(r); // quem mudou o PROMAX à mão manda
    return Api.salvarRegistro(r).then(function (salvo) {
      var lista = S.dados.registros, i = -1;
      for (var k = 0; k < lista.length; k++) if (lista[k].id === salvo.id) { i = k; break; }
      var noInd = S.ind && S.ind.regs && S.ind.regs.some(function (x) { return x.id === salvo.id; });
      var per = periodo(), noPlano = guardarNoPlano(salvo);
      if (i >= 0) lista[i] = salvo; else if (!noInd && (!noPlano || (salvo.data >= per.de && salvo.data <= per.ate))) lista.push(salvo);
      if (noInd) { S.ind.regs = S.ind.regs.map(function (x) { return x.id === salvo.id ? salvo : x; }); nomesDoCadastro(S.ind.regs); }
      S.recarregar = true;
      if (Api.modo === 'planilha' && S.dados.auditoria) {
        S.dados.auditoria.push({ quando: agoraTxt(), usuario: S.sessao.usuario.nome, acao: 'ALTERAR',
          alvo: 'Mapa ' + (salvo.mapa || '?') + ' · ' + R.dataBR(salvo.data) + ' · ' + R.primeirosNomes(salvo.mot_nome), detalhe: msgOk || 'Linha alterada' });
      }
      recalcular();
      if (noInd) analisarInd();
      if (S.tela === 'rotina') desenharGrade();
      if (S.tela === 'vermapa') verMapa();
      if (S.tela === 'xadrez' && S.xAba === 'placas') telaPlacas();
      if (S.tela === 'individual') telaIndividual();
      if (!$('#gaveta').hidden && S.gavetaId === salvo.id) abrirDetalhes(salvo.id);
      atualizarSino();
      aviso(msgOk || 'Salvo.', 'ok');
      return salvo;
    }).catch(function (e) { falhou(e); if (S.tela === 'rotina') desenharGrade(); throw e; });
  }

  function mover(dl, dc) {
    if (!S.sel || !S.visiveis.length) return;
    var r = registroPorId(S.sel.id), idx = S.visiveis.indexOf(r);
    var ni = Math.max(0, Math.min(S.visiveis.length - 1, idx + dl));
    var nc = Math.max(0, Math.min(COLS.length - 1, S.sel.ci + dc));
    selecionar(S.visiveis[ni].id, nc);
  }
  function teclado(ev) {
    if (S.tela !== 'rotina' || !$('#modal').hidden || S.editando) return;
    var alvo = ev.target.tagName;
    if (alvo === 'INPUT' || alvo === 'SELECT' || alvo === 'TEXTAREA') return;
    if (!S.sel) return;
    var mapa = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (mapa[ev.key]) { ev.preventDefault(); mover(mapa[ev.key][0], mapa[ev.key][1]); return; }
    if (ev.key === 'Tab') { ev.preventDefault(); mover(0, ev.shiftKey ? -1 : 1); return; }
    if (ev.key === 'Enter' || ev.key === 'F2') { ev.preventDefault(); iniciarEdicao(); return; }
    if (ev.key.length === 1 && !ev.ctrlKey && !ev.metaKey && !ev.altKey && COLS[S.sel.ci].tipo !== 'data') {
      ev.preventDefault(); iniciarEdicao(ev.key);
    }
  }

  function abrirMenuFiltro(el, c) {
    var velho = $('.menu-filtro'); if (velho) velho.remove();
    var m = document.createElement('div');
    m.className = 'menu-filtro';
    m.innerHTML = '<button data-o="1">↑ Ordenar do menor para o maior</button><button data-o="-1">↓ Ordenar do maior para o menor</button>' +
      '<input placeholder="Filtrar ' + esc(c.t) + ' que contém…" value="' + esc(S.filtrosCol[c.k] || '') + '">' +
      '<button data-limpar="1">Limpar filtro desta coluna</button>';
    document.body.appendChild(m);
    var b = el.getBoundingClientRect();
    m.style.top = (b.bottom + 4) + 'px';
    m.style.left = Math.max(8, Math.min(window.innerWidth - 250, b.left - 200)) + 'px';
    var inp = $('input', m); inp.focus();
    inp.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        if (inp.value.trim()) S.filtrosCol[c.k] = inp.value.trim(); else delete S.filtrosCol[c.k];
        S.pagina = 1; m.remove(); desenharGrade();
      }
      if (ev.key === 'Escape') m.remove();
    });
    $$('[data-o]', m).forEach(function (x) {
      x.addEventListener('click', function () { S.ordem = { k: c.k, dir: +x.dataset.o }; m.remove(); desenharGrade(); });
    });
    $('[data-limpar]', m).addEventListener('click', function () { delete S.filtrosCol[c.k]; m.remove(); desenharGrade(); });
  }

  // ---------- detalhes da linha (gaveta) ----------
  function abrirDetalhes(id) {
    var r = registroPorId(id); if (!r) return;
    S.gavetaId = id;
    var ed = podeEditar(r.data), al = alertas(r), alt = alternativas(r);
    $('#gavetaTitulo').textContent = 'Mapa ' + (r.mapa || '?') + ' · ' + R.dataBR(r.data);
    var h = '';
    if (al.length) {
      h += '<ul class="alertas">' + al.map(function (a) {
        return '<li class="' + a.nivel + '"><b>' + esc(R.NOMES_ALERTA[a.tipo] || a.tipo) + '</b>' + esc(a.msg) + '</li>';
      }).join('') + '</ul>';
    } else h += '<ul class="alertas"><li class="info"><b>Tudo certo</b>Nenhuma divergência nesta linha.</li></ul>';
    if (ed && sugestaoDe(r)) h += '<div class="sug-caixa">' + botoesSug(sugestaoDe(r)) + '</div>';
    h += htmlAnot(anotDe(ctxLinha(r), true));

    function pessoa(c, n) { return (c != null ? '<b>' + esc(c) + '</b> ' : '') + esc(n || ''); }
    if (r.origem === 'AMBOS' && r.online) {
      var o = r.online;
      h += '<h3 style="margin:6px 0">Excel x Formulário' + (o.form_hora ? ' <small style="font-weight:400">(' + esc(o.form_hora) + ')</small>' : '') + '</h3>';
      h += '<table class="compara"><tr><th></th><th>No site (Excel)</th><th>Formulário</th>' + (ed ? '<th></th>' : '') + '</tr>';
      var difPlaca = o.placa && o.placa !== r.placa;
      h += '<tr' + (difPlaca ? ' class="difere"' : '') + '><td>Placa</td><td>' + esc(r.placa) + '</td><td>' + esc(o.placa) + '</td>' +
        (ed ? '<td class="acao">' + (difPlaca ? '<button class="btn pequeno" data-usar="placa">Usar</button>' : '') + '</td>' : '') + '</tr>';
      R.CAMPOS_PESSOA.forEach(function (k) {
        var a = alt[k];
        var temAqui = r[k + '_nome'] || r[k + '_cod'] != null;
        if (!temAqui && !a) return;
        h += '<tr' + (a ? ' class="difere"' : '') + '><td>' + NOME_SLOT[k] + '</td><td>' + pessoa(r[k + '_cod'], r[k + '_nome']) + '</td><td>' +
          (a ? (a.nada ? '<i>' + esc(a.nome) + '</i>' : pessoa(a.cod, a.nome || '(não cadastrado)')) : '= igual') + '</td>' +
          (ed ? '<td class="acao">' + (a && (a.nada || a.nome) ? '<button class="btn pequeno" data-usar="' + k + '">Usar</button>' : '') + '</td>' : '') + '</tr>';
      });
      h += '</table>';
      if (r.online_conferido) h += '<p style="font-size:12px;color:#555">Diferença marcada como conferida: a versão do site vale.</p>';
    }
    var peds = pedidosDoMapa(r.mapa);
    if (peds.length) h += '<h3 style="margin:6px 0">Pedidos do chat (' + peds.length + ')</h3>' + (pedidosJuntos(r.mapa) ? caixaJuntos(pedidosJuntos(r.mapa), ed) : '') + peds.map(function (p) { return cartaoPedido(p, ed); }).join('');
    h += '<table class="compara"><tr><th colspan="2">Dados da linha</th></tr>' +
      '<tr><td>Cidade</td><td class="js-cidade">' + cidadeTxt(r.mapa) + '</td></tr>' +
      '<tr><td>Origem</td><td><span class="origem ' + r.origem + '">' + ORIGEM_NOME[r.origem] + '</span></td></tr>' +
      '<tr><td>PROMAX</td><td>' + (r.promax === 'OK' ? 'OK' : 'Pendente') + '</td></tr>' +
      '<tr><td>OBS</td><td>' + esc(r.obs || '—') + '</td></tr>' +
      '<tr><td>Criada</td><td>' + esc((r.criado_por || '—') + ' ' + (r.criado_em || '')) + '</td></tr>' +
      '<tr><td>Última alteração</td><td>' + esc((r.alterado_por || '—') + ' ' + (r.alterado_em || '')) + '</td></tr>' +
      (r.editado_no_site ? '<tr><td colspan="2" style="font-size:12px;color:#555">Editada no site: uma nova importação do Excel não sobrescreve esta linha.</td></tr>' : '') +
      '</table>';
    var hist = (S.dados.auditoria || []).filter(function (a) { return a.alvo && r.mapa && a.alvo.indexOf('Mapa ' + r.mapa) === 0; }).slice(-8).reverse();
    if (hist.length) h += '<h3 style="margin:6px 0">Histórico</h3><div class="hist">' + hist.map(function (a) {
      return '<div><b>' + esc(a.quando) + '</b> · ' + esc(a.usuario) + ' · ' + esc(a.acao) + '<br>' + esc(a.detalhe) + '</div>';
    }).join('') + '</div>';
    $('#gavetaCorpo').innerHTML = h;

    var rod = '';
    if (ed) {
      if (R.divergeDoFormulario(r)) {
        rod += '<button class="btn principal" id="gUsarTudo">Usar equipe do formulário</button>';
        rod += '<button class="btn" id="gConferido" title="A versão do site está certa; o alerta some">Manter a do site</button>';
      }
      rod += '<button class="btn" id="gEditar">Editar linha</button>';
      rod += '<button class="btn" id="gSegunda" title="O mapa foi feito por duas equipes: inclui a outra sem apagar esta">+ 2ª equipe</button>';
      rod += '<button class="btn" id="gPromax">' + (r.promax === 'OK' ? 'Desmarcar PROMAX' : 'Marcar PROMAX OK') + '</button>';
      rod += '<button class="btn" id="gAnotar">+ Anotação</button>';
      rod += '<button class="btn perigo" id="gExcluir">Excluir mapa</button>';
    } else rod += '<span style="font-size:13px;color:#555">' + (perfil() === 'VISUALIZADOR' ? 'Perfil só de consulta.' : 'Competência fechada.') + '</span>';
    $('#gavetaRodape').innerHTML = rod;
    $('#gaveta').hidden = false;
    ligarPedidos($('#gavetaCorpo'), r);
    completarCidade($('.js-cidade', $('#gavetaCorpo')), function () { return r.mapa; });
    if ($('#gSegunda')) $('#gSegunda').addEventListener('click', function () { novaSegundaEquipe(r); });

    $$('[data-usar]', $('#gaveta')).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.usar, novo = copia(r);
        if (k === 'placa') novo.placa = r.online.placa;
        else { var a = alt[k]; novo[k + '_cod'] = a.nada ? null : a.cod; novo[k + '_nome'] = a.nada ? '' : a.nome; }
        salvarRegistro(novo, NOME_SLOT[k] ? NOME_SLOT[k] + ' trocado pelo do formulário.' : 'Placa trocada.');
      });
    });
    if ($('#gUsarTudo')) $('#gUsarTudo').addEventListener('click', function () {
      var novo = copia(r);
      R.CAMPOS_PESSOA.forEach(function (k) { novo[k + '_cod'] = r.online[k + '_cod']; novo[k + '_nome'] = r.online[k + '_nome']; });
      if (r.online.placa) novo.placa = r.online.placa;
      salvarRegistro(novo, 'Equipe do formulário aplicada.');
    });
    if ($('#gConferido')) $('#gConferido').addEventListener('click', function () {
      var novo = copia(r); novo.online_conferido = true; salvarRegistro(novo, 'Marcado como conferido.');
    });
    if ($('#gAnotar')) $('#gAnotar').addEventListener('click', function () { formAnotacao(null, anotDaLinha(r)); });
    if ($('#gEditar')) $('#gEditar').addEventListener('click', function () { abrirFormRegistro(r); });
    if ($('#gPromax')) $('#gPromax').addEventListener('click', function () {
      var novo = copia(r); novo.promax = r.promax === 'OK' ? '' : 'OK'; salvarRegistro(novo, 'PROMAX atualizado.');
    });
    if ($('#gExcluir')) $('#gExcluir').addEventListener('click', function () { excluirMapa(r); });
  }
  function fecharGaveta() { $('#gaveta').hidden = true; S.gavetaId = null; }

  // ---------- formulário de inclusão / edição ----------
  // cidade do mapa: só a matriz do dia traz
  function cidadeTxt(mapa) {
    var m = R.normMapa(mapa);
    if (m.length !== 6) return '—';
    if (!S.conf || S.conf.carregando) return '<span class="lendo-cidade">procurando na matriz…</span>';
    var b = S.conf.dados ? LC.buscar(lancIndice(), m) : null;
    return b && b.cidade ? '<b>' + esc(b.cidade) + '</b> (matriz)' : S.conf.erro ? 'não consegui ler a matriz' : 'a matriz importada não tem este mapa';
  }
  function completarCidade(el, mapa) {
    if (S.conf && S.conf.dados) return;
    carregarConferencia().then(function () { if (el && el.isConnected) el.innerHTML = cidadeTxt(mapa()); });
  }
  // o mesmo para mapa de outro mês: lê a matriz só do dia dele
  function cidadeDaData(el, r) {
    var p = periodo();
    if (r.data >= p.de && r.data <= p.ate) { el.innerHTML = cidadeTxt(r.mapa); completarCidade(el, function () { return r.mapa; }); return; }
    var C = S.cidDia = S.cidDia || {};
    (C[r.data] = C[r.data] || Api.basesConferencia(r.data, r.data).then(LC.indice)).then(function (ix) {
      var b = LC.buscar(ix, R.normMapa(r.mapa));
      el.innerHTML = b && b.cidade ? '<b>' + esc(b.cidade) + '</b> (matriz)' : 'a matriz importada não tem este mapa';
    }, function () { C[r.data] = null; el.textContent = 'não consegui ler a matriz'; });
  }
  // outra linha para o mesmo mapa, com a data e a placa da primeira
  function novaSegundaEquipe(r, equipe, depois) {
    abrirFormRegistro(null, Object.assign({ mapa: r.mapa, data: r.data, placa: r.placa, obs: '2ª EQUIPE' }, equipe || {}), depois);
  }
  // "Nova linha" de mapa que já existe: abre a linha dele levando o que foi digitado (nada é gravado até salvar)
  function editarComDigitado(linha, d, depois) {
    if (mesFechado(linha)) return;
    var n = copia(linha), mudou = [], semVaga = [];
    function igual(a, b) { return a.cod != null && b.cod != null ? Number(a.cod) === Number(b.cod) : R.nomesConferem(a.nome, b.nome); }
    function por(k, x) { n[k + '_cod'] = x.cod; n[k + '_nome'] = x.nome; }
    ['mot', 'mot2'].forEach(function (k) {
      var x = { cod: d[k + '_cod'], nome: d[k + '_nome'] }, era = { cod: n[k + '_cod'], nome: n[k + '_nome'] };
      if ((x.cod == null && !x.nome) || igual(x, era)) return;
      por(k, x); mudou.push(era.nome ? 'troquei o motorista ' + R.primeirosNomes(era.nome) + ' por ' + R.primeirosNomes(x.nome) : 'incluí ' + R.primeirosNomes(x.nome));
    });
    R.ajudantes(d).forEach(function (x) {
      if (R.ajudantes(n).some(function (y) { return igual(x, y); })) return;
      var k = ['aj1', 'aj2', 'aj3', 'aj4'].filter(function (s) { return !n[s + '_nome'] && n[s + '_cod'] == null; })[0];
      if (!k) { semVaga.push(R.primeirosNomes(x.nome)); return; }
      por(k, x); mudou.push('incluí ' + R.primeirosNomes(x.nome));
    });
    if (!n.placa && d.placa) { n.placa = d.placa; mudou.push('incluí a placa ' + d.placa); }
    if (d.promax === 'OK' && n.promax !== 'OK') { n.promax = 'OK'; mudou.push('marquei PROMAX OK'); }
    if (R.terceirizado(d) && !R.terceirizado(n) && !R.ajudantes(n).length) { n.obs = comTerc(n.obs, true); mudou.push('marquei ajudantes terceirizados'); }
    abrirFormRegistro(n, null, depois);
    var t = mudou.join(', ');
    $('#errosForm').innerHTML = '<div class="ja-tem"><span>' + esc('Esta é a linha que já estava na planilha. ' + (t ? t.charAt(0).toUpperCase() + t.slice(1) + '. Confira e salve.' : 'Ela já tem tudo o que você digitou.') + (semVaga.length ? ' Sem vaga para: ' + semVaga.join(', ') + '.' : '')) + '</span></div>';
  }
  function abrirFormRegistro(r0, preenchido, depoisDeSalvar) {
    var novo = !r0;
    var r = r0 ? copia(r0) : Object.assign(R.registroVazio(), { data: S.aba || R.hojeISO(), origem: 'MANUAL' }, preenchido || {}, { _placa: undefined, _data: undefined });
    var doPedido = (preenchido && preenchido._placa) || '', pxAbriu = r.promax, daCentral = $('#chatLista') && pedidosDoMapa(r.mapa).some(function (p) { return p.protocolo === S.daCentral; }) ? S.daCentral : '';
    var pend = r0 && registroPorId(r0.id) && temErroR(registroPorId(r0.id)) ? pendenciasDe(registroPorId(r0.id)) : '';
    function campoPessoa(k, rot) {
      var lista = k.indexOf('mot') === 0 ? 'dlMotoristas' : 'dlAjudantes';
      return '<div class="campo c1 cod-campo"><label>Cód.</label><input data-k="' + k + '_cod" inputmode="numeric" value="' + esc(r[k + '_cod'] == null ? '' : r[k + '_cod']) + '"></div>' +
        '<div class="campo c5"><label>' + rot + '</label><input data-k="' + k + '_nome" list="' + lista + '" value="' + esc(r[k + '_nome']) + '"></div>';
    }
    var corpo = '<div id="errosForm"></div><div id="fAnot" aria-live="polite"></div><div class="form-grade">' +
      '<div class="campo"><label>Data *</label><input type="date" data-k="data" required value="' + esc(r.data) + '"></div>' +
      '<div class="campo"><label>Mapa *</label><input data-k="mapa" inputmode="numeric" maxlength="6" value="' + esc(r.mapa) + '"><small class="cidade-mapa">Cidade: <span id="fCidade"></span></small></div>' +
      '<div class="campo"><label>Placa ou código da placa *</label><input data-k="placa" maxlength="8" value="' + esc(r.placa) + '"></div>' +
      campoPessoa('mot', 'Motorista *') + campoPessoa('mot2', 'Motorista 2') +
      campoPessoa('aj1', 'Ajudante 1') + campoPessoa('aj2', 'Ajudante 2') + campoPessoa('aj3', 'Ajudante 3') + campoPessoa('aj4', 'Ajudante 4') +
      '<div class="campo"><label>PROMAX</label><select data-k="promax"><option value="">Pendente</option><option value="OK"' + (r.promax === 'OK' ? ' selected' : '') + '>OK</option></select></div>' +
      '<div class="campo c4"><label>OBS</label><input data-k="obs" list="dlObs" value="' + esc(r.obs) + '"></div>' +
      '</div><label class="resolver segunda"><input type="checkbox" id="fTerc"><span><b>Ajudantes terceirizados</b><small>Não têm código. O mapa fica só com o motorista e não conta como problema.</small></span></label>' +
      '<label class="resolver segunda" id="fDupla" hidden><input type="checkbox" id="fSegunda"' + (R.segundaEquipe(r) ? ' checked' : '') + '><span><b>É a 2ª equipe deste mapa</b><small></small></span></label>' + (novo ? '<div class="ja-tem" id="fJaTem" hidden><span></span><button type="button" class="btn pequeno principal" id="fEditarJa">Editar a linha que já existe</button></div>' : '') + (pend ? '<label class="resolver"><input type="checkbox" id="fResolver"' + (oculto(r0) ? '' : ' checked') + '><span><b>Resolvido, tirar das pendências</b><small>' + esc(pend) + '</small></span></label>' : '') +
      '<p style="font-size:12px;color:#555;margin:10px 0 0">Digite o código que o nome aparece sozinho (ou escolha o nome na lista). Ao trocar o motorista, os ajudantes 1 e 2 vêm do Xadrez.</p>';
    abrirModal(novo ? (R.segundaEquipe(r) ? '2ª equipe — mapa ' + r.mapa : 'Nova linha') : 'Editar linha — mapa ' + (r.mapa || ''), '<div class="form-duas"><aside id="fPedido" hidden></aside><div>' + corpo + '</div></div>',
      (novo ? '' : '<button class="btn perigo" id="btnExcluirForm" style="margin-right:auto">Excluir mapa</button>') +
      (daCentral ? '<button class="btn" id="fVoltarCentral">Voltar à Central</button>' : '<button class="btn" data-fechar-modal>Cancelar</button>') + '<button class="btn principal" id="btnSalvarForm">Salvar</button>');
    var corpoEl = $('#modalCorpo'), pedVisto = '';
    if (daCentral) $('#fVoltarCentral').addEventListener('click', function () { S.daCentral = ''; fecharModal(); reabrirCentral(); });
    // a solicitação do colaborador fica ao lado do formulário: a que foi clicada na Central e as pendentes do mapa
    function verPedidos(m) {
      var l = pedidosDoMapa(m).filter(function (p) { return p.status === 'PENDENTE' || p.protocolo === daCentral; }).sort(function (a, b) { return (b.protocolo === daCentral) - (a.protocolo === daCentral); });
      var h = l.length ? '<h3>' + (l.length > 1 ? l.length + ' solicitações deste mapa' : 'Solicitação do colaborador') + '</h3>' + l.map(function (p) { return cartaoPedido(p, false); }).join('') : '';
      if (h !== pedVisto) $('#fPedido').innerHTML = pedVisto = h;
      $('#fPedido').hidden = !h; $('#modal .modal-caixa').classList.toggle('com-pedido', !!h);
    }
    if (r0) $('#btnExcluirForm').addEventListener('click', function () { excluirMapa(r0); });
    var iPlaca = $('input[data-k="placa"]', corpoEl), placaPosta = '', dePlaca = document.createElement('small');
    ligarPlaca(iPlaca); dePlaca.className = 'placa-de'; iPlaca.parentNode.appendChild(dePlaca);
    $$('input[data-k$="_cod"]', corpoEl).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var k = inp.dataset.k.replace('_cod', ''), n = inp.value.replace(/\D/g, '');
        var alvo = $('input[data-k="' + k + '_nome"]', corpoEl);
        if (!n) return;
        var c = R.porCodigo(S.cad, Number(n), k.indexOf('mot') === 0 ? 'MOT' : 'AJ');
        if (c) alvo.value = c.nome; else aviso('Código ' + n + ' não está no cadastro.', 'erro');
      });
    });
    $$('input[data-k$="_nome"]', corpoEl).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var k = inp.dataset.k.replace('_nome', ''), v = R.norm(inp.value);
        var alvo = $('input[data-k="' + k + '_cod"]', corpoEl);
        if (!v) { alvo.value = ''; return; }
        var t = aplicarValor({}, { tipo: 'nome', slot: k }, v);
        if (t[k + '_cod'] != null) { alvo.value = t[k + '_cod']; inp.value = t[k + '_nome']; }
      });
    });
    // motorista novo na linha: ajudantes 1 e 2 vêm do Xadrez dele. Voltar ao motorista de antes devolve a equipe de antes;
    // ajudante digitado à mão depois de abrir não é trocado sozinho.
    var AJS = ['aj1', 'aj2', 'aj3', 'aj4'], motAntes = r.mot_cod == null ? '' : String(r.mot_cod), ajMao = !motAntes && !!(r.aj1_nome || r.aj1_cod != null || r.aj2_nome || r.aj2_cod != null), ajPosto = false, ajBase = null, esperaMot = 0, motVisto = motAntes;
    var deAj = document.createElement('small'); deAj.className = 'placa-de'; deAj.setAttribute('aria-live', 'polite');
    function campoF(k) { return $('[data-k="' + k + '"]', corpoEl); }
    campoF('aj1_nome').parentNode.appendChild(deAj);
    function lerAjs() { return AJS.map(function (k) { return [campoF(k + '_cod').value, campoF(k + '_nome').value]; }); }
    function porAjs(l) { AJS.forEach(function (k, i) { campoF(k + '_cod').value = l[i][0]; campoF(k + '_nome').value = l[i][1]; }); verTerc(); }
    // a caixinha dos terceirizados escreve na OBS; ajudante com código na linha tira a marca
    var ajTerc = null;
    function verTerc() {
      var o = campoF('obs');
      if (nomesAjs(lerAjs()) && R.terceirizado({ obs: o.value })) o.value = comTerc(o.value, false);
      $('#fTerc').checked = R.terceirizado({ obs: o.value });
    }
    $('#fTerc').addEventListener('change', function () {
      var o = campoF('obs'), sim = this.checked;
      if (sim) { ajTerc = lerAjs(); ajMao = true; deAj.textContent = ''; porAjs(AJS.map(function () { return ['', '']; })); }
      o.value = comTerc(o.value, sim);
      if (!sim && ajTerc && !nomesAjs(lerAjs())) porAjs(ajTerc);
      verTerc();
    });
    campoF('obs').addEventListener('input', verTerc); verTerc();
    function nomesAjs(l) { return l.filter(function (a) { return a[0] || a[1]; }).map(function (a) { return [a[0], a[1]].filter(Boolean).join(' - '); }).join(' e '); }
    function ajudantesDoXadrez(mandou) {
      var cod = campoF('mot_cod').value.replace(/\D/g, '');
      if (cod) cod = String(Number(cod));
      if (cod === motVisto && !mandou) return; // sair do campo não refaz: o botão clicado sumiria
      motVisto = cod;
      if (ajPosto && !ajMao) porAjs(ajBase);
      if (!ajMao) ajPosto = false;
      deAj.textContent = '';
      if (!cod || cod === motAntes) return;
      var x = LC.equipe(S.dados.xadrez, Number(cod), iData.value), antes = lerAjs();
      var novos = (x && x.aj3_cod != null ? ['aj1', 'aj2', 'aj3'] : ['aj1', 'aj2']).map(function (k) {
        var c = x && x[k + '_cod'] != null ? R.porCodigo(S.cad, x[k + '_cod'], 'AJ') : null;
        return [x && x[k + '_cod'] != null ? String(x[k + '_cod']) : '', (c && c.nome) || (x && x[k + '_nome']) || ''];
      });
      if (!nomesAjs(novos)) { deAj.textContent = (x ? 'No Xadrez este motorista está sem ajudante.' : 'Este motorista não está no Xadrez.') + (nomesAjs(antes) ? ' Confira os ajudantes.' : ''); return; }
      if (ajMao && !mandou) {
        if (novos.map(function (a) { return a[0]; }).sort().join() === antes.slice(0, novos.length).map(function (a) { return a[0]; }).sort().join()) return;
        deAj.innerHTML = 'No Xadrez: ' + esc(nomesAjs(novos)) + '. <button type="button" class="link">Usar</button>';
        $('button', deAj).addEventListener('click', function () { ajudantesDoXadrez(true); });
        return;
      }
      var usados = novos.map(function (a) { return a[0]; }).filter(Boolean);
      ajBase = antes; ajPosto = true; ajMao = false;
      porAjs(novos.concat(antes.slice(novos.length).map(function (a) { return a[0] && usados.indexOf(a[0]) >= 0 ? ['', ''] : a; })));
      var b = S.conf && S.conf.dados ? LC.buscar(lancIndice(), R.normMapa(campoF('mapa').value)) : null, px = b && b.pxMot && String(b.pxMot) === cod ? (b.pxAjs || []).filter(Boolean).map(String) : null;
      var difere = px && px.slice().sort().join() !== usados.slice().sort().join();
      deAj.innerHTML = 'Ajudantes do Xadrez' + (difere ? '. Na 03.11.29: ' + esc(px.join(' e ') || 'sem ajudante') : '') + '.' + (nomesAjs(antes) ? ' Antes: ' + esc(nomesAjs(antes)) + '. <button type="button" class="link">Voltar</button>' : '');
      if ($('button', deAj)) $('button', deAj).addEventListener('click', function () { porAjs(ajBase); ajPosto = false; ajMao = true; deAj.textContent = ''; });
    }
    AJS.forEach(function (k) { ['_cod', '_nome'].forEach(function (s) { campoF(k + s).addEventListener('input', function () { ajMao = true; verTerc(); }); }); });
    // o nome e os ajudantes aparecem logo depois de digitar, sem precisar sair do campo
    campoF('mot_cod').addEventListener('input', function () {
      clearTimeout(esperaMot);
      esperaMot = setTimeout(function () {
        var i = campoF('mot_cod'), c = i && i.value ? R.porCodigo(S.cad, Number(i.value.replace(/\D/g, '')), 'MOT') : null;
        if (!i || !i.isConnected || !c) return;
        campoF('mot_nome').value = c.nome; ajudantesDoXadrez(); completarPlaca();
      }, 350);
    });
    ['mot_cod', 'mot_nome'].forEach(function (k) { campoF(k).addEventListener('change', function () { clearTimeout(esperaMot); ajudantesDoXadrez(); }); });
    // data pela emissão da 03.11.20 assim que o mapa é digitado; o que foi digitado à mão não muda
    var iData = $('[data-k="data"]', corpoEl), deData = document.createElement('small'), dataMao = false;
    deData.className = 'placa-de'; iData.parentNode.appendChild(deData);
    deData.textContent = (preenchido && preenchido._data) || '';
    iData.addEventListener('change', function () { dataMao = true; deData.textContent = ''; });
    function completarData() {
      var b = S.conf && S.conf.dados ? LC.buscar(lancIndice(), R.normMapa($('[data-k="mapa"]', corpoEl).value)) : null;
      if (!b || !b.data) return;
      var de = b.emissao ? 'emissão da 03.11.20' : 'matriz ou 03.11.29';
      if (iData.value === b.data) { deData.textContent = 'Data: ' + de; return; }
      if (novo && !dataMao) { iData.value = b.data; deData.textContent = 'Data: ' + de; }
      else deData.textContent = 'Na ' + de + ' este mapa é de ' + R.dataBR(b.data);
    }
    $('[data-k="mapa"]', corpoEl).addEventListener('change', completarData);
    completarData();
    // cidade da matriz embaixo do mapa, e a caixinha da 2ª equipe quando o mapa já tem outra linha
    var iMapa = $('[data-k="mapa"]', corpoEl), dupServidor = '', esperando = false;
    function outraLinha(m) { return linhasDoMapa(m, true).filter(function (x) { return x.id !== r.id; })[0]; }
    function doMapa() {
      var m = R.normMapa(iMapa.value), o = m.length === 6 ? outraLinha(m) : null;
      verPedidos(m);
      $('#fCidade').innerHTML = cidadeTxt(m);
      $('#fDupla').hidden = !(o || dupServidor || R.segundaEquipe(r));
      if (novo) {
        $('#fJaTem').hidden = R.segundaEquipe(r) || !(o || dupServidor);
        $('#fJaTem span').textContent = 'Este mapa já está na planilha' + (o ? ', em ' + R.dataBR(o.data) : '') + '. Para incluir ou trocar alguém, edite a linha dele. O que você digitou aqui vai junto.';
        if (m.length === 6 && !o) { lerPlanilhaToda(); if (lendoPlanilha() && !esperando) { esperando = true; S.plan.promessa.then(function () { esperando = false; if (iMapa.isConnected) doMapa(); }); } }
      }
      $('#fDupla small').textContent = o ? 'O mapa já está lançado em ' + R.dataBR(o.data) + ' com ' + (R.equipe(o).map(function (x) { return R.primeirosNomes(x.nome); }).join(', ') || 'equipe em branco') +
        (R.segundaEquipe(o) ? ' (2ª equipe).' : '. Marque para lançar as duas, sem mexer na outra linha.') : dupServidor || 'A outra equipe fica na linha dela.';
    }
    iMapa.addEventListener('input', doMapa); doMapa(); completarCidade($('#fCidade'), function () { return iMapa.value; });
    if (novo) $('#fEditarJa').addEventListener('click', function () {
      var b = this, m = R.normMapa(iMapa.value), o = outraLinha(m), d = /(\d\d)\/(\d\d)\/(\d{4})/.exec(dupServidor);
      lerForm();
      if (o) { editarComDigitado(o, r, depoisDeSalvar); return; }
      if (!d) { aviso('Não achei a linha do mapa ' + m + '. Clique em Atualizar e tente de novo.', 'erro'); return; }
      d = d[3] + '-' + d[2] + '-' + d[1]; b.disabled = true; b.textContent = 'Abrindo…'; // mês fora do que foi lido: busca só o dia que o servidor informou
      Api.carregar(d, d).then(function (x) {
        nomesDoCadastro(x.registros);
        var l = x.registros.filter(function (y) { return !y.excluido && String(y.mapa) === m; })[0];
        if (!b.isConnected) return;
        if (l) { guardarNoPlano(l); editarComDigitado(l, r, depoisDeSalvar); } else throw new Error('Não achei a linha do mapa ' + m + '.');
      }).catch(function (e) { b.disabled = false; b.textContent = 'Editar a linha que já existe'; falhou(e); });
    });
    // preenche a placa sozinho e acompanha a troca de motorista; o que foi digitado à mão não muda
    function completarPlaca() {
      function v(k) { return $('[data-k="' + k + '"]', corpoEl).value; }
      var cod = v('mot_cod').replace(/\D/g, ''), atual = iPlaca.value.trim(), certa = R.placaValida(lerPlaca(atual));
      if (certa && atual !== placaPosta) { dePlaca.textContent = ''; return; }
      var s = placaDoMapa({ mapa: R.normMapa(v('mapa')), data: v('data'), mot_cod: cod ? Number(cod) : null, mot_nome: v('mot_nome') }, doPedido);
      if (!atual || atual === placaPosta) {
        iPlaca.value = placaPosta = s.placa; iPlaca.dispatchEvent(new Event('input'));
        dePlaca.textContent = s.placa ? s.de : cod || v('mot_nome') ? 'Não achei a placa. Digite a placa ou o código dela.' : '';
      } else { // placa errada na linha: oferece a certa, sem trocar sozinho
        dePlaca.innerHTML = s.placa ? '<button type="button" class="link">Usar ' + esc(s.placa) + '</button> ' + esc(s.de) : '';
        if (s.placa) $('button', dePlaca).addEventListener('click', function () { iPlaca.value = ''; completarPlaca(); });
      }
    }
    $$('[data-k="data"], [data-k="mapa"], [data-k="placa"], [data-k="mot_cod"], [data-k="mot_nome"]', corpoEl).forEach(function (i) { i.addEventListener('change', completarPlaca); });
    completarPlaca();
    if (S.conf && S.conf.carregando && S.conf.promessa) S.conf.promessa.then(function () { if (iPlaca.isConnected) { completarData(); completarPlaca(); } });
    function lerForm() {
      $$('[data-k]', corpoEl).forEach(function (inp) {
        var k = inp.dataset.k, v = inp.value;
        if (/_cod$/.test(k)) r[k] = v.replace(/\D/g, '') ? Number(v.replace(/\D/g, '')) : null;
        else if (k === 'data') r.data = v;
        else if (k === 'mapa') r.mapa = R.normMapa(v);
        else if (k === 'placa') r.placa = lerPlaca(v);
        else if (k === 'promax') r.promax = v;
        else r[k] = R.norm(v);
      });
    }
    // lembretes das anotações: acompanham o que está digitado
    var anotVisto = null;
    function verAnot() {
      if (!corpoEl.isConnected || !$('#fAnot')) return;
      var x = {}; $$('[data-k]', corpoEl).forEach(function (i) { x[i.dataset.k] = /_cod$/.test(i.dataset.k) ? (i.value.replace(/\D/g, '') ? Number(i.value.replace(/\D/g, '')) : null) : i.value; });
      x.mapa = R.normMapa(x.mapa);
      var h = htmlAnot(anotDe(ctxLinha(x))); if (h !== anotVisto) $('#fAnot').innerHTML = anotVisto = h;
    }
    corpoEl.oninput = corpoEl.onchange = function () { setTimeout(verAnot, 400); }; // espera o Xadrez pôr os ajudantes
    S.anotForm = verAnot; verAnot();
    $('#btnSalvarForm').addEventListener('click', function () {
      lerForm();
      var seg = !$('#fDupla').hidden && $('#fSegunda').checked;
      r.obs = comSegunda(r.obs, seg);
      var erros = R.validarRegistro(r, S.cad);
      if (/^\d{1,4}$/.test(r.placa)) erros = erros.map(function (e) { return /^Placa fora/.test(e) ? 'Não achei a placa do código ' + r.placa + '.' : e; });
      var dup = r.mapa && outraLinha(r.mapa);
      if (dup && seg && r.mot_cod != null && dup.mot_cod === r.mot_cod) erros.push('O motorista ' + R.primeirosNomes(r.mot_nome) + ' já está na outra linha deste mapa. A 2ª equipe precisa ter outro motorista.');
      else if (dup && !seg && !R.segundaEquipe(dup)) erros.push('O mapa ' + r.mapa + ' já está lançado em ' + R.dataBR(dup.data) + ' (' + R.primeirosNomes(dup.mot_nome) + '). Se foi feito por duas equipes, marque "É a 2ª equipe deste mapa".' + (novo ? ' Se é a mesma equipe, clique em "Editar a linha que já existe".' : ''));
      if (!podeEditar(r.data)) erros.push('A data ' + R.dataBR(r.data) + ' é de uma competência fechada.');
      if (erros.length) {
        $('#errosForm').innerHTML = '<div class="erros-form"><b>Corrija antes de salvar:</b><ul>' + erros.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul></div>';
        corpoEl.scrollTop = 0;
        return;
      }
      var stNovo = obsStatus(r).st, mudouSt = stNovo !== obsStatus(r0 || r).st && (stNovo === 'VERIFICAR' || stNovo === 'OCULTO');
      if ($('#fResolver') && $('#fResolver').checked && !mudouSt) r = resolver(r);
      if (r.promax === pxAbriu) r = comPromax(r);
      salvarRegistro(r, novo ? 'Linha incluída.' : 'Linha salva.').then(function (s) {
        fecharModal();
        if (novo) { S.aba = s.data; if (S.tela === 'rotina') desenharGrade(); }
        if (depoisDeSalvar) depoisDeSalvar(s);
      }).catch(function (e) { // o servidor achou o mapa em um mês que não está aberto aqui
        if (/já está lançado/.test(e.message) && $('#fDupla')) { dupServidor = e.message + ' Se foi feito por duas equipes, marque aqui e salve.'; doMapa(); }
      });
    });
    setTimeout(function () { var p = r.mapa && !iPlaca.value ? iPlaca : $('input[data-k="mapa"]', corpoEl); if (p) p.focus(); }, 50);
  }

  // =====================================================================
  // IMPORTAÇÃO (Excel da rotina, respostas do formulário, Xadrez)
  // =====================================================================
  function abrirImportar() {
    abrirModal('Importar arquivo',
      '<p>Escolha um destes arquivos — o sistema reconhece sozinho:</p>' +
      '<ul style="font-size:13px"><li><b>Rotina 03.03.03</b> (Excel com uma aba por dia, ex.: 07-12)</li>' +
      '<li><b>Respostas do formulário</b> (CSV ou Excel baixado do Google Planilhas)</li>' +
      '<li><b>Xadrez</b> (Excel com a aba XADREZ e as bases de motorista/auxiliar/puxador)</li></ul>' +
      (Api.modo === 'planilha' ? '<p style="font-size:13px">As respostas do formulário entram sozinhas a cada 10 minutos. Para buscar agora: <button class="btn pequeno" id="btnSync" type="button">Buscar respostas novas do formulário</button></p>' : '') +
      '<input type="file" id="arqImport" accept=".xlsx,.xls,.xlsm,.csv">' +
      '<div id="previa" class="previa"></div>',
      '<button class="btn" data-fechar-modal>Fechar</button><button class="btn principal" id="btnConfirmaImport" hidden>Importar</button>');
    if ($('#btnSync')) $('#btnSync').addEventListener('click', function () {
      var b = this; b.disabled = true; b.textContent = 'Buscando…';
      Api.sincronizarFormulario().then(function (r) {
        var t = !r.lidas ? 'Nenhuma resposta nova no formulário.' : r.lidas + ' resposta(s) lida(s) · ' + (r.resumo ? r.resumo.total : 0) + ' linha(s) incluídas ou atualizadas' + (r.avisos && r.avisos.length ? ' · ' + r.avisos.length + ' aviso(s) no Histórico' : '') + '.';
        aviso(t, 'ok'); fecharModal(); return carregar().then(function () { irPara('rotina'); });
      }).catch(function (e) { falhou(e); b.disabled = false; b.textContent = 'Buscar respostas novas do formulário'; });
    });
    $('#arqImport').addEventListener('change', function () {
      var f = this.files[0]; if (!f) return;
      $('#previa').innerHTML = '<p>Lendo ' + esc(f.name) + '…</p>';
      lerArquivo(f).then(function (planilhas) { previaImportacao(f.name, planilhas); }).catch(function (e) {
        $('#previa').innerHTML = '<div class="erros-form">Não consegui ler o arquivo: ' + esc(e.message) + '</div>';
      });
    });
  }

  // devolve [{nome, linhas}] (cada linha é um array de células)
  function lerArquivo(arquivo) {
    return new Promise(function (ok, erro) {
      var leitor = new FileReader();
      var csv = /\.csv$/i.test(arquivo.name);
      leitor.onerror = function () { erro(new Error('falha ao ler')); };
      leitor.onload = function () {
        try {
          if (csv) { ok([{ nome: arquivo.name, linhas: R.lerCsv(leitor.result) }]); return; }
          if (!window.XLSX) throw new Error('a biblioteca de Excel não carregou (sem internet?)');
          var wb = XLSX.read(new Uint8Array(leitor.result), { type: 'array' });
          ok(wb.SheetNames.map(function (n) {
            return { nome: n, linhas: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) };
          }));
        } catch (e) { erro(e); }
      };
      if (csv) leitor.readAsText(arquivo, 'utf-8'); else leitor.readAsArrayBuffer(arquivo);
    });
  }

  function tipoPlanilha(p) {
    var topo = p.linhas.slice(0, 6).map(function (l) { return (l || []).map(R.norm).join('|'); }).join('\n');
    if (/CARIMBO DE DATA/.test(topo) && /NUMERO DO MAPA/.test(topo)) return 'formulario';
    if (R.norm(p.nome) === 'XADREZ' || /PLACA\|PROMAX\|MOTORISTA\|PROMAX\|AJUDANTE 1/.test(topo)) return 'xadrez';
    if (/BASE MOTORISTA/.test(R.norm(p.nome))) return 'base:MOTORISTA';
    if (/BASE AUX/.test(R.norm(p.nome))) return 'base:AJUDANTE';
    if (/BASE PUXADOR/.test(R.norm(p.nome))) return 'base:PUXADOR';
    if (/(^|\|)MOTORISTA(\||$)/m.test(topo) && /(^|\|)MAPA(\||$)/m.test(topo)) return 'rotina';
    return '';
  }

  function previaImportacao(nomeArq, planilhas) {
    var tipos = planilhas.map(function (p) { return { p: p, t: tipoPlanilha(p) }; });
    var rot = tipos.filter(function (x) { return x.t === 'rotina'; });
    var form = tipos.filter(function (x) { return x.t === 'formulario'; });
    var xad = tipos.filter(function (x) { return x.t === 'xadrez'; });
    var bases = tipos.filter(function (x) { return x.t.indexOf('base:') === 0; });
    var btn = $('#btnConfirmaImport');
    var usuario = S.sessao.usuario.nome, quando = agoraTxt();

    if (xad.length || (bases.length && !rot.length && !form.length)) return previaXadrez(nomeArq, xad, bases);
    if (!rot.length && !form.length) {
      $('#previa').innerHTML = '<div class="erros-form">Não reconheci este arquivo. Ele precisa ter o cabeçalho da rotina (MOTORISTA, CÓD, … MAPA, PLACA…), do formulário (Carimbo de data/hora, Numero do mapa…) ou do Xadrez.</div>';
      btn.disabled = true; return;
    }
    var novos = [], avisos = [], ign = { entrada: 0, duplicadas: 0 };
    var ano = Number(S.comp.slice(0, 4));
    rot.forEach(function (x) {
      var res = R.abaParaRegistros(x.p.nome, x.p.linhas, ano);
      novos = novos.concat(res.registros); avisos = avisos.concat(res.avisos);
    });
    form.forEach(function (x) {
      var res = R.formularioParaRegistros(x.p.linhas, S.cad);
      novos = novos.concat(res.registros); avisos = avisos.concat(res.avisos);
      ign.entrada += res.ignoradas.entrada; ign.duplicadas += res.ignoradas.duplicadas;
    });
    var porDia = {}; novos.forEach(function (r) { if (r.data) porDia[r.data] = (porDia[r.data] || 0) + 1; });
    var dias = Object.keys(porDia).sort();
    if (dias.length < 2) { gravarImportacao(nomeArq, novos, avisos, ign, ''); return; }
    // arquivo com vários dias: escolhe o dia ou o arquivo todo
    var padrao = porDia[S.aba] ? S.aba : dias[dias.length - 1];
    $('#previa').innerHTML = '<p><b>' + esc(nomeArq) + '</b> tem ' + novos.length + ' linhas em ' + dias.length + ' dias. O que você quer importar?</p>' +
      '<div class="campo" style="max-width:280px"><label>Dia</label><select id="impDia">' + dias.map(function (d) { return '<option value="' + d + '"' + (d === padrao ? ' selected' : '') + '>' + R.dataBR(d) + ' (' + porDia[d] + ' linhas)</option>'; }).join('') + '</select></div>' +
      '<p><button class="btn principal" id="impSoDia">Importar só este dia</button> <button class="btn" id="impTudo">Importar o arquivo todo</button></p>';
    $('#impSoDia').addEventListener('click', function () {
      var d = $('#impDia').value;
      gravarImportacao(nomeArq, novos.filter(function (r) { return r.data === d; }), [], { entrada: 0, duplicadas: 0 }, d);
    });
    $('#impTudo').addEventListener('click', function () { gravarImportacao(nomeArq, novos, avisos, ign, ''); });
  }
  function gravarImportacao(nomeArq, novos, avisos, ign, soDia) {
    var btn = $('#btnConfirmaImport');
    var descricao = 'Importação de ' + nomeArq + (soDia ? ' (só ' + R.dataBR(soDia) + ')' : '');
    $('#previa').innerHTML = '<p>Importando ' + novos.length + ' linhas e conferindo com o banco de dados…</p>';
    btn.hidden = true;
    var ultimaData = novos.map(function (r) { return r.data; }).filter(Boolean).sort().pop();
    Api.importar(novos, false, descricao).then(function (s) {
      S.recarregar = true;
      return carregar().then(function () {
        if (ultimaData) {
          var c = R.competencia(ultimaData, diaIni());
          if (c !== S.comp) { S.comp = c; return carregar().then(function () { return s; }); }
        }
        return s;
      });
    }).then(function (s) {
      S.aba = ultimaData || ''; S.pagina = 1; S.origem = 'TODAS'; S.soErro = false; S.sit = ''; S.busca = ''; S.filtrosCol = {};
      irPara('rotina');
      abrirModal('Importação concluída',
        '<div class="previa"><p><b>' + esc(nomeArq) + '</b> foi importado' + (soDia ? ' só no dia ' + R.dataBR(soDia) : '') + ' e já está na rotina.</p><div class="numeros">' +
        '<div><b>' + novos.length + '</b>linhas lidas</div>' +
        '<div><b>' + s.inseridos + '</b>novas</div>' +
        '<div><b>' + s.juntados + '</b>juntadas (Excel + formulário)</div>' +
        '<div><b>' + s.atualizados + '</b>atualizadas</div>' +
        '<div><b>' + s.iguais + '</b>já existiam iguais</div>' +
        '<div><b>' + s.preservados + '</b>mantidas (editadas no site)</div>' +
        (ign.duplicadas ? '<div><b>' + ign.duplicadas + '</b>respostas repetidas (fica a última)</div>' : '') +
        (s.bloqueadas ? '<div><b>' + s.bloqueadas + '</b>em competência fechada (ignoradas)</div>' : '') +
        '</div>' +
        (avisos.length ? '<p><b>Linhas com problema (' + avisos.length + '):</b></p><ul class="avisos">' + avisos.slice(0, 200).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' : '') +
        '<p style="font-size:12px;color:#555">Mapa que já existia não é duplicado; Excel e formulário do mesmo mapa ficam na mesma linha. A importação fica registrada em Auditoria.</p></div>',
        '<button class="btn principal" data-fechar-modal>Ver na rotina' + (ultimaData ? ' (' + R.dataBR(ultimaData) + ')' : '') + '</button>');
    }).catch(function (e) { $('#previa') ? $('#previa').innerHTML = '<div class="erros-form">' + esc(e.message) + '</div>' : falhou(e); btn.hidden = false; });
  }

  function previaXadrez(nomeArq, xad, bases) {
    var mesPadrao = S.xadrezMes || S.comp;
    var colabs = [];
    bases.forEach(function (b) { colabs = colabs.concat(R.colaboradoresDaPlanilha(b.p.linhas, b.t.split(':')[1])); });
    function montar() {
      var mes = $('#mesXadrez').value || mesPadrao;
      var res = xad.length ? R.xadrezDaPlanilha(xad[0].p.linhas, mes) : { linhas: [], avisos: [] };
      $('#numXadrez').innerHTML = '<div><b>' + res.linhas.length + '</b>equipes do Xadrez</div><div><b>' + colabs.length + '</b>colaboradores nas bases</div>' +
        (res.avisos.length ? '<div class="erros-form">' + esc(res.avisos.join(' ')) + '</div>' : '');
      return res;
    }
    $('#previa').innerHTML = '<p><b>' + esc(nomeArq) + '</b> — planilha do Xadrez.</p>' +
      (xad.length ? '<div class="campo" style="max-width:220px"><label>Mês deste Xadrez</label><input type="month" id="mesXadrez" value="' + mesPadrao + '"></div>' : '<input type="hidden" id="mesXadrez">') +
      '<div class="numeros" id="numXadrez"></div>' +
      (colabs.length ? '<label style="font-size:13px"><input type="checkbox" id="chkColabs" checked> Atualizar o cadastro de colaboradores (só código, nome, função e situação — CPF, telefone e afins não são importados)</label>' : '') +
      (xad.length ? '<p style="font-size:12px;color:#555">As equipes desse mês serão substituídas pelas do arquivo.</p>' : '');
    var atual = montar();
    if ($('#mesXadrez').type === 'month') $('#mesXadrez').addEventListener('change', function () { atual = montar(); });
    var btn = $('#btnConfirmaImport');
    btn.hidden = false; btn.disabled = false; btn.textContent = 'Importar';
    btn.onclick = function () {
      btn.disabled = true; btn.textContent = 'Importando…';
      var mes = $('#mesXadrez').value || mesPadrao;
      var tarefas = [];
      if (xad.length) tarefas.push(Api.salvarXadrez(mes, atual.linhas).then(function () {
        S.dados.xadrez = S.dados.xadrez.filter(function (x) { return x.mes !== mes; }).concat(atual.linhas);
        S.xadrezMes = mes;
      }));
      if (colabs.length && $('#chkColabs') && $('#chkColabs').checked) tarefas.push(Api.salvarColaboradores(colabs, 'Importação de ' + nomeArq + ': ' + colabs.length + ' colaboradores').then(function () {
        var chave = {}; manterAssociados(colabs);
        S.dados.colaboradores.forEach(function (c, i) { chave[c.funcao + '|' + c.cod] = i; });
        colabs.forEach(function (c) { var k = c.funcao + '|' + c.cod; if (chave[k] == null) S.dados.colaboradores.push(c); else S.dados.colaboradores[chave[k]] = c; });
      }));
      Promise.all(tarefas).then(function () {
        S.recarregar = true; recalcular(); fecharModal(); irPara(xad.length ? 'xadrez' : 'colaboradores'); aviso('Importado.', 'ok');
      }).catch(function (e) { falhou(e); btn.disabled = false; btn.textContent = 'Tentar de novo'; });
    };
  }

  // =====================================================================
  // EXPORTAÇÃO PARA EXCEL
  // =====================================================================
  function exportar(nomeArquivo, abas) {
    if (!window.XLSX) { aviso('A biblioteca de Excel não carregou (verifique a internet).', 'erro'); return; }
    var wb = XLSX.utils.book_new();
    abas.forEach(function (a) {
      var dados = (a.titulo ? [[a.titulo], []] : []).concat([a.cabecalho]).concat(a.linhas);
      var ws = XLSX.utils.aoa_to_sheet(dados);
      ws['!cols'] = a.cabecalho.map(function (h, i) {
        var max = String(h).length;
        a.linhas.slice(0, 300).forEach(function (l) { max = Math.max(max, String(l[i] == null ? '' : l[i]).length); });
        return { wch: Math.min(45, max + 2) };
      });
      if (a.titulo) ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 1, c: a.cabecalho.length - 1 } }];
      ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: a.titulo ? 2 : 0, c: 0 }, e: { r: (a.titulo ? 2 : 0) + a.linhas.length, c: a.cabecalho.length - 1 } }) };
      XLSX.utils.book_append_sheet(wb, ws, a.nome.slice(0, 31));
    });
    XLSX.writeFile(wb, nomeArquivo);
  }
  // carrega o ExcelJS só quando for exportar (é ele que grava cores, bordas e larguras)
  var excelJsCarregando = null;
  function carregarExcelJS() {
    if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
    if (excelJsCarregando) return excelJsCarregando;
    excelJsCarregando = new Promise(function (ok, erro) {
      var sc = document.createElement('script');
      sc.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
      sc.onload = function () { ok(window.ExcelJS); };
      sc.onerror = function () { excelJsCarregando = null; erro(new Error('Não consegui carregar o gerador de Excel (verifique a internet).')); };
      document.head.appendChild(sc);
    });
    return excelJsCarregando;
  }

  // Exporta igual à ROTINA 03.03.03 original: uma aba por dia (DD-MM), título verde
  // mesclado em A1:O2, cabeçalho na linha 3 com filtro, códigos em verde, PROMAX OK
  // em verde forte e VERIFICAR em vermelho, bordas tracejadas.
  function exportarRotina() {
    var dias = datasDoPeriodo(), todos = registrosDoPeriodo();
    if (!dias.length) { aviso('Não há linhas para exportar.', 'erro'); return; }
    var padrao = dias.indexOf(S.aba) >= 0 ? S.aba : dias.indexOf(R.hojeISO()) >= 0 ? R.hojeISO() : dias[dias.length - 1];
    abrirModal('Exportar a rotina para Excel', '<div class="campo" style="max-width:280px"><label>Dia</label><select id="expDia">' + dias.map(function (d) {
      return '<option value="' + d + '"' + (d === padrao ? ' selected' : '') + '>' + R.dataBR(d) + (d === R.hojeISO() ? ' (hoje)' : '') + ' · ' + todos.filter(function (r) { return r.data === d; }).length + ' mapas</option>';
    }).join('') + '</select></div>', '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn" id="expMes">Exportar o mês todo</button><button class="btn principal" id="expSoDia">Exportar só este dia</button>');
    $('#expSoDia').addEventListener('click', function () { var d = $('#expDia').value; fecharModal(); exportarDias([d], d); });
    $('#expMes').addEventListener('click', function () { fecharModal(); exportarDias(dias, ''); });
  }
  function exportarDias(datas, dia) {
    var MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
    var nome = dia ? 'ROTINA 03.03.03 ' + R.dataBR(dia).replace(/\//g, '-') + '.xlsx'
      : S.comp.slice(5, 7) + '- ROTINA 03.03.03 ' + MESES[+S.comp.slice(5, 7) - 1] + '.xlsx';
    gerarExcelRotina(registrosDoPeriodo(), datas, nome, function (r) { return valorTexto(r, colPorK('obs')); });
  }
  // linhas de um dia na ordem do Excel (nome do motorista)
  function linhasDoDia(todos, d) {
    return todos.filter(function (r) { return r.data === d; }).sort(function (a, b) {
      return R.norm(a.mot_nome) < R.norm(b.mot_nome) ? -1 : R.norm(a.mot_nome) > R.norm(b.mot_nome) ? 1 : 0;
    });
  }
  // todos: linhas; datas: um dia por aba; obsDe(r): texto da coluna OBS
  function gerarExcelRotina(todos, datas, nome, obsDe) {
    aviso('Gerando o Excel…');
    carregarExcelJS().then(function (ExcelJS) {
      var wb = new ExcelJS.Workbook();
      wb.creator = C.NOME_SISTEMA;
      var VERDE_TITULO = 'FF8ED873', VERDE_CLARO = 'FFD9F2D0', VERDE_OK = 'FF00B050', VERMELHO = 'FFFF0000';
      var tracejada = { style: 'dashed', color: { argb: 'FF000000' } };
      var borda = { top: tracejada, left: tracejada, bottom: tracejada, right: tracejada };
      var LARG = [35, 13, 29, 13, 10.43, 13, 16, 41, 13, 43.86, 13, 28.86, 13, 13, 14.86];
      var CAB = ['MOTORISTA', 'CÓD', 'MOTORISTA 2', 'CÓD 2', 'DATA', 'MAPA', 'PLACA', 'AJUDANTE 1', 'CÓD. 1', 'AJUDANTE 2', 'CÓD. 2', 'AJUDANTE 3', 'CÓD. 3', 'PROMAX', 'OBS'];
      var COD_COLS = [2, 4, 9, 11, 13];
      function fill(argb) { return { type: 'pattern', pattern: 'solid', fgColor: { argb: argb } }; }
      function num(v) { return v == null || v === '' ? null : (isNaN(Number(v)) ? v : Number(v)); }
      datas.forEach(function (d) {
        var ws = wb.addWorksheet(d.slice(8, 10) + '-' + d.slice(5, 7), { views: [{ zoomScale: 66 }] });
        LARG.forEach(function (w, i) { ws.getColumn(i + 1).width = w; });
        ws.mergeCells('A1:O2');
        var t = ws.getCell('A1');
        t.value = C.NOME_SISTEMA;
        t.font = { name: 'Arial Black', size: 16, bold: true };
        t.alignment = { horizontal: 'center', vertical: 'middle' };
        t.fill = fill(VERDE_TITULO); t.border = borda;
        ws.getRow(3).height = 18.75;
        CAB.forEach(function (h, i) {
          var c = ws.getCell(3, i + 1);
          c.value = h; c.font = { name: 'Aptos Narrow', size: 14, bold: true };
          c.alignment = { horizontal: [3, 8, 10].indexOf(i + 1) >= 0 ? 'left' : 'center', vertical: 'middle' };
          c.fill = fill(VERDE_CLARO); c.border = borda;
        });
        var linhas = linhasDoDia(todos, d);
        // ajudante 4 é raro: só quando o dia tem um, entram as colunas P e Q (A–O continuam iguais ao original)
        var temAj4 = linhas.some(function (r) { return r.aj4_nome || r.aj4_cod != null; });
        if (temAj4) [['AJUDANTE 4', 28.86], ['CÓD. 4', 13]].forEach(function (x, j) {
          var c = ws.getCell(3, 16 + j); ws.getColumn(16 + j).width = x[1];
          c.value = x[0]; c.font = { name: 'Aptos Narrow', size: 14, bold: true };
          c.alignment = { horizontal: 'center', vertical: 'middle' }; c.fill = fill(VERDE_CLARO); c.border = borda;
        });
        ws.autoFilter = temAj4 ? 'A3:Q3' : 'A3:O3';
        linhas.forEach(function (r, i) {
          var obs = obsDe(r);
          var vals = [r.mot_nome || '', num(r.mot_cod), r.mot2_nome || '', num(r.mot2_cod), new Date(Date.UTC(+r.data.slice(0, 4), +r.data.slice(5, 7) - 1, +r.data.slice(8, 10))), num(r.mapa), r.placa || '',
            r.aj1_nome || '', num(r.aj1_cod), r.aj2_nome || '', num(r.aj2_cod), r.aj3_nome || '', num(r.aj3_cod), r.promax === 'OK' ? 'OK' : '', obs || ''];
          if (temAj4) vals.push(r.aj4_nome || '', num(r.aj4_cod));
          vals.forEach(function (v, j) {
            var c = ws.getCell(4 + i, j + 1), col = j + 1;
            c.value = v === '' ? null : v;
            c.font = { name: 'Aptos Narrow', size: 11, bold: COD_COLS.indexOf(col) >= 0 || col >= 14 };
            c.border = borda;
            if (COD_COLS.indexOf(col) >= 0 || col === 17) { c.fill = fill(VERDE_CLARO); c.alignment = { horizontal: 'center' }; c.font = { name: 'Aptos Narrow', size: 11, bold: true }; }
            if (col === 16) c.font = { name: 'Aptos Narrow', size: 11 };
            if (col === 3) c.alignment = { horizontal: 'left', vertical: 'middle' };
            if (col === 5) c.numFmt = 'mm-dd-yy';
            if (col === 6) c.alignment = { horizontal: 'center' };
            if (col === 14) { c.alignment = { horizontal: 'center' }; if (v === 'OK') c.fill = fill(VERDE_OK); }
            if (col === 15) { c.alignment = { horizontal: 'center' }; c.fill = fill(/VERIFICAR$/.test(v || '') ? VERMELHO : (v === 'RECARGA' ? 'FFFFE699' : 'FFFFFFFF')); }
          });
        });
      });
      return wb.xlsx.writeBuffer().then(function (buf) {
        var blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = nome;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
        aviso('Excel gerado: ' + nome, 'ok');
      });
    }).catch(falhou);
  }

  // =====================================================================
  // PAINEL
  // =====================================================================
  // pedidos do chat cujo mapa ainda não está na rotina (ex.: "Mapa faltando")
  function blocoChatPainel() {
    if (S.chatErro) return '<div class="bloco" id="blocoChat" style="margin-top:16px"><h3>Pedidos do chat</h3><p style="color:#b91c1c">' + esc(S.chatErro) + '</p></div>';
    if (!S.chat) return '<div id="blocoChat"></div>';
    var mapas = {};
    lerPlanilhaToda();
    S.dados.registros.concat(S.plan.regs || []).forEach(function (r) { if (!r.excluido && r.mapa) mapas[r.mapa] = 1; });
    var abertos = S.chat.itens.filter(function (p) { return p.status === 'PENDENTE'; });
    var semLinha = abertos.filter(function (p) { return !mapas[String(p.mapa || '').replace(/\D/g, '')]; });
    var ed = perfil() === 'ADMIN' || perfil() === 'GESTOR';
    var antes = S.gavetaId; S.gavetaId = null;
    var h = '<div class="bloco" id="blocoChat" style="margin-top:16px"><h3>💬 Pedidos do chat — ' + abertos.length + ' pendente(s)' +
      (S.chat.exemplo ? ' <small style="font-weight:400">(exemplos do modo demonstração)</small>' : '') + '</h3>' +
      '<p style="font-size:13px;color:#555">Os pedidos de mapas que já estão na rotina aparecem na própria linha (OBS com 💬). Abaixo ficam os que <b>não têm linha</b> na rotina ainda.</p>' +
      (semLinha.length ? semLinha.map(function (p) { return cartaoPedido(p, ed); }).join('') : '<p>Nenhum pedido pendente sem linha. ✅</p>') + '</div>';
    S.gavetaId = antes;
    return h;
  }

  function telaPainel() {
    var regs = registrosDoPeriodo();
    var com = regs.filter(temErroR).length;
    var ok = regs.filter(function (r) { return r.promax === 'OK'; }).length;
    function n(f) { return regs.filter(f).length; }
    var porDia = {};
    regs.forEach(function (r) {
      var d = porDia[r.data] = porDia[r.data] || { mapas: 0, MANUAL: 0, ONLINE: 0, AMBOS: 0, erro: 0, ok: 0 };
      d.mapas++; d[r.origem]++; if (temErroR(r)) d.erro++; if (r.promax === 'OK') d.ok++;
    });
    var tipos = {};
    regs.forEach(function (r) {
      var vistos = {};
      alertas(r).forEach(function (a) { if (a.nivel === 'erro' && !vistos[a.tipo]) { vistos[a.tipo] = 1; tipos[a.tipo] = (tipos[a.tipo] || 0) + 1; } });
    });
    var maxT = Math.max.apply(null, [1].concat(Object.keys(tipos).map(function (k) { return tipos[k]; })));
    var mots = {}, ajs = {};
    regs.forEach(function (r) {
      R.equipe(r).forEach(function (p) {
        var alvo = p.slot.indexOf('mot') === 0 ? mots : ajs;
        var k = (p.cod != null ? p.cod : '') + '|' + p.nome;
        var x = alvo[k] = alvo[k] || { cod: p.cod, nome: p.nome, mapas: 0, dias: {}, erro: 0 };
        x.mapas++; x.dias[r.data] = 1; if (temErroR(r)) x.erro++;
      });
    });
    function ranking(obj) {
      return Object.keys(obj).map(function (k) { return obj[k]; }).sort(function (a, b) { return b.mapas - a.mapas || (a.nome < b.nome ? -1 : 1); });
    }
    var rm = ranking(mots), ra = ranking(ajs);
    function tabelaRank(lista, titulo) {
      return '<div class="bloco"><h3>' + titulo + ' (' + lista.length + ')</h3><div class="tabela-wrap" style="max-height:360px"><table class="lista"><tr><th>Cód.</th><th>Nome</th><th>Mapas</th><th>Dias</th><th>Com divergência</th></tr>' +
        lista.map(function (x) {
          return '<tr class="clicavel" data-buscar="' + esc(x.nome) + '"><td class="cod">' + esc(x.cod == null ? '' : x.cod) + '</td><td>' + esc(x.nome) + '</td><td>' + x.mapas + '</td><td>' + Object.keys(x.dias).length + '</td><td' + (x.erro ? ' style="color:#e02424;font-weight:700"' : '') + '>' + x.erro + '</td></tr>';
        }).join('') + '</table></div></div>';
    }
    var datas = Object.keys(porDia).sort();
    $('#conteudo').innerHTML = '<div class="pagina">' +
      '<div class="ferr-simples"><h2 style="margin:0;font-size:18px">Painel — ' + R.nomeCompetencia(S.comp) + '</h2>' +
      '<button class="btn" id="expPainel">' + icone('baixar') + 'Exportar Excel</button></div>' +
      '<div class="cartoes">' +
      '<div class="cartao"><span>Mapas no período</span><b>' + num(regs.length) + '</b></div>' +
      '<div class="cartao"><span>Manual</span><b>' + n(function (r) { return r.origem === 'MANUAL'; }) + '</b></div>' +
      '<div class="cartao"><span>Online</span><b>' + n(function (r) { return r.origem === 'ONLINE'; }) + '</b></div>' +
      '<div class="cartao"><span>Manual + Online</span><b>' + n(function (r) { return r.origem === 'AMBOS'; }) + '</b></div>' +
      '<div class="cartao erro"><span>Linhas com divergência</span><b>' + com + '</b></div>' +
      '<div class="cartao ok"><span>PROMAX OK</span><b>' + (regs.length ? Math.round(ok * 100 / regs.length) : 0) + '%</b></div>' +
      '<div class="cartao"><span>PROMAX pendente</span><b>' + (regs.length - ok) + '</b></div>' +
      '</div>' +
      '<div class="duas-colunas">' +
      '<div class="bloco"><h3>Divergências por tipo</h3>' + (Object.keys(tipos).length ? Object.keys(tipos).sort(function (a, b) { return tipos[b] - tipos[a]; }).map(function (k) {
        return '<div class="barra-h" data-tipo="' + k + '"><span>' + esc(R.NOMES_ALERTA[k] || k) + '</span><span class="trilho"><i style="width:' + Math.round(tipos[k] * 100 / maxT) + '%"></i></span><b>' + tipos[k] + '</b></div>';
      }).join('') : '<p>Nenhuma divergência. 🎉</p>') + '<p style="font-size:12px;color:#555">Clique num tipo para ver as linhas.</p></div>' +
      '<div class="bloco"><h3>Por dia</h3><div class="tabela-wrap" style="max-height:320px"><table class="lista"><tr><th>Data</th><th>Mapas</th><th>Manual</th><th>Online</th><th>Ambos</th><th>Diverg.</th><th>PROMAX OK</th></tr>' +
      datas.map(function (d) {
        var x = porDia[d];
        return '<tr class="clicavel" data-dia="' + d + '"><td>' + R.dataBR(d) + '</td><td>' + x.mapas + '</td><td>' + x.MANUAL + '</td><td>' + x.ONLINE + '</td><td>' + x.AMBOS + '</td><td' + (x.erro ? ' style="color:#e02424;font-weight:700"' : '') + '>' + x.erro + '</td><td>' + x.ok + '/' + x.mapas + '</td></tr>';
      }).join('') + '</table></div></div>' +
      '</div>' + blocoChatPainel() +
      '<div class="duas-colunas" style="margin-top:16px">' + tabelaRank(rm, 'Mapas por motorista') + tabelaRank(ra, 'Mapas por ajudante') + '</div></div>';
    ligarPedidos($('#blocoChat'), null);
    $$('[data-tipo]').forEach(function (b) { b.addEventListener('click', function () { S.tipoAlerta = b.dataset.tipo; S.aba = ''; S.soErro = false; irPara('rotina'); }); });
    $$('[data-dia]').forEach(function (b) { b.addEventListener('click', function () { S.aba = b.dataset.dia; irPara('rotina'); }); });
    $$('[data-buscar]').forEach(function (b) { b.addEventListener('click', function () { S.busca = b.dataset.buscar; S.aba = ''; irPara('rotina'); }); });
    $('#expPainel').addEventListener('click', function () {
      exportar('Painel ' + R.nomeCompetencia(S.comp).replace('/', '-') + '.xlsx', [
        { nome: 'Por dia', cabecalho: ['DATA', 'MAPAS', 'MANUAL', 'ONLINE', 'MANUAL+ONLINE', 'COM DIVERGÊNCIA', 'PROMAX OK'], linhas: datas.map(function (d) { var x = porDia[d]; return [R.dataBR(d), x.mapas, x.MANUAL, x.ONLINE, x.AMBOS, x.erro, x.ok]; }) },
        { nome: 'Motoristas', cabecalho: ['CÓD', 'NOME', 'MAPAS', 'DIAS', 'COM DIVERGÊNCIA'], linhas: rm.map(function (x) { return [x.cod, x.nome, x.mapas, Object.keys(x.dias).length, x.erro]; }) },
        { nome: 'Ajudantes', cabecalho: ['CÓD', 'NOME', 'MAPAS', 'DIAS', 'COM DIVERGÊNCIA'], linhas: ra.map(function (x) { return [x.cod, x.nome, x.mapas, Object.keys(x.dias).length, x.erro]; }) },
        { nome: 'Divergências por tipo', cabecalho: ['TIPO', 'LINHAS'], linhas: Object.keys(tipos).map(function (k) { return [R.NOMES_ALERTA[k] || k, tipos[k]]; }) }
      ]);
    });
  }

  // =====================================================================
  // XADREZ (equipes do mês alinhadas pelo supervisor)
  // =====================================================================
  // abas da página: as equipes do mês e a lista de códigos das placas
  function abasXadrez() {
    return '<div class="abas-planilha" style="margin-bottom:12px">' + [['equipes', 'Equipes do mês'], ['placas', 'Códigos das placas']].map(function (a) {
      return '<button data-xaba="' + a[0] + '"' + ((S.xAba || 'equipes') === a[0] ? ' class="ativo"' : '') + '>' + a[1] + '</button>';
    }).join('') + '</div>';
  }
  function ligarAbasXadrez() { $$('[data-xaba]').forEach(function (b) { b.addEventListener('click', function () { S.xAba = b.dataset.xaba; telaXadrez(); }); }); }
  // quantas letras ou números mudam entre duas placas do mesmo tamanho
  function difPlaca(a, b) { var n = 0; if (a.length !== b.length) return 9; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; }
  // placa certa provável: a das bases para o mesmo mapa; senão a do Xadrez do motorista; senão a única parecida no cadastro
  function sugerirPlaca(r) {
    var P = placas(), b = LC.buscar(lancIndice(), r.mapa), x = LC.equipe(S.dados.xadrez, r.mot_cod, r.data), px = x ? R.normPlaca(x.placa) : '';
    if (b && b.placa && P[b.placa]) return { placa: b.placa, de: 'bases do Promax' };
    if (P[px] && difPlaca(px, r.placa) <= 3) return { placa: px, de: 'Xadrez do motorista' };
    var l = Object.keys(P).filter(function (p) { return difPlaca(p, r.placa) === 1; });
    return l.length === 1 ? { placa: l[0], de: 'mais parecida no cadastro' } : null;
  }
  function telaPlacas() {
    var P = placas(), regs = registrosDoPeriodo(), usos = {}, equipes = {};
    regs.forEach(function (r) { var p = R.normPlaca(r.placa); if (p) usos[p] = (usos[p] || 0) + 1; });
    S.dados.xadrez.forEach(function (x) { if (x.mes === S.comp) { var p = R.normPlaca(x.placa); (equipes[p] = equipes[p] || []).push(x); } });
    var lista = Object.keys(P).sort(function (a, b) { return Number(P[a]) - Number(P[b]); });
    var erradas = lista.length ? regs.filter(function (r) { return r.placa && !P[R.normPlaca(r.placa)]; }).sort(function (a, b) { return a.data < b.data ? -1 : 1; }) : [];
    $('#conteudo').innerHTML = '<div class="pagina">' + abasXadrez() +
      '<div class="ferr-simples"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h2 style="margin:0;font-size:18px">Códigos das placas</h2>' +
      '<label class="f-caixa busca" style="min-width:280px">' + icone('lupa') + '<input id="plBusca" placeholder="Código, placa, motorista ou cidade…" value="' + esc(S.plBusca || '') + '"></label>' +
      '<span style="font-size:13px;color:#555" id="plInfo"></span></div><div class="acoes"><button class="btn" id="plExp">' + icone('baixar') + 'Exportar Excel</button></div></div>' +
      (erradas.length ? '<div class="bloco" style="margin-bottom:14px"><h3>Placas da ROTINA que não estão no cadastro: ' + erradas.length + '</h3><div class="tabela-wrap"><table class="lista" id="plErradas"><tr><th>Data</th><th>Mapa</th><th>Motorista</th><th>Placa na ROTINA</th><th>Placa provável</th><th></th></tr>' +
        erradas.map(function (r, i) {
          var s = sugerirPlaca(r);
          return '<tr><td>' + R.dataBR(r.data) + '</td><td><b>' + esc(r.mapa) + '</b></td><td>' + esc(r.mot_nome) + '</td><td><b style="color:var(--vermelho)">' + esc(r.placa) + '</b></td><td>' + (s ? '<b>' + esc(s.placa) + '</b>' + seloPlaca(s.placa) + ' <small>(' + s.de + ')</small>' : '—') + '</td><td>' +
            (podeEditar(r.data) ? '<button class="btn pequeno" data-corrigir="' + i + '">Corrigir</button>' : '') + '</td></tr>';
        }).join('') + '</table></div><p class="conf-ajuda">Corrija também na planilha da ROTINA. Senão, a placa errada volta quando ela for importada de novo.</p></div>' : '') +
      (lista.length ? '<div class="tabela-wrap"><table class="lista" id="plLista"><tr><th>Código</th><th>Placa</th><th>Motorista no Xadrez</th><th>Cidade</th><th>Mapas em ' + R.nomeCompetencia(S.comp) + '</th></tr>' + lista.map(function (p) {
        var e = equipes[p] || [];
        return '<tr data-pl="' + esc(p) + '"><td class="cod">' + esc(P[p]) + '</td><td><b>' + esc(p) + '</b></td><td>' + (e.map(function (x) { return esc([x.mot_cod, x.mot_nome].filter(Boolean).join(' ')); }).join('<br>') || '—') + '</td><td>' + (e.map(function (x) { return esc(x.cidade); }).join('<br>') || '—') + '</td><td>' + (usos[p] || 0) + '</td></tr>';
      }).join('') + '</table></div>' : '<p>' + (!S.conf || S.conf.carregando ? 'Lendo os códigos das placas…' : 'Nenhum código de placa. Importe a planilha 01.20.07 em Conferência, no botão Importar arquivos.') + '</p>') + '</div>';
    ligarAbasXadrez();
    function filtrar() {
      var t = R.norm(S.plBusca || ''), num = /^\d{1,4}$/.test(t), n = 0;
      $$('#plLista tr[data-pl]').forEach(function (tr) {
        var ok = !t || (num ? Number(P[tr.dataset.pl]) === Number(t) : t.split(' ').every(function (x) { return R.norm(tr.textContent).indexOf(x) >= 0; }));
        tr.hidden = !ok; if (ok) n++;
      });
      $('#plInfo').textContent = (t ? n + ' de ' : '') + lista.length + ' placas';
    }
    $('#plBusca').addEventListener('input', function () { S.plBusca = this.value; filtrar(); });
    filtrar();
    $$('[data-corrigir]').forEach(function (b) { b.addEventListener('click', function () { var r = erradas[+b.dataset.corrigir], s = sugerirPlaca(r); trocarPlaca(r, s && s.placa); }); });
    $('#plExp').addEventListener('click', function () {
      exportar('Codigos das placas.xlsx', [{ nome: 'PLACAS', cabecalho: ['CÓDIGO', 'PLACA', 'MOTORISTA NO XADREZ', 'CIDADE', 'MAPAS NO MÊS'], linhas: lista.map(function (p) {
        var e = equipes[p] || [];
        return [P[p], p, e.map(function (x) { return x.mot_nome; }).join(', '), e.map(function (x) { return x.cidade; }).join(', '), usos[p] || 0];
      }) }]);
    });
  }
  function telaXadrez() {
    if (S.xAba === 'placas') { telaPlacas(); return; }
    if (S.xOrg) { telaOrganizar(); return; }
    var meses = {};
    S.dados.xadrez.forEach(function (x) { meses[x.mes] = 1; });
    meses[S.comp] = 1; meses[compMais(S.comp, 1)] = 1; meses[R.hojeISO().slice(0, 7)] = 1; if (S.xadrezMes) meses[S.xadrezMes] = 1;
    if (!S.xadrezMes) S.xadrezMes = S.dados.xadrez.some(function (x) { return x.mes === S.comp; }) ? S.comp : (Object.keys(meses).sort().reverse()[0]);
    var mes = S.xadrezMes, ed = perfil() === 'ADMIN' || perfil() === 'GESTOR';
    var linhas = S.dados.xadrez.filter(function (x) { return x.mes === mes; });
    var regsMes = S.dados.registros.filter(function (r) { return !r.excluido && String(r.data).slice(0, 7) === mes; });
    var tem3 = linhas.some(function (x) { return x.aj3_cod != null || x.aj3_nome; });
    // mês sem equipes: parte da cópia do anterior mais próximo (ou do que houver)
    var comEq = S.dados.xadrez.map(function (x) { return x.mes; }).filter(function (m, i, l) { return l.indexOf(m) === i; }).sort(), modelo = comEq.filter(function (m) { return m < mes; }).pop() || comEq[0];
    $('#conteudo').innerHTML = '<div class="pagina">' + abasXadrez() +
      '<div class="ferr-simples"><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h2 style="margin:0;font-size:18px">Xadrez</h2>' +
      '<select id="selMesX" class="btn">' + Object.keys(meses).sort().reverse().map(function (m) { return '<option value="' + m + '"' + (m === mes ? ' selected' : '') + '>' + R.nomeCompetencia(m) + '</option>'; }).join('') + '</select>' +
      '<label class="f-caixa busca" style="min-width:280px">' + icone('lupa') + '<input id="xBusca" placeholder="Código da placa, placa, motorista, ajudante ou cidade…" value="' + esc(S.xBusca || '') + '"></label>' +
      '<span style="font-size:13px;color:#555" id="xInfo">' + linhas.length + ' equipes</span></div>' +
      '<div class="acoes">' + (ed ? '<button class="btn" id="xNova">+ Equipe</button>' + (linhas.length ? '<button class="btn principal" id="xOrganizar">Quadro de equipes</button>' : '') + '<button class="btn" id="xImport">' + icone('subir') + 'Importar Xadrez</button>' : '') +
      '<button class="btn" id="xExp">' + icone('baixar') + 'Exportar Excel</button></div></div>' +
      '<div class="tabela-wrap"><table class="lista"><tr><th>Cidade</th><th>Cód. placa</th><th>Placa</th><th>Situação</th><th>Cód.</th><th>Motorista</th><th>Cód.</th><th>Ajudante 1</th><th>Cód.</th><th>Ajudante 2</th>' + (tem3 ? '<th>Cód.</th><th>Ajudante 3</th>' : '') + '<th>Puxador</th><th>Prazo</th><th>Mapas no mês</th><th>Fora do Xadrez</th></tr>' +
      linhas.map(function (x, i) {
        var dele = regsMes.filter(function (r) { return r.mot_cod != null && r.mot_cod === x.mot_cod; });
        var fora = dele.filter(function (r) { return alertas(r).some(function (a) { return a.tipo === 'FORA_XADREZ'; }); }).length;
        return '<tr class="clicavel" data-ix="' + i + '"><td>' + esc(x.cidade) + '</td><td class="cod">' + esc(codPlaca(x.placa)) + '</td><td>' + esc(x.placa) + '</td><td>' + esc(x.situacao) + '</td>' +
          '<td class="cod">' + esc(x.mot_cod == null ? '' : x.mot_cod) + '</td><td>' + esc(x.mot_nome) + '</td>' +
          '<td class="cod">' + esc(x.aj1_cod == null ? '' : x.aj1_cod) + '</td><td>' + esc(x.aj1_nome) + '</td>' +
          '<td class="cod">' + esc(x.aj2_cod == null ? '' : x.aj2_cod) + '</td><td>' + esc(x.aj2_nome) + '</td>' + (tem3 ? '<td class="cod">' + esc(x.aj3_cod == null ? '' : x.aj3_cod) + '</td><td>' + esc(x.aj3_nome) + '</td>' : '') +
          '<td>' + esc(x.puxador) + '</td><td>' + esc(x.prazo) + '</td><td>' + dele.length + '</td><td' + (fora ? ' style="color:#b45f06;font-weight:700"' : '') + '>' + fora + '</td></tr>';
      }).join('') + '</table></div>' +
      (linhas.length ? '' : '<p>Nenhuma equipe neste mês. ' + (ed ? 'Comece com uma cópia, importe o Xadrez ou inclua as equipes.' : '') + '</p>' + (ed && modelo ? '<button class="btn principal" id="xCopiar">Copiar as equipes de ' + esc(R.nomeCompetencia(modelo)) + '</button>' : '')) + '</div>';
    ligarAbasXadrez();
    $('#selMesX').addEventListener('change', function () { S.xadrezMes = this.value; telaXadrez(); });
    function filtrarX() {
      var t = R.norm(S.xBusca || ''), n = 0;
      $$('.lista tr[data-ix]').forEach(function (tr) {
        var x = linhas[+tr.dataset.ix];
        var txt = R.norm([x.cidade, x.placa, x.situacao, x.mot_cod, x.mot_nome, x.aj1_cod, x.aj1_nome, x.aj2_cod, x.aj2_nome, x.aj3_cod, x.aj3_nome, x.puxador].join(' '));
        var codOk = /^\d+$/.test(t) && [x.mot_cod, x.aj1_cod, x.aj2_cod, x.aj3_cod, codPlaca(x.placa) || null].some(function (c) { return c != null && Number(c) === Number(t); });
        var ok = !t || codOk || (!/^\d+$/.test(t) && t.split(' ').every(function (p) { return txt.indexOf(p) >= 0; })) || (/^\d+$/.test(t) && t.length > 4 && txt.indexOf(t) >= 0);
        tr.hidden = !ok; if (ok) n++;
        tr.classList.toggle('achado', !!t && ok);
        tr.classList.toggle('achou-placa', /^\d+$/.test(t) && Number(codPlaca(x.placa)) === Number(t));
      });
      $('#xInfo').textContent = t ? n + ' de ' + linhas.length + ' equipes' : linhas.length + ' equipes';
    }
    $('#xBusca').addEventListener('input', function () { S.xBusca = this.value; filtrarX(); });
    filtrarX();
    if (ed) {
      $('#xNova').addEventListener('click', function () { formXadrez(null, mes, linhas); });
      if ($('#xOrganizar')) $('#xOrganizar').addEventListener('click', function () { abrirOrganizar(mes); });
      if ($('#xCopiar')) $('#xCopiar').addEventListener('click', function () { abrirOrganizar(mes, modelo); });
      $('#xImport').addEventListener('click', abrirImportar);
      $$('[data-ix]').forEach(function (tr) { tr.addEventListener('click', function () { formXadrez(linhas[+tr.dataset.ix], mes, linhas); }); });
    }
    $('#xExp').addEventListener('click', function () {
      exportar('Xadrez ' + mes + '.xlsx', [{ nome: 'XADREZ ' + mes, cabecalho: ['CIDADE', 'PLACA', 'SITUAÇÃO', 'CÓD', 'MOTORISTA', 'CÓD', 'AJUDANTE 1', 'CÓD', 'AJUDANTE 2', 'PUXADOR', 'PRAZO', 'CÓD. PLACA', 'CÓD', 'AJUDANTE 3'],
        linhas: linhas.map(function (x) { return [x.cidade, x.placa, x.situacao, x.mot_cod, x.mot_nome, x.aj1_cod, x.aj1_nome, x.aj2_cod, x.aj2_nome, x.puxador, x.prazo, codPlaca(x.placa), x.aj3_cod, x.aj3_nome]; }) }]);
    });
  }
  // ---------- organizar as equipes: rascunho do mês, nada muda até Salvar ----------
  // resumo do Xadrez do mês, igual ao do servidor (xadrezAssinatura): diz se outra pessoa mudou no meio
  function assinaXadrez(l) {
    return l.map(function (x) {
      return [x.cidade, x.placa, x.situacao].concat(['mot', 'aj1', 'aj2', 'aj3'].map(function (k) { return x[k + '_cod'] != null && x[k + '_cod'] !== '' ? Number(x[k + '_cod']) : x[k + '_nome'] ? '?' : ''; }), [x.puxador, x.prazo])
        .map(function (v) { return String(v == null ? '' : v).trim(); }).join('|');
    }).join('\n');
  }
  function xadrezDoMes(mes) { return S.dados.xadrez.filter(function (x) { return x.mes === mes; }); }
  function gravarXadrez(mes, nova, base) {
    return Api.salvarXadrez(mes, nova, base).then(function () {
      S.dados.xadrez = S.dados.xadrez.filter(function (y) { return y.mes !== mes; }).concat(nova);
      S.recarregar = true; recalcular();
    });
  }
  function orgMudou() { return !!S.xOrg && assinaXadrez(S.xOrg.linhas) !== S.xOrg.inicio; }
  window.addEventListener('beforeunload', function (ev) { if (orgMudou()) { ev.preventDefault(); ev.returnValue = ''; } });
  function abrirOrganizar(mes, deMes) {
    var base = xadrezDoMes(mes), l = (deMes ? xadrezDoMes(deMes) : base).map(function (x) { return Object.assign(copia(x), { mes: mes }); });
    S.xOrg = { mes: mes, de: deMes || '', base: assinaXadrez(base), inicio: assinaXadrez(base), linhas: l, hist: [], sel: null, busca: '', buscaSem: '' };
    telaOrganizar();
  }
  // quem está sem equipe: rodou nos últimos 45 dias ou estava no Xadrez, e não está em nenhuma equipe do rascunho
  function semEquipe(O) {
    var tem = {}, fora = {}, lim = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
    function tipo(k) { return k.indexOf('mot') === 0 ? 'mot' : 'aj'; }
    O.linhas.forEach(function (x) { tem['placa' + R.normPlaca(x.placa)] = 1; ['mot', 'aj1', 'aj2', 'aj3'].forEach(function (k) { if (x[k + '_cod'] != null) tem[tipo(k) + x[k + '_cod']] = 1; }); });
    function porPlaca(v, xad) { v = R.normPlaca(v || ''); if (!v || tem['placa' + v]) return; var p = fora['placa' + v] = fora['placa' + v] || { t: 'placa', cod: v, nome: v, mapas: 0, xad: false }; if (xad) p.xad = true; else p.mapas++; }
    function por(t, cod, nome, xad) {
      if (cod == null || cod === '' || tem[t + cod]) return;
      var c = R.porCodigo(S.cad, Number(cod), t === 'mot' ? 'MOT' : 'AJ'); if (!c || /inativ|demit|deslig/i.test(c.status || '')) return;
      var p = fora[t + cod] = fora[t + cod] || { t: t, cod: Number(cod), nome: c.nome, mapas: 0, xad: false }; if (xad) p.xad = true; else p.mapas++;
    }
    S.dados.xadrez.forEach(function (x) { porPlaca(x.placa, true); ['mot', 'aj1', 'aj2', 'aj3'].forEach(function (k) { por(tipo(k), x[k + '_cod'], x[k + '_nome'], true); }); });
    var vistos = {};
    S.dados.registros.concat((S.plan && S.plan.regs) || []).forEach(function (r) {
      if (r.excluido || r.data < lim || vistos[r.id]) return; vistos[r.id] = 1; porPlaca(r.placa);
      ['mot', 'aj1', 'aj2', 'aj3', 'aj4'].forEach(function (k) { por(tipo(k), r[k + '_cod'], r[k + '_nome']); });
    });
    var t = R.norm(O.buscaSem);
    if (t) Object.keys(placas()).forEach(function (v) { if (!fora['placa' + v]) porPlaca(v, true); });
    if (t) S.cad.lista.forEach(function (c) { // procurando: vale qualquer pessoa ativa do cadastro
      var q = c.funcao === 'MOTORISTA' ? 'mot' : c.funcao === 'AJUDANTE' ? 'aj' : ''; if (q && !fora[q + c.cod]) { por(q, c.cod, c.nome, true); if (fora[q + c.cod]) fora[q + c.cod].xad = false; }
    });
    return Object.keys(fora).map(function (k) { return fora[k]; }).filter(function (p) { return !t || (/^\d+$/.test(t) ? Number(p.t === 'placa' ? codPlaca(p.cod) || NaN : p.cod) === Number(t) : R.norm(p.nome).indexOf(t) >= 0); })
      .sort(function (a, b) { return a.nome < b.nome ? -1 : 1; });
  }
  function telaOrganizar() {
    var O = S.xOrg, mesT = R.nomeCompetencia(O.mes), arrasta = null;
    $('#conteudo').innerHTML = '<div class="pagina xo">' + abasXadrez() +
      '<div class="ferr-simples"><div><h2 style="margin:0;font-size:18px">Quadro de equipes de ' + esc(mesT) + '</h2><p class="conf-ajuda">Cada cartão é uma equipe. Arraste a placa ou a pessoa para outro cartão, ou clique nela e depois no lugar novo. Em cima de alguém, os dois trocam. Também dá para digitar o código. Só este mês muda, e nada é gravado antes de <b>Salvar</b>.' + (O.de ? ' Começou como cópia de ' + esc(R.nomeCompetencia(O.de)) + '.' : '') + '</p></div>' +
      '<div class="acoes"><button class="btn" id="oDesfazer">Desfazer</button><button class="btn" id="oSair">Cancelar</button><button class="btn principal" id="oSalvar">Salvar</button></div></div>' +
      '<div class="xo-barra"><label class="f-caixa busca">' + icone('lupa') + '<input id="oBusca" placeholder="Achar código, placa, nome ou cidade…" value="' + esc(O.busca) + '"></label>' +
      '<button class="btn pequeno" id="oNova">+ Equipe</button><label>Ordenar por <select id="oOrdem"><option value="">minha ordem</option><option value="cidade">Cidade</option><option value="placa">Placa</option><option value="codigo">Código da placa</option><option value="motorista">Motorista</option></select></label><button class="btn pequeno" id="oModo"></button><span id="oInfo" aria-live="polite"></span></div>' +
      '<div class="xo-corpo"><div class="tabela-wrap"><table class="lista xo-tab"><thead><tr><th>Ordem</th><th>Cidade</th><th>Placa</th><th>Motorista</th><th>Ajudante 1</th><th>Ajudante 2</th><th>Ajudante 3</th><th>Situação</th><th></th></tr></thead><tbody></tbody></table></div>' +
      '<aside class="xo-sem"><h3>Sem equipe</h3><input id="oSemBusca" placeholder="Nome, código ou placa…" aria-label="Procurar pessoa ou placa sem equipe" value="' + esc(O.buscaSem) + '"><div id="oSem"></div></aside></div>' +
      '<datalist id="dlCidadesX">' + S.dados.xadrez.map(function (x) { return x.cidade; }).filter(function (c, i, l) { return c && l.indexOf(c) === i; }).sort().map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></div>';
    ligarAbasXadrez();
    var tb = $('.xo-tab tbody');
    function tipoDe(k) { return k === 'placa' ? 'placa' : k === 'mot' ? 'mot' : 'aj'; }
    function pega(i, k) { var x = O.linhas[i]; return k === 'placa' ? { placa: x.placa } : { cod: x[k + '_cod'] == null ? null : x[k + '_cod'], nome: x[k + '_nome'] || '' }; }
    function poe(i, k, v) { var x = O.linhas[i]; if (k === 'placa') x.placa = v.placa || ''; else { x[k + '_cod'] = v.cod == null ? null : v.cod; x[k + '_nome'] = v.nome || ''; } }
    function guarda() { O.hist.push(JSON.stringify(O.linhas)); if (O.hist.length > 60) O.hist.shift(); }
    function celula(i, k, rot) {
      var x = O.linhas[i], n = i + 1;
      return '<td class="xo-pes" data-cel="' + k + '" data-rot="' + rot.charAt(0).toUpperCase() + rot.slice(1) + '"><input class="xo-cod' + (k === 'placa' ? ' placa' : '') + '" data-of="' + k + '"' + (k === 'placa' ? ' maxlength="8"' : ' inputmode="numeric" maxlength="5"') + ' aria-label="' + (k === 'placa' ? 'Placa ou código da placa' : 'Código do ' + rot) + ', equipe ' + n + '">' +
        '<button type="button" class="xo-chip" draggable="true" data-chip="' + k + '"></button></td>';
    }
    function linhas() {
      tb.innerHTML = O.linhas.map(function (x, i) {
        return '<tr data-ol="' + i + '"><td class="xo-ord"><span class="xo-pega" draggable="true" title="Arraste para mudar a ordem" aria-hidden="true">⠿</span><input data-of="ordem" inputmode="numeric" maxlength="3" aria-label="Posição da equipe ' + (i + 1) + '"><button type="button" class="mini-btn" data-sobe aria-label="Subir a equipe ' + (i + 1) + '">↑</button><button type="button" class="mini-btn" data-desce aria-label="Descer a equipe ' + (i + 1) + '">↓</button></td>' +
          '<td><input class="xo-cidade" data-of="cidade" list="dlCidadesX" aria-label="Cidade da equipe ' + (i + 1) + '"></td>' + celula(i, 'placa', 'placa') + celula(i, 'mot', 'motorista') + celula(i, 'aj1', 'ajudante 1') + celula(i, 'aj2', 'ajudante 2') + celula(i, 'aj3', 'ajudante 3') +
          '<td><select data-of="situacao" aria-label="Situação da equipe ' + (i + 1) + '"><option value="OK">OK</option><option value="RESERVA">RESERVA</option></select></td><td><button type="button" class="mini-btn" data-tira aria-label="Tirar a equipe ' + (i + 1) + ' deste mês" title="Tirar a equipe deste mês">×</button></td></tr>';
      }).join('');
      pinta();
    }
    function repetidos() {
      var c = {}; O.linhas.forEach(function (x) { ['placa', 'mot', 'aj1', 'aj2', 'aj3'].forEach(function (k) { var v = k === 'placa' ? R.normPlaca(x.placa) : x[k + '_cod']; if (v != null && v !== '') { v = tipoDe(k) + v; c[v] = (c[v] || 0) + 1; } }); });
      return c;
    }
    // passa o rascunho para a tela sem refazer as linhas: quem está digitando não perde o campo
    function pinta() {
      var c = repetidos(), s = O.sel, t = R.norm(O.busca), num = /^\d+$/.test(t), vis = 0;
      $$('tr[data-ol]', tb).forEach(function (tr) {
        var i = +tr.dataset.ol, x = O.linhas[i], ac = document.activeElement;
        $$('[data-of]', tr).forEach(function (f) {
          var k = f.dataset.of; if (f === ac && f.dataset.mexeu) return;
          f.value = k === 'ordem' ? i + 1 : /^(mot|aj1|aj2|aj3)$/.test(k) ? (x[k + '_cod'] == null ? '' : x[k + '_cod']) : k === 'situacao' ? (x.situacao === 'RESERVA' ? 'RESERVA' : 'OK') : x[k] || '';
        });
        $$('[data-chip]', tr).forEach(function (b) {
          var k = b.dataset.chip, v = pega(i, k), chave = tipoDe(k) + (k === 'placa' ? R.normPlaca(v.placa || '') : v.cod), rep = c[chave] > 1;
          b.textContent = k === 'placa' ? (v.placa ? (codPlaca(v.placa) ? 'cód. ' + codPlaca(v.placa) : 'sem código') : 'sem placa') : v.nome || (v.cod != null ? 'cód. ' + v.cod : 'vazio');
          b.className = 'xo-chip' + (k === 'placa' ? ' placa' : '') + (k !== 'placa' && !v.nome && v.cod == null ? ' vazio' : '') + (rep ? ' rep' : '') + (s && s.i === i && s.k === k ? ' sel' : s && s.t === tipoDe(k) ? ' alvo' : '');
          b.title = rep ? (k === 'placa' ? 'Esta placa está em ' : 'Está em ') + c[chave] + ' equipes' : 'Clique e depois clique em outro para trocar';
        });
        var txt = R.norm([x.cidade, x.placa, x.mot_nome, x.aj1_nome, x.aj2_nome, x.aj3_nome].join(' '));
        var ok = !t || (num ? [x.mot_cod, x.aj1_cod, x.aj2_cod, x.aj3_cod, codPlaca(x.placa) || null].some(function (v) { return v != null && Number(v) === Number(t); }) : t.split(' ').every(function (p) { return txt.indexOf(p) >= 0; }));
        tr.hidden = !ok; if (ok) vis++;
      });
      var nr = Object.keys(c).filter(function (k) { return c[k] > 1; }).length, mudou = orgMudou();
      $('#oInfo').innerHTML = '<b>' + (t ? vis + ' de ' : '') + O.linhas.length + '</b> equipes' + (nr ? ' · <span class="conf-erro-txt">' + nr + (nr === 1 ? ' repetido' : ' repetidos') + ' em mais de uma equipe (em vermelho)</span>' : '') + (mudou ? ' · <b>alterações não salvas</b>' : '');
      $('#oSalvar').disabled = !mudou || O.gravando; $('#oSalvar').textContent = O.gravando ? 'Salvando…' : 'Salvar'; $('#oDesfazer').disabled = !O.hist.length || O.gravando;
      var sem = semEquipe(O);
      if (s && s.i >= 0) O.aba = s.t;
      var gs = [['mot', 'Motoristas'], ['aj', 'Ajudantes'], ['placa', 'Placas']];
      $('#oSem').innerHTML = (O.buscaSem ? '' : '<div class="xo-abas">' + gs.map(function (g) { return '<button type="button" data-sab="' + g[0] + '"' + ((O.aba || 'mot') === g[0] ? ' class="ativo" aria-pressed="true"' : '') + '>' + g[1] + '</button>'; }).join('') + '</div>') +
        gs.filter(function (g) { return O.buscaSem || g[0] === (O.aba || 'mot'); }).map(function (g) {
        var l = sem.filter(function (p) { return p.t === g[0]; }), corte = l.slice(0, 80);
        return '<h4>' + g[1] + ' (' + l.length + ')</h4>' + (corte.map(function (p) {
          return '<button type="button" class="xo-chip' + (s && s.i === -1 && s.t === p.t && s.cod === p.cod ? ' sel' : '') + '" draggable="true" data-sem="' + p.t + '|' + p.cod + '"><b>' + (p.t === 'placa' ? esc(p.cod) : p.cod) + '</b> ' + (p.t === 'placa' ? (codPlaca(p.cod) ? 'cód. ' + codPlaca(p.cod) : '') : esc(p.nome)) + (p.mapas ? '<small>' + p.mapas + (p.mapas === 1 ? ' mapa' : ' mapas') + ' em 45 dias</small>' : '') + '</button>'; }).join('') || '<p class="conf-ajuda">' + (O.buscaSem ? 'Ninguém com essa busca.' : 'Ninguém.') + '</p>') + (l.length > 80 ? '<p class="conf-ajuda">Mais ' + (l.length - 80) + '. Use a busca.</p>' : '');
      }).join('') + (s && s.i >= 0 ? '<button type="button" class="btn pequeno" id="oSolta">Deixar sem equipe</button>' : '');
      if ($('#oSolta')) $('#oSolta').addEventListener('click', function () { solta(O.sel); });
    }
    function nomeSem(cod, t) { var c = R.porCodigo(S.cad, cod, t === 'mot' ? 'MOT' : 'AJ'); return c ? c.nome : ''; }
    function troca(a, b) { // a: quem foi pego; b: lugar { i, k }
      O.sel = null; if (a.t !== tipoDe(b.k) || (a.i === b.i && a.k === b.k)) { pinta(); return; }
      guarda(); var la = a.i >= 0 ? pega(a.i, a.k) : a.t === 'placa' ? { placa: a.cod } : { cod: a.cod, nome: nomeSem(a.cod, a.t) }, lb = pega(b.i, b.k);
      poe(b.i, b.k, la); if (a.i >= 0) poe(a.i, a.k, lb);
      pinta();
    }
    function solta(a) { O.sel = null; if (!a || a.i < 0) { pinta(); return; } guarda(); poe(a.i, a.k, {}); pinta(); }
    // solto no cartão, fora de um lugar certo: placa e motorista trocam; ajudante vai para o primeiro lugar vazio
    function noCartao(a, i) {
      if (a.i === i) return; if (a.t !== 'aj') { troca(a, { i: i, k: a.t }); return; }
      var x = O.linhas[i], k = ['aj1', 'aj2', 'aj3'].filter(function (q) { return x[q + '_cod'] == null && !x[q + '_nome']; })[0];
      if (k) troca(a, { i: i, k: k }); else aviso('Esta equipe já tem 3 ajudantes. Solte em cima de quem vai sair.', 'erro');
    }
    function lerSem(b) { var q = b.dataset.sem.split('|'); return { i: -1, t: q[0], cod: q[0] === 'placa' ? q[1] : Number(q[1]) }; }
    function modo() { $('.xo-tab').classList.toggle('quadro', S.xModo !== 'lista'); $('#oModo').textContent = S.xModo === 'lista' ? 'Ver em quadro' : 'Ver em lista'; }
    function move(de, para) {
      para = Math.max(0, Math.min(O.linhas.length - 1, para)); if (de === para) { pinta(); return; }
      guarda(); O.sel = null; O.linhas.splice(para, 0, O.linhas.splice(de, 1)[0]); linhas();
      var tr = $('tr[data-ol="' + para + '"]', tb); if (tr) tr.classList.add('achado');
    }
    function vizinha(i, passo) { for (var j = i + passo; j >= 0 && j < O.linhas.length; j += passo) if (!$('tr[data-ol="' + j + '"]', tb).hidden) return j; return i; }
    function lugar(el) { var tr = el.closest('tr'), k = el.closest('[data-cel]').dataset.cel; return { i: +tr.dataset.ol, k: k, t: tipoDe(k) }; }
    tb.addEventListener('click', function (ev) {
      var b = ev.target.closest('button'), tr = ev.target.closest('tr'); if (!b || !tr) return;
      var i = +tr.dataset.ol;
      if (b.dataset.chip) { var l = lugar(b), s = O.sel; if (s && s.t === l.t) { troca(s, l); return; } O.sel = l; pinta(); return; }
      if ('sobe' in b.dataset || 'desce' in b.dataset) { var q = 'sobe' in b.dataset ? 'sobe' : 'desce', p = vizinha(i, q === 'sobe' ? -1 : 1); move(i, p); var f = $('tr[data-ol="' + p + '"] [data-' + q + ']', tb); if (f) f.focus(); return; }
      if ('tira' in b.dataset) { guarda(); O.sel = null; O.linhas.splice(i, 1); linhas(); }
    });
    tb.addEventListener('input', function (ev) { ev.target.dataset.mexeu = '1'; });
    tb.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.matches('input')) { ev.preventDefault(); ev.target.blur(); } });
    tb.addEventListener('change', function (ev) {
      var f = ev.target, k = f.dataset.of, i = +f.closest('tr').dataset.ol, x = O.linhas[i], v = f.value.trim(), n = v.replace(/\D/g, ''); delete f.dataset.mexeu;
      if (k === 'ordem') { if (n) { move(i, Number(n) - 1); return; } pinta(); return; }
      if (k === 'placa') { var lp = lerPlaca(v); if (/^\d{1,4}$/.test(lp)) { aviso('Não achei a placa do código ' + lp + '.', 'erro'); f.value = x.placa || ''; return; } guarda(); x.placa = lp; f.value = lp; }
      else if (k === 'cidade' || k === 'situacao') { guarda(); x[k] = v; }
      else {
        var c = n ? R.porCodigo(S.cad, Number(n), k === 'mot' ? 'MOT' : 'AJ') : null;
        if (n && !c) { aviso('Código ' + n + ' não está no cadastro de ' + (k === 'mot' ? 'motoristas' : 'ajudantes') + '.', 'erro'); f.value = x[k + '_cod'] == null ? '' : x[k + '_cod']; return; }
        guarda(); poe(i, k, c || {});
      }
      pinta();
    });
    // arrastar: pessoa ou placa sobre outra troca; o ⠿ muda a ordem da equipe
    var pag = $('.xo');
    pag.addEventListener('dragstart', function (ev) {
      var e = ev.target.closest('[data-chip],[data-sem],.xo-pega'); if (!e) return;
      if (e.dataset.sem) arrasta = lerSem(e); else arrasta = e.dataset.chip ? lugar(e) : { linha: +e.closest('tr').dataset.ol };
      ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', e.textContent);
    });
    function alvo(ev) {
      if (!arrasta) return null; var tr = ev.target.closest('tr[data-ol]');
      if (arrasta.linha != null) return tr;
      var cel = tr && ev.target.closest('[data-cel]'); if (cel && tipoDe(cel.dataset.cel) === arrasta.t) return cel; if (tr) return tr;
      return arrasta.i >= 0 ? ev.target.closest('.xo-sem') : null;
    }
    function limpaAlvo() { $$('.xo-sobre').forEach(function (e) { e.classList.remove('xo-sobre'); }); }
    pag.addEventListener('dragover', function (ev) { var a = alvo(ev); limpaAlvo(); if (a) { ev.preventDefault(); a.classList.add('xo-sobre'); } });
    pag.addEventListener('drop', function (ev) {
      var a = alvo(ev), q = arrasta; arrasta = null; limpaAlvo(); if (!a) return; ev.preventDefault();
      if (q.linha != null) move(q.linha, +a.dataset.ol); else if (a.classList.contains('xo-sem')) solta(q); else if (a.dataset.ol) noCartao(q, +a.dataset.ol); else troca(q, lugar(a));
    });
    pag.addEventListener('dragend', function () { arrasta = null; limpaAlvo(); });
    $('#oSem').addEventListener('click', function (ev) {
      var ab = ev.target.closest('[data-sab]'); if (ab) { O.aba = ab.dataset.sab; O.sel = null; pinta(); return; }
      var b = ev.target.closest('[data-sem]'); if (!b) return; var s = O.sel, n = lerSem(b);
      if (s && s.i >= 0 && s.t === n.t) { troca(n, s); return; }
      O.sel = s && s.i === -1 && s.cod === n.cod && s.t === n.t ? null : n; pinta();
    });
    $('#oModo').addEventListener('click', function () { S.xModo = S.xModo === 'lista' ? 'quadro' : 'lista'; modo(); }); modo();
    $('#oBusca').addEventListener('input', function () { O.busca = this.value; pinta(); });
    $('#oSemBusca').addEventListener('input', function () { O.buscaSem = this.value; pinta(); });
    $('#oOrdem').addEventListener('change', function () {
      var k = this.value; if (!k) return;
      function v(x) { return k === 'cidade' ? R.norm(x.cidade) + ' ' + x.placa : k === 'placa' ? String(x.placa) : k === 'codigo' ? ('0000' + (codPlaca(x.placa) || '9999')).slice(-4) : R.norm(x.mot_nome) || 'ZZZ'; }
      guarda(); O.sel = null; O.linhas = O.linhas.map(function (x, i) { return [v(x), i, x]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]; }).map(function (a) { return a[2]; });
      this.value = ''; linhas();
    });
    $('#oNova').addEventListener('click', function () {
      guarda(); O.sel = null; O.busca = ''; $('#oBusca').value = '';
      O.linhas.unshift({ mes: O.mes, cidade: '', placa: '', situacao: 'OK', mot_cod: null, mot_nome: '', aj1_cod: null, aj1_nome: '', aj2_cod: null, aj2_nome: '', aj3_cod: null, aj3_nome: '', puxador: '', prazo: '' });
      linhas(); $('[data-of="cidade"]', tb).focus();
    });
    $('#oDesfazer').addEventListener('click', function () { if (!O.hist.length) return; O.linhas = JSON.parse(O.hist.pop()); O.sel = null; linhas(); });
    $('#oSair').addEventListener('click', function () {
      function sai() { S.xOrg = null; telaXadrez(); }
      if (!orgMudou()) { sai(); return; }
      confirmar('Sair sem salvar? As mudanças feitas nas equipes de ' + mesT + ' serão perdidas.', 'Sair sem salvar').then(function (ok) { if (ok) sai(); });
    });
    $('#oSalvar').addEventListener('click', function () {
      if (O.gravando) return;
      var i = O.linhas.map(function (x) { return !x.placa; }).indexOf(true);
      if (i >= 0) { O.busca = ''; $('#oBusca').value = ''; pinta(); aviso('Falta a placa da equipe ' + (i + 1) + '.', 'erro'); $('tr[data-ol="' + i + '"] [data-of="placa"]', tb).focus(); return; }
      (function envia(base) {
        O.gravando = true; pinta(); var nova = O.linhas.map(copia), rep = repetidos(), nr = Object.keys(rep).filter(function (k) { return rep[k] > 1; }).length;
        gravarXadrez(O.mes, nova, base).then(function () {
          S.xOrg = null; S.xadrezMes = O.mes; if (S.tela === 'xadrez') telaXadrez();
          aviso('Equipes de ' + mesT + ' salvas.' + (nr ? ' Confira: ' + nr + ' em mais de uma equipe.' : ''), 'ok');
        }).catch(function (e) {
          O.gravando = false; if (S.xOrg === O && S.tela === 'xadrez' && $('#oSalvar')) pinta();
          if (!/mudou o Xadrez/.test(e.message)) { falhou(e); return; }
          confirmar(e.message + ' Se você gravar, vale a sua organização e a da outra pessoa é trocada.', 'Gravar a minha').then(function (ok) { if (ok) envia(null); });
        });
      })(O.base);
    });
    linhas();
  }
  function formXadrez(x0, mes, linhasMes) {
    var x = x0 ? copia(x0) : { mes: mes, cidade: '', placa: '', situacao: 'OK', mot_cod: null, mot_nome: '', aj1_cod: null, aj1_nome: '', aj2_cod: null, aj2_nome: '', aj3_cod: null, aj3_nome: '', puxador: '', prazo: '' };
    function cp(k, rot, lista) {
      return '<div class="campo c1 cod-campo"><label>Cód.</label><input data-x="' + k + '_cod" value="' + esc(x[k + '_cod'] == null ? '' : x[k + '_cod']) + '"></div>' +
        '<div class="campo c5"><label>' + rot + '</label><input data-x="' + k + '_nome" list="' + lista + '" value="' + esc(x[k + '_nome']) + '"></div>';
    }
    abrirModal((x0 ? 'Editar' : 'Nova') + ' equipe — ' + R.nomeCompetencia(mes),
      '<div id="errosForm"></div><div class="form-grade">' +
      '<div class="campo"><label>Cidade</label><input data-x="cidade" value="' + esc(x.cidade) + '"></div>' +
      '<div class="campo"><label>Placa *</label><input data-x="placa" value="' + esc(x.placa) + '"></div>' +
      '<div class="campo"><label>Situação</label><select data-x="situacao"><option>OK</option><option' + (x.situacao === 'RESERVA' ? ' selected' : '') + '>RESERVA</option></select></div>' +
      cp('mot', 'Motorista', 'dlMotoristas') + cp('aj1', 'Ajudante 1', 'dlAjudantes') + cp('aj2', 'Ajudante 2', 'dlAjudantes') + cp('aj3', 'Ajudante 3', 'dlAjudantes') +
      '<div class="campo c4"><label>Puxador</label><input data-x="puxador" list="dlPuxadores" value="' + esc(x.puxador) + '"></div>' +
      '<div class="campo"><label>Prazo</label><input data-x="prazo" value="' + esc(x.prazo) + '" placeholder="D+2"></div></div>',
      (x0 ? '<button class="btn perigo" id="xExcluir" style="margin-right:auto">Excluir</button>' : '') +
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="xSalvar">Salvar</button>');
    var corpo = $('#modalCorpo');
    ligarPlaca($('input[data-x="placa"]', corpo));
    $$('input[data-x$="_cod"]', corpo).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var k = inp.dataset.x.replace('_cod', ''), c = R.porCodigo(S.cad, Number(inp.value.replace(/\D/g, '')), k === 'mot' ? 'MOT' : 'AJ');
        if (c) $('input[data-x="' + k + '_nome"]', corpo).value = c.nome;
      });
    });
    $$('input[data-x$="_nome"]', corpo).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var k = inp.dataset.x.replace('_nome', ''), t = aplicarValor({}, { tipo: 'nome', slot: k }, inp.value);
        if (t[k + '_cod'] != null) { $('input[data-x="' + k + '_cod"]', corpo).value = t[k + '_cod']; inp.value = t[k + '_nome']; }
      });
    });
    function gravar(nova) {
      return gravarXadrez(mes, nova, assinaXadrez(linhasMes)).then(function () {
        fecharModal(); telaXadrez(); aviso('Xadrez salvo.', 'ok');
      }).catch(falhou);
    }
    $('#xSalvar').addEventListener('click', function () {
      $$('[data-x]', corpo).forEach(function (inp) {
        var k = inp.dataset.x, v = inp.value;
        x[k] = /_cod$/.test(k) ? (v.replace(/\D/g, '') ? Number(v.replace(/\D/g, '')) : null) : (k === 'placa' ? lerPlaca(v) : (/_nome$/.test(k) ? R.norm(v) : v.trim()));
      });
      if (!x.placa || /^\d{1,4}$/.test(x.placa)) { $('#errosForm').innerHTML = '<div class="erros-form">' + (x.placa ? 'Não achei a placa do código ' + esc(x.placa) + '.' : 'Informe a placa.') + '</div>'; return; }
      var nova = x0 ? linhasMes.map(function (y) { return y === x0 ? x : y; }) : linhasMes.concat([x]);
      gravar(nova);
    });
    if ($('#xExcluir')) $('#xExcluir').addEventListener('click', function () {
      confirmar('Excluir a equipe da placa ' + x0.placa + ' deste mês?', 'Excluir').then(function (ok) {
        if (ok) gravar(linhasMes.filter(function (y) { return y !== x0; }));
      });
    });
  }

  // =====================================================================
  // COLABORADORES
  // =====================================================================
  function telaColaboradores() {
    var ed = perfil() === 'ADMIN' || perfil() === 'GESTOR';
    var regs = registrosDoPeriodo(), cont = {};
    regs.forEach(function (r) {
      R.equipe(r).forEach(function (p) {
        if (p.cod == null) return;
        var f = p.slot.indexOf('mot') === 0 ? 'MOTORISTA' : 'AJUDANTE', a = p.nome && pessoaAtual({ cod: p.cod, nome: p.nome, funcao: f });
        if (a) { cont[a.funcao + '|' + a.cod] = (cont[a.funcao + '|' + a.cod] || 0) + 1; return; }
        cont[f + '|' + p.cod] = (cont[f + '|' + p.cod] || 0) + 1;
      });
    });
    // cadastro associado (o do RH) não tem linha própria: aparece junto do que vale na distribuição
    var lista = S.dados.colaboradores.filter(function (c) { return !principalDe(c); });
    function mapasDe(c) { return [c].concat(ligadosDe(c)).reduce(function (t, x) { return t + (cont[chaveColab(x)] || 0); }, 0); }
    var soInat = S.colabFuncao === 'INATIVO';
    lista = lista.filter(function (c) {
      if (inativo(c.status) || soInat) return soInat && inativo(c.status);
      var a = R.norm(c.funcao) === 'AJUDANTE' && pessoaAtual({ cod: c.cod, nome: c.nome, funcao: 'AJUDANTE' }); // virou motorista: fica só a linha de motorista
      return !a || a.funcao !== 'MOTORISTA';
    });
    if (S.colabFuncao && !soInat) lista = lista.filter(function (c) { return R.norm(c.funcao) === S.colabFuncao; });
    if (S.colabBusca) { var t = R.norm(S.colabBusca); lista = lista.filter(function (c) { return [c].concat(ligadosDe(c)).some(function (x) { return (x.cod + ' ' + R.norm(x.nome)).indexOf(t) >= 0; }); }); }
    lista.sort(function (a, b) {
      if (S.colabOrdem === 'cod') return a.cod - b.cod;
      if (S.colabOrdem === 'admissao') { var x = fichaDe(a).admissao || '9', y = fichaDe(b).admissao || '9'; if (x !== y) return x < y ? -1 : 1; }
      if (S.colabOrdem === 'mapas') return mapasDe(b) - mapasDe(a);
      return a.nome < b.nome ? -1 : 1;
    });
    var porPag = 50, pags = Math.max(1, Math.ceil(lista.length / porPag));
    if (S.colabPagina > pags) S.colabPagina = pags;
    var pag = lista.slice((S.colabPagina - 1) * porPag, S.colabPagina * porPag);
    $('#conteudo').innerHTML = '<div class="pagina">' +
      '<div class="ferr-simples"><div class="chips">' + [['', 'Todos'], ['MOTORISTA', 'Motoristas'], ['AJUDANTE', 'Ajudantes'], ['PUXADOR', 'Puxadores'], ['INATIVO', 'Inativos']].map(function (f) {
        return '<button class="chip' + (S.colabFuncao === f[0] ? ' ativo' : '') + '" data-f="' + f[0] + '">' + f[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="acoes"><label class="busca">' + icone('lupa') + '<input id="cBusca" placeholder="Código ou nome" value="' + esc(S.colabBusca) + '"></label>' +
      (ed ? '<button class="btn" id="cImport">' + icone('subir') + 'Importar Excel</button>' : '') +
      '<button class="btn" id="cExp">' + icone('baixar') + 'Exportar Excel</button></div></div>' + (ed ? htmlCadastroRapido() : '') +
      '<div class="tabela-wrap"><table class="lista"><tr><th data-o="cod">Cód.</th><th data-o="nome">Nome</th><th>Função</th><th>Situação</th>' + (ed ? '<th>CPF</th><th data-o="admissao">Admissão</th><th>Cidade</th>' : '') + '<th data-o="mapas">Mapas em ' + R.nomeCompetencia(S.comp) + '</th><th></th></tr>' +
      pag.map(function (c, i) {
        var lig = ligadosDe(c), comMapas = [c].concat(lig).filter(function (x) { return R.norm(x.funcao) !== 'PUXADOR'; })[0];
        return '<tr class="clicavel" data-k="' + esc(R.norm(c.funcao) + '|' + c.cod) + '" data-i="' + ((S.colabPagina - 1) * porPag + i) + '"><td class="cod">' + c.cod + '</td><td>' + esc(c.nome) + '</td><td>' + esc(c.funcao) + lig.map(function (x) { return '<small class="no-rh">No RH: ' + esc(R.norm(x.funcao).toLowerCase()) + (Number(x.cod) !== Number(c.cod) ? ' ' + x.cod : '') + '</small>'; }).join('') + '</td><td>' + esc(c.status) + '</td>' + (ed ? '<td class="cel-cpf" data-cel="cpf">' + celFicha(c, 'cpf') + '</td><td data-cel="admissao">' + celFicha(c, 'admissao') + '</td><td data-cel="cidade">' + celFicha(c, 'cidade') + '</td>' : '') + '<td>' + mapasDe(c) + '</td><td>' + (comMapas ? '<button class="btn pequeno" data-ind="' + R.norm(comMapas.funcao) + '|' + comMapas.cod + '">Ver mapas</button> ' : '') + (ed && parDe(c) ? '<button class="btn pequeno" data-assoc="' + ((S.colabPagina - 1) * porPag + i) + '">Associar</button>' : '') + '</td></tr>';
      }).join('') + '</table></div>' +
      '<div class="paginacao">' + lista.length + ' colaboradores · <button class="btn pequeno" id="cAnt"' + (S.colabPagina <= 1 ? ' disabled' : '') + '>‹</button> Página ' + S.colabPagina + ' de ' + pags + ' <button class="btn pequeno" id="cProx"' + (S.colabPagina >= pags ? ' disabled' : '') + '>›</button></div></div>';
    $$('[data-f]').forEach(function (b) { b.addEventListener('click', function () { S.colabFuncao = b.dataset.f; S.colabPagina = 1; telaColaboradores(); }); });
    $$('th[data-o]').forEach(function (b) { b.addEventListener('click', function () { S.colabOrdem = b.dataset.o; telaColaboradores(); }); });
    $$('[data-ind]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var x = b.dataset.ind.split('|'), c = S.dados.colaboradores.filter(function (k) { return R.norm(k.funcao) === x[0] && String(k.cod) === x[1]; })[0];
        S.ind = { termo: String(c.cod), pes: { cod: c.cod, nome: c.nome, funcao: x[0], status: c.status } }; irPara('individual');
      });
    });
    var cb = $('#cBusca');
    cb.addEventListener('input', function () { S.colabBusca = this.value; S.colabPagina = 1; telaColaboradores(); var n = $('#cBusca'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    $('#cAnt').addEventListener('click', function () { S.colabPagina--; telaColaboradores(); });
    $('#cProx').addEventListener('click', function () { S.colabPagina++; telaColaboradores(); });
    $('#cExp').addEventListener('click', function () {
      exportar('Colaboradores.xlsx', [{ nome: 'Colaboradores', cabecalho: ['CÓD', 'NOME', 'FUNÇÃO', 'SITUAÇÃO', 'MAPAS ' + S.comp, 'NO RH'], linhas: lista.map(function (c) { return [c.cod, c.nome, c.funcao, c.status, mapasDe(c), ligadosDe(c).map(function (x) { return x.funcao + ' ' + x.cod; }).join(', ')]; }) }]);
    });
    if (ed) {
      ligarCadastroRapido(); carregarFichas();
      $('#cImport').addEventListener('click', abrirImportarCadastro);
      $$('[data-assoc]').forEach(function (b) { b.addEventListener('click', function (ev) { ev.stopPropagation(); formAssociar(lista[+b.dataset.assoc]); }); });
      $$('tr[data-i]').forEach(function (tr) { tr.addEventListener('click', function () { formColaborador(lista[+tr.dataset.i]); }); });
    }
  }
  // a mesma pessoa em dois cadastros: vale o da distribuição (principal); o do RH guarda em "associado" a chave dele
  function chaveColab(c) { return R.norm(c.funcao) + '|' + Number(c.cod); }
  function principalDe(c) { return c.associado ? S.dados.colaboradores.filter(function (x) { return x !== c && chaveColab(x) === c.associado; })[0] || null : null; }
  function ligadosDe(c) { var k = chaveColab(c); return S.dados.colaboradores.filter(function (x) { return x.associado === k; }); }
  function manterAssociados(lista) { lista.forEach(function (c) { var a = acharColaborador(R.norm(c.funcao), c.cod); if (a && a.associado) c.associado = a.associado; }); }
  // outro cadastro, ainda solto, que parece ser da mesma pessoa
  function parDe(c) {
    return FUNCOES.map(function (f) { return f[0] === R.norm(c.funcao) ? null : mesmaEmOutraFuncao(c, f[0]); }).filter(function (x) { return x && !principalDe(x) && x.associado !== chaveColab(c); })[0] || null;
  }
  function nomeColab(c) { return c.cod + ' - ' + c.nome + ' (' + R.norm(c.funcao).toLowerCase() + ')'; }
  function formAssociar(c) {
    var ops = S.dados.colaboradores.filter(function (x) { return x !== c && !principalDe(x); }).sort(function (a, b) { return a.nome < b.nome ? -1 : 1; }), par = parDe(c);
    abrirModal('Associar dois cadastros',
      '<div id="errosForm"></div><p>Use quando a mesma pessoa tem dois cadastros. Ela passa a ter uma linha só, com a função que vale na distribuição. O outro cadastro fica guardado como o do RH.</p>' +
      '<div class="form-grade"><div class="campo c6"><label>Cadastro</label><input value="' + esc(nomeColab(c)) + '" disabled></div>' +
      '<div class="campo c6"><label>Associar com (digite o código ou o nome)</label><input id="asOutro" list="dlAssoc" autocomplete="off" value="' + (par ? esc(nomeColab(par)) : '') + '"></div></div>' +
      '<datalist id="dlAssoc">' + ops.map(function (x) { return '<option value="' + esc(nomeColab(x)) + '">'; }).join('') + '</datalist><div id="asVale"></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="asSalvar">Associar</button>');
    function outro() { var t = R.norm($('#asOutro').value); return ops.filter(function (x) { return R.norm(nomeColab(x)) === t; })[0] || null; }
    function ver() {
      var o = outro(); $('#asSalvar').disabled = !o; if (!o) { $('#asVale').innerHTML = ''; return; }
      var i = R.norm(o.funcao) === 'PUXADOR' && R.norm(c.funcao) !== 'PUXADOR' ? 1 : 0;
      $('#asVale').innerHTML = '<div class="ficha-tit">Qual vale na distribuição?</div><div class="funcoes">' + [c, o].map(function (x, n) {
        return '<div class="funcao"><label><input type="radio" name="asV" value="' + n + '"' + (n === i ? ' checked' : '') + '>' + esc(x.funcao) + ' ' + esc(x.cod) + ' - ' + esc(x.nome) + '</label></div>'; }).join('') + '</div>' +
        (R.nomesConferem(o.nome, c.nome) ? '' : '<p class="px-semcpf">Os nomes são diferentes. Confira se é a mesma pessoa.</p>');
    }
    $('#asOutro').addEventListener('input', ver); ver();
    $('#asSalvar').addEventListener('click', function () {
      var b = this, o = outro(); if (!o) return;
      var vale = $('[name=asV]:checked').value === '1' ? o : c, rh = vale === c ? o : c;
      b.disabled = true; b.textContent = 'Salvando…';
      gravarAssociacao(vale, rh, false).then(function () { fecharModal(); telaColaboradores(); aviso('Associados. Vale ' + vale.funcao.toLowerCase() + ' ' + vale.cod + '.', 'ok'); })
        .catch(function (e) { b.disabled = false; b.textContent = 'Associar'; $('#errosForm').innerHTML = '<div class="erros-form">' + esc(e.message) + '</div>'; });
    });
  }
  function gravarAssociacao(vale, rh, desfazer) {
    return Api.associarColaboradores({ funcao: R.norm(vale.funcao), cod: vale.cod }, { funcao: R.norm(rh.funcao), cod: rh.cod }, desfazer).then(function () {
      if (desfazer) rh.associado = '';
      else { ligadosDe(rh).forEach(function (x) { x.associado = chaveColab(vale); }); vale.associado = ''; rh.associado = chaveColab(vale); }
      S.fichas = null; S.recarregar = true;
    });
  }
  // CPF e admissão da lista: só para gestores e só na memória, nunca guardados no navegador
  function fichaDe(c) { return (S.fichas && S.fichas[R.norm(c.funcao) + '|' + Number(c.cod)]) || {}; }
  function cpfBR(v) { return /^\d{11}$/.test(v || '') ? v.slice(0, 3) + '.' + v.slice(3, 6) + '.' + v.slice(6, 9) + '-' + v.slice(9) : v || ''; }
  function celFicha(c, k) { if (!S.fichas) return '…'; var v = [c].concat(ligadosDe(c)).map(function (x) { return fichaDe(x)[k]; }).filter(Boolean)[0]; return esc(v ? (k === 'cpf' ? cpfBR(v) : k === 'admissao' ? R.dataBR(v) : v) : '—'); }
  function lerFichas() {
    return Api.fichasResumo().then(function (l) { var m = {}; l.forEach(function (f) { m[R.norm(f.funcao) + '|' + Number(f.cod)] = f; }); S.fichas = m; return l; });
  }
  function carregarFichas(denovo) {
    if (S.fichas && !denovo) return;
    lerFichas().then(function () {
      if (S.tela !== 'colaboradores') return;
      if (S.colabOrdem === 'admissao') { telaColaboradores(); return; }
      $$('tr[data-k]').forEach(function (tr) { var x = tr.dataset.k.split('|'), c = { funcao: x[0], cod: x[1] }; $$('[data-cel]', tr).forEach(function (td) { td.innerHTML = celFicha(c, td.dataset.cel); }); });
    }).catch(function (e) { $$('[data-cel]').forEach(function (td) { td.textContent = '—'; }); falhou(e); });
  }
  function acharColaborador(funcao, cod) {
    return S.dados.colaboradores.filter(function (x) { return R.norm(x.funcao) === funcao && Number(x.cod) === Number(cod); })[0];
  }
  // inclusão rápida: marca a função, código, nome e Enter; as funções ficam marcadas para o próximo
  var FUNCOES = [['MOTORISTA', 'Motorista'], ['AJUDANTE', 'Ajudante'], ['PUXADOR', 'Puxador']];
  function htmlCadastroRapido() {
    var f0 = S.cadFuncoes || [S.colabFuncao && S.colabFuncao !== 'INATIVO' ? S.colabFuncao : 'MOTORISTA'];
    return '<form class="cad-rapido" id="crForm" autocomplete="off"><div class="funcoes">' +
      FUNCOES.map(function (f) { var m = f0.indexOf(f[0]) >= 0; return '<div class="funcao' + (m ? ' marcada' : '') + '"><label><input type="checkbox" data-crf="' + f[0] + '"' + (m ? ' checked' : '') + '>' + f[1] + '</label></div>'; }).join('') + '</div>' +
      '<div class="campo"><label for="crCod">Código</label><input id="crCod" inputmode="numeric"></div>' +
      '<div class="campo"><label for="crNome">Nome</label><input id="crNome"></div>' +
      '<button class="btn principal" type="submit">Adicionar</button>' +
      '<div class="cad-rapido-info" id="crInfo">' + (S.cadUltimo ? esc(S.cadUltimo) : 'Marque a função (pode ser mais de uma), digite o código e o nome e aperte Enter. Para completar a ficha, clique na pessoa na lista.') + '</div></form>';
  }
  function ligarCadastroRapido() {
    function funcoes() { return $$('[data-crf]').filter(function (i) { return i.checked; }).map(function (i) { return i.dataset.crf; }); }
    function ver() {
      var cod = Number($('#crCod').value.replace(/\D/g, '')), c = cod && funcoes().map(function (f) { return acharColaborador(f, cod); }).filter(Boolean)[0];
      $('#crInfo').innerHTML = c ? 'O código ' + cod + ' já é de <b>' + esc(c.nome) + '</b> (' + esc(c.funcao.toLowerCase()) + ', ' + esc(c.status) + '). <button class="btn pequeno" type="button" id="crAbrir">Abrir ficha</button>' : '';
      if (c) $('#crAbrir').addEventListener('click', function () { formColaborador(c); });
      return c;
    }
    $('#crCod').addEventListener('input', ver);
    $$('[data-crf]').forEach(function (i) { i.addEventListener('change', function () { i.closest('.funcao').classList.toggle('marcada', i.checked); S.cadFuncoes = funcoes(); ver(); }); });
    $('#crForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var cod = Number($('#crCod').value.replace(/\D/g, '')), nome = R.norm($('#crNome').value), fs = funcoes();
      if (!fs.length) { $('#crInfo').textContent = 'Marque pelo menos uma função.'; return; }
      if (!cod) { $('#crInfo').textContent = 'Informe o código.'; $('#crCod').focus(); return; }
      if (ver()) { $('#crCod').focus(); return; }
      if (!nome) { $('#crInfo').textContent = 'Informe o nome.'; $('#crNome').focus(); return; }
      var novos = fs.map(function (f) { return { cod: cod, nome: nome, funcao: f, status: 'Ativo' }; });
      var b = $('#crForm button[type=submit]'); b.disabled = true; b.textContent = 'Salvando…';
      Api.salvarColaboradores(novos, 'Incluído ' + fs.join(' e ') + ' ' + cod + ' ' + nome).then(function () {
        S.dados.colaboradores = S.dados.colaboradores.concat(novos); S.cadFuncoes = fs;
        S.cadUltimo = 'Adicionado: ' + cod + ' - ' + nome + '. Pode digitar o próximo.';
        S.recarregar = true; recalcular();
        if ($('#crForm')) { telaColaboradores(); $('#crCod').focus(); }
        var px = novos.filter(function (n) { return n.funcao === 'PUXADOR'; })[0];
        if (px) { formColaborador(px); aviso('Adicionado. Agora informe a cidade e o valor do puxador.', 'ok'); }
      }).catch(function (e) { falhou(e); b.disabled = false; b.textContent = 'Adicionar'; });
    });
  }
  // a mesma pessoa em outra função: mesmo CPF, mesmo nome ou mesmo código com nome parecido
  function mesmaEmOutraFuncao(c, funcao) {
    var cpf = fichaDe(c).cpf, l = S.dados.colaboradores.filter(function (x) { return R.norm(x.funcao) === funcao; });
    return l.filter(function (x) { return x.associado === chaveColab(c) || c.associado === chaveColab(x); })[0] || l.filter(function (x) { return cpf && fichaDe(x).cpf === cpf; })[0] || l.filter(function (x) { return R.norm(x.nome) === R.norm(c.nome); })[0] ||
      l.filter(function (x) { return Number(x.cod) === Number(c.cod) && R.nomesConferem(x.nome, c.nome); })[0] || null;
  }
  function formColaborador(c0) {
    c0 = principalDe(c0) || c0;
    var ligados = ligadosDe(c0), c = copia(c0), funcao = R.norm(c.funcao), situacoes = ['Ativo', 'Afastado', 'Férias', 'Bloqueado', 'Inativo'], tem = {};
    if (c.status && situacoes.indexOf(c.status) < 0) situacoes.unshift(c.status);
    FUNCOES.forEach(function (f) { tem[f[0]] = f[0] === funcao ? c0 : mesmaEmOutraFuncao(c0, f[0]); });
    abrirModal('Ficha do colaborador',
      '<div id="errosForm"></div><div class="form-grade">' +
      '<div class="campo c4"><label>Nome *</label><input id="fcNome" value="' + esc(c.nome) + '"></div>' +
      '<div class="campo"><label>Situação</label><select id="fcStatus">' + situacoes.map(function (f) { return '<option' + (c.status === f ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>' +
      '<div class="ficha-tit">Função e código PROMAX (pode marcar mais de uma)</div><div class="funcoes">' +
      FUNCOES.map(function (f) {
        var x = tem[f[0]];
        return '<div class="funcao' + (x ? ' marcada' : '') + '"><label><input type="checkbox" data-fn="' + f[0] + '"' + (x ? ' checked' : '') + '>' + f[1] + (ligados.indexOf(x) >= 0 ? ' (no RH)' : '') + '</label>' +
          '<input class="fn-cod" data-fncod="' + f[0] + '" inputmode="numeric" aria-label="Código de ' + f[1].toLowerCase() + '" placeholder="Código" value="' + (x ? esc(x.cod) : '') + '"' + (x ? ' disabled' : ' hidden') + '></div>';
      }).join('') + '</div>' +
      '<div class="ficha-assoc">' + ligados.map(function (x, i) { return '<div>Associado ao cadastro do RH: <b>' + esc(nomeColab(x)) + '</b>. Na distribuição vale ' + esc(funcao.toLowerCase()) + '. <button type="button" class="btn pequeno" data-desassoc="' + i + '">Desfazer</button></div>'; }).join('') +
      '<button type="button" class="btn pequeno" id="fcAssociar">Associar a outro cadastro</button></div>' +
      '<div class="pux-bloco" id="fcPux" hidden></div>' +
      '<div class="ficha-tit" id="fcAviso">Carregando a ficha…</div>' +
      Cadastro.CAMPOS.map(function (k) {
        return '<div class="campo"><label>' + k[1] + '</label>' + (k[0] === 'padronizada' ? '<select data-ficha="padronizada" disabled><option value="">Não</option><option value="SIM">Sim</option></select>'
          : '<input data-ficha="' + k[0] + '"' + (Cadastro.DATAS.indexOf(k[0]) >= 0 ? ' type="date"' : '') + ' autocomplete="off" disabled>') + '</div>';
      }).join('') +
      '</div><p style="font-size:12px;color:#555">Só Administrador e Gestor veem estes dados. Eles não aparecem na consulta dos colaboradores.</p>',
      '<button class="btn perigo" id="fcExcluir" style="margin-right:auto">Excluir</button>' +
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="fcSalvar">Salvar</button>');
    var titulo = $('#fcAviso'), lida = false, px = null;
    $('#fcAssociar').addEventListener('click', function () { formAssociar(c0); });
    $$('[data-desassoc]').forEach(function (b) {
      b.addEventListener('click', function () {
        var x = ligados[+b.dataset.desassoc];
        confirmar('Desfazer a associação de ' + nomeColab(c0) + ' com ' + nomeColab(x) + '? Os dois voltam a ter linha própria.', 'Desfazer').then(function (ok) {
          if (ok) gravarAssociacao(c0, x, true).then(function () { fecharModal(); telaColaboradores(); aviso('Associação desfeita.', 'ok'); }).catch(falhou);
        });
      });
    });
    function marcada(f) { return $('[data-fn="' + f + '"]').checked; }
    function codDe(f) { return Number($('[data-fncod="' + f + '"]').value.replace(/\D/g, '')); }
    Api.fichaColaborador(funcao, c.cod).then(function (f) {
      if (!titulo.isConnected) return; // já fechou ou abriu outra pessoa
      titulo.textContent = 'Documentos e dados do Promax'; lida = true;
      $$('[data-ficha]').forEach(function (i) { i.disabled = false; i.value = (f && f[i.dataset.ficha]) || ''; });
    }).catch(function (e) { if (titulo.isConnected) titulo.textContent = 'Não consegui abrir os documentos: ' + e.message; });
    // cidades e valor: aparecem quando Puxador está marcado
    function verPuxador() {
      var cx = $('#fcPux'); cx.hidden = !marcada('PUXADOR');
      if (cx.hidden || px) return;
      px = { lendo: true }; cx.innerHTML = '<h4>Puxador: cidade e valor por viagem</h4>Lendo a planilha dos puxadores…';
      Api.puxadorFicha(codDe('PUXADOR') || c.cod, c.nome).then(function (d) {
        if (!cx.isConnected) return;
        var p = d.puxador, sug = d.nomes.filter(function (n) { return R.nomesConferem(n, c.nome); });
        cx.innerHTML = '<h4>Puxador: cidade e valor por viagem</h4><div id="fcCidades"></div>' +
          (p ? '<p>Na lista de puxadores: <b>' + esc(p.nome) + '</b>. ' + AVISO_VALOR + '</p>'
            : '<p><b>Ainda não está na lista de puxadores.</b> Ao salvar com a cidade e o valor, ele entra.' + (tem.PUXADOR ? '' : ' Na distribuição passa a valer puxador, e o cadastro de ' + esc(funcao.toLowerCase()) + ' fica como o do RH.') + '</p><div class="campo" style="margin-top:8px"><label>Nome dele no formulário dos puxadores</label><select id="fcNomePux"><option value="">Igual ao do cadastro</option>' +
              d.nomes.map(function (n) { return '<option' + (sug.length === 1 && sug[0] === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select><small>Precisa ser o mesmo nome do formulário, para as viagens contarem para ele.</small></div>');
        px = { painel: p, bloco: blocoCidades($('#fcCidades'), p ? p.cidades : [], d.precos) };
      }).catch(function (e) { px = { erro: e.message }; if (cx.isConnected) cx.innerHTML = '<h4>Puxador: cidade e valor por viagem</h4>Não consegui abrir: ' + esc(e.message); });
    }
    $$('[data-fn]').forEach(function (i) {
      i.addEventListener('change', function () {
        var f = i.dataset.fn, k = $('[data-fncod="' + f + '"]');
        i.closest('.funcao').classList.toggle('marcada', i.checked);
        if (!tem[f]) {
          k.hidden = !i.checked;
          // motorista e puxador usam o mesmo código; o de ajudante é outro
          if (i.checked && !k.value && f !== 'AJUDANTE' && funcao !== 'AJUDANTE' && !acharColaborador(f, c.cod)) k.value = c.cod;
          if (i.checked && !k.value) k.focus();
        }
        if (f === 'PUXADOR') verPuxador();
      });
    });
    verPuxador();
    $('#fcSalvar').addEventListener('click', function () {
      var b = this, nome = R.norm($('#fcNome').value), status = $('#fcStatus').value, erros = [], ficha = {}, salvar = [], fichas = [], sair = [];
      if (!nome) erros.push('Informe o nome.');
      if (lida) $$('[data-ficha]').forEach(function (i) { ficha[i.dataset.ficha] = Cadastro.valor(i.dataset.ficha, i.value); });
      if (ficha.cpf && !Cadastro.cpfValido(ficha.cpf)) erros.push('O CPF não confere. Veja os números.');
      if (!FUNCOES.some(function (f) { return marcada(f[0]); })) erros.push('Marque pelo menos uma função.');
      FUNCOES.forEach(function (f) {
        var x = tem[f[0]], cod = codDe(f[0]), outro;
        if (x && !marcada(f[0])) { sair.push(x); return; }
        if (!marcada(f[0]) || (x && x !== c0)) return; // a outra função da pessoa tem a ficha dela
        if (!x) {
          if (!cod) { erros.push('Informe o código de ' + f[1].toLowerCase() + '.'); return; }
          outro = acharColaborador(f[0], cod);
          if (outro) { erros.push('O código ' + cod + ' de ' + f[1].toLowerCase() + ' já é de ' + outro.nome + '.'); return; }
        }
        salvar.push({ cod: cod, nome: nome, funcao: f[0], status: status });
        if (lida) fichas.push(Object.assign({ funcao: f[0], cod: cod }, ficha));
      });
      if (!lida && (sair.length || salvar.some(function (s) { return s.funcao !== funcao; }))) erros.push('Espere a ficha terminar de carregar para mudar a função.');
      var usaPux = marcada('PUXADOR') && px && px.bloco && (px.bloco.mudou() || (!px.painel && !px.bloco.vazio()));
      if (marcada('PUXADOR') && px && px.lendo) erros.push('Espere a cidade e o valor do puxador carregarem.');
      if (marcada('PUXADOR') && !tem.PUXADOR && px && px.bloco && px.bloco.vazio()) erros.push('Informe a cidade e o valor do puxador.');
      if (usaPux && px.bloco.erro()) erros.push(px.bloco.erro());
      if (erros.length) { $('#errosForm').innerHTML = '<div class="erros-form">' + erros.map(esc).join('<br>') + '</div>'; $('#errosForm').scrollIntoView({ block: 'nearest' }); return; }
      var dadosPux = usaPux ? { linha: px.painel ? px.painel.linha : null, nome: px.painel ? px.painel.nome : ($('#fcNomePux').value || nome), promax: px.painel ? px.painel.promax : codDe('PUXADOR'),
        cpf: px.painel && px.painel.temCpf ? '' : ficha.cpf || '', cidades: px.bloco.ler() } : null;
      function gravar() {
        b.disabled = true; b.textContent = 'Salvando…';
        var passo = Promise.resolve();
        // o PAINEL vai primeiro: se ele recusar, nada do cadastro muda
        if (dadosPux) passo = passo.then(function () { return Api.puxadorSalvarCadastro(dadosPux); }).then(function () { S.pux = null; px.bloco = null; });
        if (salvar.length) passo = passo.then(function () { return Api.salvarColaboradores(salvar, 'Alterado ' + salvar.map(function (s) { return s.funcao + ' ' + s.cod; }).join(' e ') + ' ' + nome, fichas); });
        sair.forEach(function (x) { passo = passo.then(function () { return Api.excluirColaborador(x.funcao, x.cod); }); });
        passo.then(function () {
          S.dados.colaboradores = S.dados.colaboradores.filter(function (x) { return x !== c0 && sair.indexOf(x) < 0; }).concat(salvar);
          S.dados.colaboradores.forEach(function (x) { if (x.associado && !principalDe(x)) x.associado = ''; });
          if (S.fichas) fichas.forEach(function (f) { S.fichas[f.funcao + '|' + f.cod] = f; });
          var np = marcada('PUXADOR') && !tem.PUXADOR && marcada(funcao) ? acharColaborador('PUXADOR', codDe('PUXADOR')) : null;
          if (np) return gravarAssociacao(np, acharColaborador(funcao, c.cod), false).catch(falhou);
        }).then(function () {
          S.recarregar = true; recalcular(); fecharModal(); telaColaboradores(); aviso('Ficha salva.', 'ok');
        }).catch(function (e) { falhou(e); b.disabled = false; b.textContent = 'Salvar'; });
      }
      if (!sair.length) { gravar(); return; }
      confirmar('Tirar ' + nome + ' de ' + sair.map(function (x) { return R.norm(x.funcao).toLowerCase() + ' (código ' + x.cod + ')'; }).join(' e de ') + '? Os mapas já lançados não mudam.', 'Tirar').then(function (ok) { if (ok) gravar(); });
    });
    $('#fcExcluir').addEventListener('click', function () {
      confirmar('Excluir ' + c0.nome + ' de ' + funcao.toLowerCase() + ' (código ' + c0.cod + '), com a ficha? (As linhas da rotina não mudam.)', 'Excluir').then(function (ok) {
        if (!ok) return;
        Api.excluirColaborador(c0.funcao, c0.cod).then(function () {
          S.dados.colaboradores = S.dados.colaboradores.filter(function (x) { return x !== c0; });
          S.recarregar = true; recalcular(); fecharModal(); telaColaboradores(); aviso('Excluído.', 'ok');
        }).catch(falhou);
      });
    });
  }

  // relatórios 01.20.01.47 e 01.20.01.48 (e as antigas bases com PROMAX | COLABORADOR | STATUS)
  function abrirImportarCadastro() {
    abrirModal('Importar motoristas e ajudantes',
      '<p>Escolha os arquivos em Excel ou CSV. Pode mandar todos juntos.</p>' +
      '<ul style="font-size:13px"><li><b>01.20.01.47</b>: motoristas</li><li><b>01.20.01.48</b>: ajudantes</li><li><b>Arquivo do RH</b> (Nome, CPF, Cargo, Departamento, Admissão): preenche a admissão de quem já está no cadastro</li></ul>' +
      '<input type="file" id="arqCad" accept=".xlsx,.xls,.xlsm,.csv" multiple><div id="previaCad" class="previa"></div>',
      '<button class="btn" data-fechar-modal>Fechar</button><button class="btn principal" id="btnCad" hidden>Importar</button>');
    var partes = [];
    $('#arqCad').addEventListener('change', function () {
      var arqs = [].slice.call(this.files), caixa = $('#previaCad'); if (!arqs.length) return;
      $('#btnCad').hidden = true; caixa.innerHTML = '<p>Lendo…</p>';
      Promise.all(arqs.map(function (a) {
        return Conferencia.lerPlanilhas(a, true).then(function (abas) {
          var rh = abas.map(function (p) { return Cadastro.lerRh(p.linhas); }).filter(Boolean);
          if (rh.length) return lerFichas().then(function (fs) { return rh.map(function (l) { return { arquivo: a.name, rh: Cadastro.casarRh(l, S.dados.colaboradores, fs) }; }); });
          var ok = abas.map(function (p) { var r = Cadastro.ler(a.name + ' ' + p.aba, p.linhas); if (r) r.arquivo = a.name + (abas.length > 1 ? ' (' + p.aba + ')' : ''); return r; }).filter(function (r) { return r && r.pessoas.length; });
          return ok.length ? ok : [{ arquivo: a.name, erro: 'Não achei as colunas de código e nome neste arquivo.' }];
        }).catch(function (e) { return [{ arquivo: a.name, erro: 'Não consegui ler: ' + e.message }]; });
      })).then(function (res) { partes = [].concat.apply([], res); if (caixa.isConnected) mostrar(); });
    });
    // o que muda em cada pessoa, sem mexer em Férias e Afastado quando o Promax diz Ativo
    function comparar(p) {
      var n = { novos: [], mudam: [], iguais: 0, lista: [], fichas: [] };
      p.pessoas.forEach(function (x) {
        var a = acharColaborador(p.funcao, x.cod), st = x.status || (a ? a.status : 'Ativo');
        if (a && x.status === 'Ativo' && /^(FERIAS|AFASTADO)$/.test(R.norm(a.status))) st = a.status;
        var c = { cod: x.cod, nome: x.nome, funcao: p.funcao, status: st };
        n.lista.push(c);
        if (Object.keys(x.ficha).length) n.fichas.push(Object.assign({ funcao: p.funcao, cod: x.cod }, x.ficha));
        if (!a) n.novos.push(c);
        else if (R.norm(a.nome) !== c.nome || a.status !== c.status) n.mudam.push({ de: a, para: c });
        else n.iguais++;
      });
      return n;
    }
    function mostrar() {
      var boas = partes.filter(function (p) { return !p.erro; });
      $('#previaCad').innerHTML = partes.map(function (p, i) {
        if (p.erro) return '<div class="erros-form"><b>' + esc(p.arquivo) + '</b>: ' + esc(p.erro) + '</div>';
        if (p.rh) return htmlRh(p, i);
        var h = '<p><b>' + esc(p.arquivo) + '</b></p><div class="campo" style="max-width:220px"><label>São</label><select data-cadf="' + i + '"><option value="">Escolha…</option>' +
          [['MOTORISTA', 'Motoristas'], ['AJUDANTE', 'Ajudantes'], ['PUXADOR', 'Puxadores']].map(function (f) { return '<option value="' + f[0] + '"' + (p.funcao === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></div>';
        if (!p.funcao) return h + '<div class="erros-form">Escolha se este arquivo é de motoristas ou de ajudantes.</div>';
        var n = comparar(p), li = function (t) { return '<li>' + t + '</li>'; }, itens = n.novos.map(function (c) { return li('<b>Novo</b>: ' + c.cod + ' - ' + esc(c.nome) + ' (' + esc(c.status) + ')'); })
          .concat(n.mudam.map(function (m) { return li('<b>Muda</b>: ' + m.para.cod + ' - ' + esc(m.de.nome) + (R.norm(m.de.nome) !== m.para.nome ? ' → ' + esc(m.para.nome) : '') + (m.de.status !== m.para.status ? ' (' + esc(m.de.status) + ' → ' + esc(m.para.status) + ')' : '')); }));
        return h + '<div class="numeros"><div><b>' + p.pessoas.length + '</b>no arquivo</div><div><b>' + n.novos.length + '</b>novos</div><div><b>' + n.mudam.length + '</b>mudam</div><div><b>' + n.iguais + '</b>iguais</div><div><b>' + n.fichas.length + '</b>com dados de ficha</div></div>' +
          (itens.length ? '<ul style="font-size:13px;max-height:180px;overflow:auto">' + itens.join('') + '</ul>' : '') +
          '<p style="font-size:12px;color:#555">Colunas usadas: ' + esc(p.colunas.join(', ')) + (p.ignoradas.length ? '. Não usadas: ' + esc(p.ignoradas.join(', ')) : '') + '.' +
          (p.cpfRuins ? ' ' + p.cpfRuins + ' CPF não confere e fica de fora.' : '') + '</p>';
      }).join('') + (boas.length ? '<p style="font-size:12px;color:#555">Quem está no cadastro e não veio no arquivo continua como está.</p>' : '');
      $$('[data-rh]').forEach(function (s) { s.addEventListener('change', function () { var x = s.dataset.rh.split('|'); partes[+x[0]].rh.duvidas[+x[1]].escolha = s.value; }); });
      $$('[data-cadf]').forEach(function (s) { s.addEventListener('change', function () { partes[+s.dataset.cadf].funcao = s.value; mostrar(); }); });
      var b = $('#btnCad'); b.hidden = !boas.length; b.disabled = boas.some(function (p) { return !p.rh && !p.funcao; });
    }
    function htmlRh(p, i) {
      var r = p.rh, li = function (t) { return '<li>' + t + '</li>'; }, ul = function (l) { return '<ul style="font-size:13px;max-height:180px;overflow:auto">' + l.map(li).join('') + '</ul>'; };
      return '<p><b>' + esc(p.arquivo) + '</b>: arquivo do RH</p><div class="numeros"><div><b>' + r.total + '</b>no arquivo</div><div><b>' + r.achados + '</b>achados no cadastro</div><div><b>' + r.novas + '</b>admissões novas</div><div><b>' + r.mudam.length + '</b>admissões mudam</div><div><b>' + r.cpfs + '</b>CPF que faltavam</div></div>' +
        (r.mudam.length ? '<p><b>Admissão muda:</b></p>' + ul(r.mudam.map(function (m) { return esc(m.nome) + ' (' + R.dataBR(m.de) + ' → ' + R.dataBR(m.para) + ')'; })) : '') +
        (r.cpfDif.length ? '<p><b>CPF do RH diferente do cadastro</b> (a admissão entra e o CPF fica como está, confira):</p>' + ul(r.cpfDif.map(esc)) : '') +
        (r.duvidas.length ? '<p><b>Não achei com o mesmo nome.</b> Se for uma destas pessoas, escolha:</p>' + ul(r.duvidas.map(function (d, k) {
          return esc(d.nome) + ' <small>(' + esc(d.cargo || 'sem cargo no arquivo') + ')</small>' + (!d.opcoes.length ? ': não está no cadastro' : '<br><select data-rh="' + i + '|' + k + '"><option value="">Não importar</option>' + d.opcoes.map(function (c) { var v = R.norm(c.funcao) + '|' + c.cod; return '<option value="' + esc(v) + '"' + (d.escolha === v ? ' selected' : '') + '>' + c.cod + ' - ' + esc(c.nome) + ' (' + esc(c.funcao.toLowerCase()) + ')</option>'; }).join('') + '</select>');
        })) : '') +
        '<p style="font-size:12px;color:#555">' + r.fora + ' pessoas de outros setores (vendas, armazém, administrativo) não estão no cadastro e ficam de fora.</p>';
    }
    $('#btnCad').addEventListener('click', function () {
      var b = this, lista = [], fichas = [];
      partes.forEach(function (p) { if (p.erro) return; if (p.rh) { fichas = fichas.concat(Cadastro.fichasRh(p.rh)); return; } var n = comparar(p); lista = lista.concat(n.lista); fichas = fichas.concat(n.fichas); });
      b.disabled = true; b.textContent = 'Importando…';
      Api.salvarColaboradores(lista, lista.length ? 'Importação do cadastro: ' + lista.length + ' colaboradores' : 'Admissão do arquivo do RH: ' + fichas.length + ' fichas', fichas, true).then(function () {
        S.fichas = null; manterAssociados(lista);
        lista.forEach(function (c) { var a = acharColaborador(c.funcao, c.cod); if (a) S.dados.colaboradores[S.dados.colaboradores.indexOf(a)] = c; else S.dados.colaboradores.push(c); });
        S.recarregar = true; recalcular(); fecharModal(); telaColaboradores(); aviso(lista.length ? lista.length + ' colaboradores importados.' : 'Admissão gravada em ' + fichas.length + ' fichas.', 'ok');
      }).catch(function (e) { falhou(e); b.disabled = false; b.textContent = 'Tentar de novo'; });
    });
  }

  // =====================================================================
  // HISTÓRICO (auditoria)
  // =====================================================================
  function telaHistorico() {
    var lista = (S.dados.auditoria || []).slice().reverse();
    var acoes = {}; lista.forEach(function (a) { acoes[a.acao] = 1; });
    if (S.histAcao) lista = lista.filter(function (a) { return a.acao === S.histAcao; });
    if (S.histBusca) { var t = R.norm(S.histBusca); lista = lista.filter(function (a) { return R.norm([a.quando, a.usuario, a.acao, a.alvo, a.detalhe].join(' ')).indexOf(t) >= 0; }); }
    var porPag = 50, pags = Math.max(1, Math.ceil(lista.length / porPag));
    if (S.histPagina > pags) S.histPagina = pags;
    var pag = lista.slice((S.histPagina - 1) * porPag, S.histPagina * porPag);
    $('#conteudo').innerHTML = '<div class="pagina"><div class="ferr-simples"><h2 style="margin:0;font-size:18px">Histórico de alterações</h2>' +
      '<div class="acoes"><select id="hAcao" class="btn"><option value="">Todas as ações</option>' + Object.keys(acoes).sort().map(function (a) { return '<option' + (a === S.histAcao ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select>' +
      '<label class="busca">' + icone('lupa') + '<input id="hBusca" placeholder="Usuário, mapa, nome…" value="' + esc(S.histBusca) + '"></label>' +
      '<button class="btn" id="hExp">' + icone('baixar') + 'Exportar Excel</button></div></div>' +
      '<div class="tabela-wrap"><table class="lista"><tr><th>Quando</th><th>Usuário</th><th>Ação</th><th>Onde</th><th>O que mudou</th></tr>' +
      pag.map(function (a) { return '<tr><td style="white-space:nowrap">' + esc(a.quando) + '</td><td>' + esc(a.usuario) + '</td><td><b>' + esc(a.acao) + '</b></td><td>' + esc(a.alvo) + '</td><td>' + esc(a.detalhe) + '</td></tr>'; }).join('') +
      '</table></div><div class="paginacao">' + lista.length + ' registros · <button class="btn pequeno" id="hAnt"' + (S.histPagina <= 1 ? ' disabled' : '') + '>‹</button> Página ' + S.histPagina + ' de ' + pags + ' <button class="btn pequeno" id="hProx"' + (S.histPagina >= pags ? ' disabled' : '') + '>›</button></div></div>';
    $('#hAcao').addEventListener('change', function () { S.histAcao = this.value; S.histPagina = 1; telaHistorico(); });
    $('#hBusca').addEventListener('change', function () { S.histBusca = this.value; S.histPagina = 1; telaHistorico(); });
    $('#hAnt').addEventListener('click', function () { S.histPagina--; telaHistorico(); });
    $('#hProx').addEventListener('click', function () { S.histPagina++; telaHistorico(); });
    $('#hExp').addEventListener('click', function () {
      exportar('Historico.xlsx', [{ nome: 'Histórico', cabecalho: ['QUANDO', 'USUÁRIO', 'AÇÃO', 'ONDE', 'O QUE MUDOU'], linhas: lista.map(function (a) { return [a.quando, a.usuario, a.acao, a.alvo, a.detalhe]; }) }]);
    });
  }

  // =====================================================================
  // CONFERÊNCIA: ROTINA x matriz do dia, 03.11.20 e rotas do BEES.
  // Os arquivos importados aqui vão para a planilha do chat (abas MATRIZ,
  // MAPAS, ROUTER, PLANIFICADOR) e servem também de base para o chat.
  // =====================================================================
  var CF = window.Conferencia;
  R.NOMES_ALERTA.CONFERENCIA = 'Conferência das bases';
  function carregarConferencia(forcar) {
    var p = periodo();
    if (!forcar && S.conf && S.conf.de === p.de && (S.conf.dados || S.conf.carregando)) return S.conf.promessa || Promise.resolve();
    // lê também o mês seguinte (e o anterior, quando o aberto é o atual): o mês vira no dia 26 e o arquivo
    // importado pode ser de um dia que não é do mês aberto. A Conferência continua comparando só o mês aberto.
    var atual = S.comp >= R.competencia(R.hojeISO(), diaIni());
    var c = S.conf = { de: p.de, carregando: true, lidoDe: atual ? R.periodoDaCompetencia(compMais(S.comp, -1), diaIni()).de : p.de, lidoAte: R.periodoDaCompetencia(compMais(S.comp, 1), diaIni()).ate };
    c.promessa = Api.basesConferencia(c.lidoDe, c.lidoAte).then(function (d) {
      if (S.conf !== c) return S.conf && S.conf.promessa; // trocou o mês ou importou no meio: vale a leitura mais nova
      c.dados = d; c.erro = ''; recalcularConferencia(); acertarDatas(); marcarPromax();
      var mudou = guardarPlacas(d.placas);
      if (S.tela === 'rotina' && !S.editando && $('#gradeWrap')) desenharGrade(); // códigos das placas e avisos conferidos com a 03.11.29
      if (S.tela === 'xadrez' && (S.xAba === 'placas' || (mudou && !S.xOrg)) && [$('#xBusca'), $('#plBusca')].indexOf(document.activeElement) < 0) telaXadrez();
      if (S.tela === 'individual' && $('#iForm')) { // digitando: não redesenha a tela, só o mapa buscado
        if ($('#iForm').contains(document.activeElement) || $('#iMapaForm').contains(document.activeElement)) mostrarMapaInd(); else telaIndividual();
      }
    }).catch(function (e) { if (S.conf !== c) return; c.erro = e.message; S.confRes = null; })
      .then(function () { if (S.conf !== c) return; c.carregando = false; if (S.tela === 'conferencia') telaConferencia(); if (S.tela === 'lancamento') lancAtualizar(); if (S.tela === 'vermapa') verMapa(); });
    return c.promessa;
  }
  // Regra do usuário: mapa, código do motorista e códigos dos ajudantes iguais aos da 03.11.29 = PROMAX OK
  function batePromax(r) {
    if (!r || !r.mapa || !S.conf || !S.conf.dados) return false;
    var c = CF.compararPromax(r, lancIndice().promax);
    return !!c && c.st === 'OK' && R.ajudantes(r).every(function (a) { return a.cod != null; });
  }
  function comPromax(r) {
    if (r.promax === 'OK' || !batePromax(r)) return r;
    return Object.assign(copia(r), { promax: 'OK', obs: obsSemPromax(r) });
  }
  // com PROMAX OK, o aviso de que faltava sai da OBS; o VERIFICAR marcado à mão no site fica
  function obsSemPromax(r) {
    var o = String(r.obs || '').replace(/\s*-?\s*NÃO ESTÁ NA ROTINA 030303 PROMAX - VERIFICAR/i, '').trim();
    return !r.editado_no_site && /^VERIFICAR$/i.test(o) ? '' : o;
  }
  // o servidor mudou estas linhas ([{id, campos…}]): passa para o que está na tela
  function refletirNaTela(l, campos) {
    var por = {}; l.forEach(function (x) { por[x.id] = x; });
    [S.dados.registros, S.ind && S.ind.regs, S.plan && S.plan.regs].forEach(function (regs) {
      (regs || []).forEach(function (r) { var x = por[r.id]; if (x) campos.forEach(function (k) { r[k] = x[k]; }); });
    });
    S.recarregar = true; recalcular(); if (S.ind && S.ind.regs) analisarInd();
    var livre = $('#modal').hidden && !($('#conteudo').contains(document.activeElement) && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName));
    if (S.tela === 'rotina' && !S.editando && $('#gradeWrap')) { desenharGrade(); desenharResumo(); }
    if (S.tela === 'individual') { if (livre) telaIndividual(); else mostrarMapaInd(); }
    if (S.tela === 'conferencia' && livre) telaConferencia();
    if (S.tela === 'painel' && livre) telaPainel();
    if (S.tela === 'vermapa') verMapa();
    if (S.tela === 'lancamento' && S.lancPrevia) S.lancPrevia();
    if (!$('#gaveta').hidden && S.gavetaId && por[S.gavetaId]) abrirDetalhes(S.gavetaId);
    atualizarSino();
  }
  // Regra do usuário: a data do mapa é a emissão da 03.11.20
  function dataCerta(r) {
    var b = r && !r.excluido && r.mapa && r.data && S.conf && S.conf.dados ? LC.buscar(lancIndice(), r.mapa) : null;
    return b && b.emissao && b.emissao !== r.data && !compFechada(R.competencia(r.data, diaIni())) && !compFechada(R.competencia(b.emissao, diaIni())) ? b.emissao : '';
  }
  function acertarDatas() {
    if (!Api.datasDaBase || (perfil() !== 'ADMIN' && perfil() !== 'GESTOR')) return;
    if (!S.dados.registros.concat((S.plan && S.plan.regs) || []).some(dataCerta)) return;
    Api.datasDaBase().then(function (l) {
      if (!l.length) return;
      refletirNaTela(l, ['data']);
      // quem mudou de mês sai do mês aberto (e quem é do mês aberto entra)
      var p = periodo(), noMes = {};
      S.dados.registros.forEach(function (r) { guardarNoPlano(r); });
      S.dados.registros = S.dados.registros.filter(function (r) { noMes[r.id] = 1; return r.data >= p.de && r.data <= p.ate; });
      ((S.plan && S.plan.regs) || []).forEach(function (r) { if (!noMes[r.id] && l.some(function (x) { return x.id === r.id; }) && r.data >= p.de && r.data <= p.ate) S.dados.registros.push(r); });
      refletirNaTela([], []);
      aviso((l.length === 1 ? 'O mapa ' + l[0].mapa + ' estava' : l.length + ' mapas estavam') + ' com a data diferente da emissão. ' + (l.length === 1 ? 'Corrigi pela' : 'Corrigi todos pela') + ' 03.11.20.', 'ok');
    }).catch(function () { /* tenta de novo na próxima leitura das bases */ });
  }
  // marca na planilha os que batem e ainda estão sem PROMAX; dias = os do arquivo que acabou de entrar
  function marcarPromax(dias) {
    if (!Api.promaxDaBase || (perfil() !== 'ADMIN' && perfil() !== 'GESTOR')) return;
    var tem = S.dados.registros.concat((S.plan && S.plan.regs) || []).some(function (r) {
      return !r.excluido && r.promax !== 'OK' && r.data && !compFechada(R.competencia(r.data, diaIni())) && batePromax(r);
    });
    if (!tem && !dias) return;
    Api.promaxDaBase(dias).then(function (l) {
      if (!l.length) return;
      refletirNaTela(l, ['promax', 'obs']);
      aviso(l.length + (l.length === 1 ? ' mapa bate' : ' mapas batem') + ' com a 03.11.29 e ' + (l.length === 1 ? 'ficou' : 'ficaram') + ' com PROMAX OK.', 'ok');
    }).catch(function () { /* tenta de novo na próxima leitura das bases */ });
  }
  // só os dias que contam para o mês aberto (com a folga de 3 dias antes e 1 depois, para data trocada)
  function basesDoMes() {
    var d = S.conf.dados, p = periodo(), chave = p.de + p.ate, out;
    if (S.conf.doMes && S.conf.doMes.chave === chave) return S.conf.doMes.dados;
    function dia(iso, n) { var x = new Date(iso + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
    var de = dia(p.de, -3), ate = dia(p.ate, 1);
    out = Object.assign({}, d);
    ['matriz', 'm031120', 'm031129', 'router'].forEach(function (k) {
      if (!d[k]) return;
      var i = d[k].cols.indexOf('data');
      out[k] = Object.assign({}, d[k], { linhas: d[k].linhas.filter(function (l) { return l[i] >= de && l[i] <= ate; }) });
    });
    S.conf.doMes = { chave: chave, dados: out };
    return out;
  }
  function recalcularConferencia() {
    if (!S.conf || !S.conf.dados) { S.confRes = null; return; }
    S.confRes = CF.conferir(registrosDoPeriodo(), basesDoMes(), periodo(), {
      nomeDoCod: function (c) { var x = R.porCodigo(S.cad, c, 'mot'); return x ? x.nome : ''; },
      conferido: function (r) { return obsStatus(r).st === 'OK'; }
    });
  }
  function ultimaImportacao(tipo) {
    var nome = R.norm(CF.TIPOS[tipo].nome), aba = CF.TIPOS[tipo].aba;
    var pistas = { matriz: /MATRIZ/, '031120': /03\.?11\.?20|MAPAS/, '031129': /03\.?11\.?29|ROTINA_PROMAX/, router: /ROUTER|ROTAS|ROUTES/, planificador: /PLANIFICADOR/, veiculos: /01\.?20\.?07|VEICULOS/ }[tipo];
    return ((S.conf.dados && S.conf.dados.importacoes) || []).filter(function (i) {
      var t = R.norm(i.pasta + ' ' + i.arquivo + ' ' + i.detalhe);
      return t.indexOf(nome) >= 0 || t.indexOf('ABA ' + aba) >= 0 || pistas.test(t);
    })[0];
  }
  function telaConferencia() {
    var ed = perfil() === 'ADMIN' || perfil() === 'GESTOR';
    S.confF = S.confF || { tipo: '', data: '', busca: '', ok: false };
    var cab = '<div class="ferr-simples"><div><h2 style="margin:0;font-size:18px">Conferência das bases</h2>' +
      '<p class="conf-ajuda">Compara a ROTINA (manual + online) com a <b>matriz do dia</b>, o <b>03.11.20</b>, a <b>03.11.29</b> (rotina 030303 do Promax) e as <b>rotas do BEES</b>. ' +
      'O que você importa aqui vale também para o <b>Lançamento rápido</b> (e o que importa lá vale aqui). Não precisa importar duas vezes. Também vira a base do chat da Central de Mapas.</p></div>' +
      '<div class="acoes">' + (ed ? '<button class="btn principal" id="cfImportar">' + icone('subir') + 'Importar arquivos</button>' : '') +
      '<button class="btn" id="cfAtualizar">Atualizar</button><button class="btn" id="cfExp">' + icone('baixar') + 'Exportar Excel</button></div></div>';
    if (!S.conf || S.conf.carregando) {
      if (!S.conf) carregarConferencia();
      $('#conteudo').innerHTML = '<div class="pagina">' + cab + '<div class="carregando">Lendo as bases…</div></div>';
      ligarTopoConferencia(); return;
    }
    if (S.conf.erro) {
      $('#conteudo').innerHTML = '<div class="pagina">' + cab + '<div class="conf-erro"><b>Não consegui ler as bases.</b><br>' + esc(S.conf.erro) + '</div></div>';
      ligarTopoConferencia(); return;
    }
    recalcularConferencia();
    var res = S.confRes, f = S.confF, p = periodo();
    var cards = ['matriz', '031120', '031129', 'router'].map(function (t) {
      var u = ultimaImportacao(t), dias = res.cobertura[t] || [];
      return '<div class="conf-base' + (dias.length ? '' : ' vazia') + '"><b>' + esc(CF.TIPOS[t].nome) + '</b>' +
        '<span>' + (dias.length ? dias.length + ' dia(s) com dados na competência · último ' + R.dataBR(dias[dias.length - 1]) : 'Sem dados nesta competência') + '</span>' +
        '<small>' + (u ? 'Última importação: ' + esc(u.quando) + ' · ' + esc(u.arquivo) : 'Nenhuma importação registrada') + '</small></div>';
    }).join('');
    var tipos = Object.keys(CF.PROBLEMAS);
    var kpis = tipos.map(function (t) {
      var n = res.contagem[t] || 0;
      return '<button class="conf-kpi' + (f.tipo === t ? ' ativo' : '') + (n ? ' tem' : '') + '" data-tipo="' + t + '"><b>' + num(n) + '</b><span>' + esc(CF.PROBLEMAS[t]) + '</span></button>';
    }).join('');
    var lista = res.itens.filter(function (it) {
      if (!f.ok && it.conferido) return false;
      if (f.tipo && it.tipo !== f.tipo) return false;
      if (f.data && it.data !== f.data) return false;
      if (f.busca) return R.norm([it.mapa, it.nome, it.rotina, it.base.join(' '), R.dataBR(it.data)].join(' ')).indexOf(R.norm(f.busca)) >= 0;
      return true;
    });
    S.confLista = lista;
    var datas = {}; res.itens.forEach(function (it) { if (it.data) datas[it.data] = 1; });
    var optsData = '<option value="">Todas (' + esc(R.nomeCompetencia(S.comp)) + ')</option>' + opcoesMes() + Object.keys(datas).sort().reverse().map(function (d) {
      return '<option value="' + d + '"' + (d === f.data ? ' selected' : '') + '>' + R.dataBR(d) + '</option>'; }).join('');
    var nOk = res.itens.filter(function (it) { return it.conferido; }).length;
    var linhas = lista.slice(0, 400).map(function (it, i) {
      var acao = it.regId ? '<button class="btn pequeno" data-abrir="' + esc(it.regId) + '">Abrir</button>'
        : (ed && podeEditar(it.data) ? '<button class="btn pequeno verde" data-lancar="' + i + '">Lançar</button>' : '');
      return '<tr class="' + (it.conferido ? 'conferido' : '') + '"><td style="white-space:nowrap">' + R.dataBR(it.data) + '</td><td><b>' + esc(it.mapa) + '</b></td>' +
        '<td><span class="conf-tag t-' + it.tipo + '">' + esc(it.nome) + '</span>' + (it.conferido ? ' <small>(marcado OK)</small>' : '') + '</td>' +
        '<td>' + (esc(it.rotina) || '<i>não está na ROTINA</i>') + '</td>' +
        '<td>' + it.base.map(function (b) { return '<div>' + esc(b) + '</div>'; }).join('') + '</td><td>' + acao + '</td></tr>';
    }).join('');
    $('#conteudo').innerHTML = '<div class="pagina">' + cab +
      '<div class="conf-bases">' + cards + '</div>' +
      '<div class="conf-kpis">' + kpis + '</div>' +
      '<div class="conf-filtros"><button class="btn hoje" id="cfHoje">Hoje</button><select class="btn" id="cfData">' + optsData + '</select>' +
      '<label class="busca">' + icone('lupa') + '<input id="cfBusca" placeholder="Mapa, nome, placa…" value="' + esc(f.busca) + '"></label>' +
      '<label class="conf-ok"><input type="checkbox" id="cfOk"' + (f.ok ? ' checked' : '') + '> Mostrar os marcados OK (' + nOk + ')</label>' +
      '<span class="conf-periodo">Competência ' + esc(R.nomeCompetencia(S.comp)) + ' · ' + R.dataBR(p.de) + ' a ' + R.dataBR(p.ate) + '</span></div>' +
      '<div class="tabela-wrap"><table class="lista conf-tabela"><tr><th>Data</th><th>Mapa</th><th>Problema</th><th>Na ROTINA</th><th>Na base</th><th></th></tr>' +
      (linhas || '<tr><td colspan="6" class="conf-vazio">' + (res.itens.length ? 'Nada com esse filtro.' : 'Nenhuma diferença encontrada nas bases desta competência.') + '</td></tr>') +
      '</table></div>' + (lista.length > 400 ? '<p class="conf-ajuda">Mostrando 400 de ' + lista.length + '. Use os filtros ou exporte para o Excel.</p>' : '') + '</div>';
    ligarTopoConferencia();
    $$('.conf-kpi').forEach(function (b) { b.addEventListener('click', function () { f.tipo = f.tipo === b.dataset.tipo ? '' : b.dataset.tipo; telaConferencia(); }); });
    $('#cfHoje').addEventListener('click', function () { f.data = f.data === R.hojeISO() ? '' : R.hojeISO(); telaConferencia(); });
    $('#cfData').addEventListener('change', function () { if (/^mes:/.test(this.value)) f.data = ''; if (escolheuMes(this.value)) return; f.data = this.value; telaConferencia(); });
    $('#cfBusca').addEventListener('change', function () { f.busca = this.value; telaConferencia(); });
    $('#cfOk').addEventListener('change', function () { f.ok = this.checked; telaConferencia(); });
    $$('[data-abrir]').forEach(function (b) { b.addEventListener('click', function () { abrirDetalhes(b.dataset.abrir); }); });
    $$('[data-lancar]').forEach(function (b) {
      b.addEventListener('click', function () {
        var it = lista[Number(b.dataset.lancar)], pre = Object.assign({ data: it.data, mapa: it.mapa }, it.sug || {});
        if (pre.mot_cod && !pre.mot_nome) { var x = R.porCodigo(S.cad, pre.mot_cod, 'mot'); if (x) pre.mot_nome = x.nome; }
        if (pre.mot_nome && pre.mot_cod == null) { var y = S.cad.lista.filter(function (c) { return c.funcao === 'MOTORISTA' && CF.mesmaPessoa(c.nome, pre.mot_nome) && R.norm(c.nome) === R.norm(pre.mot_nome); })[0]; if (y) pre.mot_cod = y.cod; }
        abrirFormRegistro(null, pre, function () { telaConferencia(); });
      });
    });
  }
  function ligarTopoConferencia() {
    if ($('#cfImportar')) $('#cfImportar').addEventListener('click', abrirImportarBases);
    $('#cfAtualizar').addEventListener('click', function () { carregarConferencia(true); telaConferencia(); });
    $('#cfExp').addEventListener('click', function () {
      var l = S.confLista || [];
      if (!l.length) { aviso('Não há diferenças para exportar.', 'erro'); return; }
      exportar('Conferencia ' + S.comp + '.xlsx', [{ nome: 'Conferência', cabecalho: ['DATA', 'MAPA', 'PROBLEMA', 'NA ROTINA', 'NA BASE', 'MARCADO OK'],
        linhas: l.map(function (it) { return [R.dataBR(it.data), it.mapa, it.nome, it.rotina, it.base.join(' | '), it.conferido ? 'SIM' : '']; }) }]);
    });
  }
  function abrirImportarBases() {
    var prontos = [];
    abrirModal('Importar bases da conferência',
      '<p class="conf-ajuda" style="margin-top:0">Escolha um ou mais arquivos: <b>matriz do dia</b> (CSV), <b>03.11.20</b> e <b>03.11.29</b> (CSV/Excel do Promax), ' +
      '<b>rotas do BEES</b> (routes-data…csv) <b>planificador BEES</b> ou <b>01.20.07</b> (códigos dos veículos). O site reconhece o tipo sozinho. A <b>matriz</b> também pode ser <b>imagem</b> (JPG ou PNG): o site lê e você confere antes de importar.</p>' +
      '<ul class="conf-regras"><li>Matriz e 03.11.29: substituem os dias que vierem no arquivo.</li><li>03.11.20: atualiza cada mapa do arquivo (fase, placa, motorista).</li>' +
      '<li>Rotas do BEES: atualiza cada rota (mapa) do arquivo.</li><li>Planificador e 01.20.07: substituem a lista inteira.</li></ul>' +
      '<label class="conf-zona" id="cfZona"><input type="file" id="cfArquivos" multiple accept=".csv,.txt,.xlsx,.xls,.xlsb,.xlsm,.jpg,.jpeg,.png,.webp"><span>' + icone('subir') +
      '<b>Clique para escolher</b> ou arraste os arquivos aqui</span></label><div id="cfPrevia"></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="cfEnviar" disabled>Importar</button>');
    $('#modal .modal-caixa').classList.add('larga');
    function preparar(files) {
      $('#cfPrevia').innerHTML = '<div class="carregando">Lendo os arquivos…</div>';
      var todos = Array.prototype.slice.call(files), fotos = todos.filter(MI.ehImagem);
      Promise.all(todos.filter(function (f) { return !MI.ehImagem(f); }).map(CF.prepararArquivo)).then(function (grupos) {
        prontos = [].concat.apply([], grupos);
        var ctx = contextoImagem(prontos);
        // uma imagem por vez: o leitor é um só
        return fotos.reduce(function (pr, f, i) {
          return pr.then(function () {
            return MI.preparar(f, ctx, function (t) {
              var el = $('#cfPrevia .carregando'); if (el) el.textContent = 'Imagem ' + (i + 1) + ' de ' + fotos.length + ': ' + t;
            });
          }).then(function (g) { prontos = prontos.concat(g); });
        }, Promise.resolve());
      }).then(function () {
        desenhar();
      }).catch(function (e) { $('#cfPrevia').innerHTML = '<div class="conf-erro">' + esc(e.message) + '</div>'; });
    }
    function desenhar() {
      var ops = Object.keys(CF.TIPOS);
      $('#cfPrevia').innerHTML = '<table class="lista conf-previa"><tr><th>Arquivo</th><th>Tipo</th><th>Linhas</th><th>Datas</th><th>Situação</th></tr>' +
        prontos.map(function (a, i) {
          return '<tr><td>' + esc(a.arquivo) + (a.aba ? ' <small>(' + esc(a.aba) + ')</small>' : '') + '</td><td>' +
            (a.erro ? '—' : a.imagem ? 'Matriz do dia (imagem)' : '<select data-i="' + i + '">' + ops.map(function (t) { return '<option value="' + t + '"' + (t === a.tipo ? ' selected' : '') + '>' + esc(CF.TIPOS[t].nome) + '</option>'; }).join('') + '</select>' + (a.palpite ? ' <small>(pelo nome)</small>' : '')) +
            '</td><td>' + (a.erro ? '' : num(a.imagem ? a.imagem.linhas.length : a.linhas.length)) + '</td><td>' + (a.de ? R.dataBR(a.de) + (a.ate !== a.de ? ' a ' + R.dataBR(a.ate) : '') : '') + '</td>' +
            '<td class="st" data-st="' + i + '">' + (a.erro ? '<span class="conf-erro-txt">' + esc(a.erro) + '</span>' : a.feito ? a.feito : a.imagem ? 'Confira abaixo' : 'Pronto') + '</td></tr>';
        }).join('') + '</table>' + prontos.map(function (a, i) { return a.imagem && !a.feito ? conferirImagem(a, i) : ''; }).join('');
      ligarImagens(prontos, desenhar);
      $$('#cfPrevia select[data-i]').forEach(function (s) { s.addEventListener('change', function () { prontos[Number(s.dataset.i)].tipo = s.value; }); });
      $('#cfEnviar').disabled = !prontos.some(function (a) { return !a.erro && !a.feito; });
    }
    $('#cfArquivos').addEventListener('change', function () { if (this.files.length) preparar(this.files); });
    var zona = $('#cfZona');
    ['dragover', 'dragenter'].forEach(function (ev) { zona.addEventListener(ev, function (e) { e.preventDefault(); zona.classList.add('sobre'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zona.addEventListener(ev, function () { zona.classList.remove('sobre'); }); });
    zona.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer.files.length) preparar(e.dataTransfer.files); });
    $('#cfEnviar').addEventListener('click', function () {
      var btn = this;
      var ruim = prontos.filter(function (a) { return a.imagem && !a.feito && MI.pendencia(a.imagem); })[0];
      if (ruim) { aviso(ruim.arquivo + ': ' + MI.pendencia(ruim.imagem), 'erro'); return; }
      prontos.forEach(function (a) { if (a.imagem && !a.feito) { a.cab = MI.CAB; a.linhas = MI.paraLinhas(a.imagem); } });
      btn.disabled = true; $$('#cfPrevia .img-conf').forEach(function (e) { e.remove(); });
      var fila = prontos.filter(function (a) { return !a.erro && !a.feito; }), erros = 0, diasPx = {};
      fila.reduce(function (pr, a) {
        return pr.then(function () {
          var i = prontos.indexOf(a), cel = $('[data-st="' + i + '"]');
          if (cel) cel.textContent = 'Enviando…';
          return Api.importarBase(a.tipo, a.arquivo, a.cab, a.linhas).then(function (r) {
            if (a.tipo === '031129') { var iD = a.cab.map(R.norm).indexOf('DATA'); a.linhas.forEach(function (l) { var k = CF.dataISO(l[iD]); if (k) diasPx[k] = 1; }); }
            a.feito = '✔ ' + r.detalhe; if (cel) cel.innerHTML = '<span class="conf-ok-txt">' + esc(a.feito) + '</span>';
          }).catch(function (e) {
            erros++; if (cel) cel.innerHTML = '<span class="conf-erro-txt">' + esc(e.message) + '</span>';
          });
        });
      }, Promise.resolve()).then(function () {
        $('#modalRodape').innerHTML = '<button class="btn principal" data-fechar-modal>Fechar</button>';
        $$('#modalRodape [data-fechar-modal]').forEach(function (b) { b.addEventListener('click', fecharModal); });
        aviso(erros ? erros + ' arquivo(s) com erro. Veja na lista.' : 'Bases importadas. A conferência foi atualizada.', erros ? 'erro' : 'ok');
        var novosPx = Object.keys(diasPx).sort();
        if (novosPx.length) marcarPromax(novosPx); // antes de ler as bases: lá já não sobra nada para marcar
        carregarConferencia(true);
        if (S.tela === 'conferencia') telaConferencia();
        if (S.tela === 'lancamento') lancAtualizar();
      });
    });
  }

  // ---------- matriz por imagem: o que ajuda a corrigir a leitura, e a tela de conferência ----------
  var MI = window.MatrizImagem;
  function contextoImagem(arquivos) {
    var c = { mapas: {}, dias: {}, placas: {}, motoristas: S.cad.lista.filter(function (x) { return x.funcao === 'MOTORISTA'; }).map(function (x) { return x.nome; }) };
    function placa(p) { p = R.normPlaca(p); if (p) c.placas[p] = 1; return p; }
    function mapa(m, data, pl, frota) {
      m = CF.chaveMapa(m); pl = placa(pl); if (!m) return;
      var o = c.mapas[m] = c.mapas[m] || { data: '', placa: '', frota: '' };
      if (data && (!o.data || data < o.data)) o.data = data;
      if (pl) o.placa = pl;
      if (frota) o.frota = frota;
      if (data) c.dias[data] = 1;
    }
    function base(b) { return function (nome) { var i = b.cols.indexOf(nome); return function (l) { return i < 0 ? '' : l[i]; }; }; }
    var d = (S.conf && S.conf.dados) || {}, f;
    if (d.m031120) { f = base(d.m031120); var a = f('mapa'), b = f('data'), e = f('placa'), g = f('frota'); d.m031120.linhas.forEach(function (l) { mapa(a(l), b(l), e(l), g(l)); }); }
    if (d.matriz) { f = base(d.matriz)('placa'); d.matriz.linhas.forEach(function (l) { placa(f(l)); }); }
    ((S.dados && S.dados.xadrez) || []).forEach(function (x) { placa(x.placa); });
    // arquivos escolhidos junto com a imagem também contam
    arquivos.forEach(function (q) {
      if (q.erro || (q.tipo !== '031120' && q.tipo !== 'matriz')) return;
      var h = q.cab.map(R.norm), i = function (n) { return h.indexOf(n); };
      q.linhas.forEach(function (l) {
        if (q.tipo === 'matriz') placa(l[i('CARRO')]);
        else mapa(l[i('MAPA')], CF.dataISO(l[i('EMISSAO')]), l[i('PLACA')], l[i('FROTA CADASTRO')]);
      });
    });
    return c;
  }
  function conferirImagem(a, i) {
    var im = a.imagem, n = im.linhas.filter(function (o) { return Object.keys(o.duv).length; }).length;
    function campo(o, j, k, tam) {
      return '<td><input data-img="' + i + '" data-l="' + j + '" data-k="' + k + '" value="' + esc(o[k]) + '" size="' + tam + '"' + (o.duv[k] ? ' class="duv" title="' + esc(o.duv[k]) + '"' : '') + '></td>';
    }
    var tem = ((S.conf && S.conf.dados && S.conf.dados.matriz) || { linhas: [] }).linhas.filter(function (l) { return im.data && l[0] === im.data; }).length;
    return '<div class="img-conf"><div class="img-topo"><b>' + esc(a.arquivo) + '</b> <label>Data da matriz <input type="date" data-img="' + i + '" data-data value="' + esc(im.data) + '"></label>' +
      (im.origemData && im.origemData !== 'título' ? '<small>data tirada: ' + esc(im.origemData) + '</small>' : '') + '</div>' +
      '<p class="conf-ajuda">' + (n ? '<b>' + n + ' linha(s) com dúvida</b>, em amarelo. Passe o mouse para ver o motivo.' : 'Nenhuma dúvida na leitura.') + ' Compare com a imagem e corrija direto na tabela.' +
      (im.cobre ? '' : ' A 03.11.20 deste dia ainda não foi importada, então confira os números dos mapas (ou escolha ela junto com a imagem).') +
      (tem ? ' <b>Atenção:</b> já existe matriz deste dia (' + tem + ' mapas) e ela será substituída por esta.' : '') + '</p>' +
      '<div class="img-rol"><table class="lista"><tr><th>Mapa</th><th>Placa</th><th>Motorista</th><th>Frota</th><th>Ordem</th><th>Cidade</th><th></th></tr>' +
      im.linhas.map(function (o, j) {
        return '<tr>' + campo(o, j, 'mapa', 6) + campo(o, j, 'placa', 7) + campo(o, j, 'motorista', 34) +
          '<td><select data-img="' + i + '" data-l="' + j + '" data-k="frota"' + (o.duv.frota ? ' class="duv" title="' + esc(o.duv.frota) + '"' : '') + '>' + ['', 'FF', 'SPOT'].map(function (f) { return '<option' + (f === o.frota ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></td>' +
          campo(o, j, 'ordem', 22) + campo(o, j, 'cidade', 20) + '<td><button type="button" class="btn pequeno" data-tirar="' + i + ',' + j + '" title="Tirar esta linha">×</button></td></tr>';
      }).join('') + '</table></div></div>';
  }
  function ligarImagens(lista, desenhar) {
    $$('#cfPrevia [data-k]').forEach(function (el) {
      el.addEventListener('change', function () {
        var o = lista[Number(el.dataset.img)].imagem.linhas[Number(el.dataset.l)], k = el.dataset.k;
        o[k] = k === 'mapa' ? el.value.replace(/\D/g, '') : k === 'placa' ? R.normPlaca(el.value) : R.norm(el.value);
        el.value = o[k]; delete o.duv[k]; el.classList.remove('duv'); el.title = '';
      });
    });
    $$('#cfPrevia [data-data]').forEach(function (el) {
      el.addEventListener('change', function () { var a = lista[Number(el.dataset.img)]; a.imagem.data = a.de = a.ate = el.value; a.imagem.origemData = ''; desenhar(); });
    });
    $$('#cfPrevia [data-tirar]').forEach(function (el) {
      el.addEventListener('click', function () { var p = el.dataset.tirar.split(','); lista[Number(p[0])].imagem.linhas.splice(Number(p[1]), 1); desenhar(); });
    });
  }

  // =====================================================================
  // LANÇAMENTO RÁPIDO: mapa → linha pronta da ROTINA (equipe da 03.11.29)
  // A lista é um rascunho deste navegador; sai por "Copiar" ou Excel.
  // =====================================================================
  var LC = window.Lancamento;
  function chaveLanc() { return 'rotina030303_lancamento_' + ((S.sessao && S.sessao.usuario.email) || ''); }
  function lanc() {
    if (!S.lanc) {
      try { S.lanc = JSON.parse(localStorage.getItem(chaveLanc()) || 'null'); } catch (e) { S.lanc = null; }
      if (!S.lanc || !S.lanc.linhas) S.lanc = { linhas: [], fora: [] };
    }
    return S.lanc;
  }
  function guardarLanc() {
    try { localStorage.setItem(chaveLanc(), JSON.stringify(S.lanc)); }
    catch (e) { aviso('O navegador não conseguiu guardar o rascunho. Copie ou exporte antes de fechar.', 'erro'); }
  }
  function lancIndice() {
    var d = S.conf && S.conf.dados;
    if (!d) return {};
    if (S.lancIxDe !== d) { S.lancIx = LC.indice(d); S.lancIxDe = d; }
    return S.lancIx;
  }
  // motorista que está nas bases para o mapa (03.11.29; senão matriz pelo nome; senão 03.11.20)
  function lancSugestao(b) {
    if (!b) return null;
    var px = b.pxMot && R.porCodigo(S.cad, b.pxMot, 'MOT');
    if (px) return px;
    if (b.motNome) {
      var c = S.cad.lista.filter(function (x) { return x.funcao === 'MOTORISTA' && R.norm(x.nome) === b.motNome; });
      if (!c.length) c = S.cad.lista.filter(function (x) { return x.funcao === 'MOTORISTA' && CF.mesmaPessoa(x.nome, b.motNome); });
      if (c.length === 1) return c[0];
    }
    return b.motCod ? R.porCodigo(S.cad, b.motCod, 'MOT') : null;
  }
  // equipe que está na 03.11.29, quando o motorista da linha é o mesmo de lá
  function lancEquipePromax(r, b) {
    if (!b || !b.pxMot || b.pxMot !== Number(r.mot_cod)) return false;
    ['aj1', 'aj2'].forEach(function (k, i) {
      var cod = b.pxAjs[i], c = cod ? R.porCodigo(S.cad, cod, 'AJ') : null;
      r[k + '_cod'] = cod || null; r[k + '_nome'] = c ? c.nome : '';
    });
    r.aj3_cod = null; r.aj3_nome = ''; r.auto = false; lancPlaca(r); // ajudantes confirmados no Promax: o Xadrez não mexe
    return true;
  }
  function lancEquipe(r) {
    var x = LC.equipe(S.dados.xadrez, r.mot_cod, r.data);
    r.aj1_cod = x && x.aj1_cod != null ? x.aj1_cod : null; r.aj1_nome = (x && x.aj1_nome) || '';
    r.aj2_cod = x && x.aj2_cod != null ? x.aj2_cod : null; r.aj2_nome = (x && x.aj2_nome) || '';
    r.aj3_cod = x && x.aj3_cod != null ? x.aj3_cod : null; r.aj3_nome = (x && x.aj3_nome) || '';
    r.semXadrez = !x; r.auto = true;
    lancPlaca(r);
  }
  // mapa sem placa nas bases: usa a placa do motorista no Xadrez, e troca junto se o motorista mudar
  function lancPlaca(r) {
    if (r.placa && !r.placaX) return;
    var x = LC.equipe(S.dados.xadrez, r.mot_cod, r.data);
    r.placa = R.normPlaca((x && x.placa) || ''); r.placaX = !!r.placa;
  }
  function lancDasBases(r, b) { // só completa o que está vazio
    if (!b) return;
    if (!r.data) r.data = b.data;
    if (b.placa && (!r.placa || r.placaX)) { r.placa = b.placa; r.placaX = false; }
    if (b.recarga && !r.obs && !r.obsMexida) r.obs = 'RECARGA';
  }
  // O mapa já está na Planilha Operacional? Olha também os meses vizinhos (2 antes e 1 depois do mês aberto),
  // porque o mês vira no dia 26 e ainda há mapa do mês anterior para lançar.
  function compMais(comp, n) { var d = new Date(Date.UTC(+comp.slice(0, 4), +comp.slice(5, 7) - 1 + n, 1)); return d.toISOString().slice(0, 7); }
  function lerPlanilhaToda() {
    var P = S.plan, dados = S.dados, velho = !P || P.dados !== dados || (!P.lendo && Date.now() - P.em > 5 * 60000);
    if (!velho) return;
    var novo = S.plan = { salvos: [], dados: dados, em: Date.now(), lendo: true, comp: S.comp, regs: (P && P.comp === S.comp && P.regs) || null,
      de: R.periodoDaCompetencia(compMais(S.comp, -2), diaIni()).de, ate: R.periodoDaCompetencia(compMais(S.comp, 1), diaIni()).ate };
    novo.promessa = Api.carregar(novo.de, novo.ate).then(function (d) { novo.regs = d.registros; novo.erro = false; nomesDoCadastro(novo.regs); }, function () { novo.erro = true; }).then(function () {
      novo.lendo = false; novo.em = Date.now();
      novo.salvos.forEach(function (r) { porNaLista(novo.regs, r); }); // o que foi salvo enquanto lia vale mais que a leitura
      if (S.plan !== novo) return;
      if (S.tela === 'anotacoes') listaAnot();
      if (S.tela === 'vermapa') verMapa();
      if (S.tela === 'rotina' && mapaBuscado() && $('#gradeWrap .vazio-grade')) desenharGrade();
      if (S.tela === 'individual') mostrarMapaInd();
      if (S.tela === 'painel' && $('#modal').hidden) telaPainel();
      if (S.redesenharCentral) S.redesenharCentral();
      if (S.tela !== 'lancamento') return;
      if (S.lancPrevia) S.lancPrevia();
      var l = $('#lcLista'); if (l && !l.contains(document.activeElement) && !S.lancMouse) lancLista();
    });
  }
  function procurandoFora() { lerPlanilhaToda(); return lendoPlanilha(); } // só para mapa que não está no mês aberto
  function lendoPlanilha() { return !!(S.plan && S.plan.lendo && S.plan.promessa); }
  function porNaLista(l, r) {
    if (!l) return false;
    for (var i = 0; i < l.length; i++) if (l[i].id === r.id) { l[i] = r; return true; }
    l.push(r); return true;
  }
  function guardarNoPlano(r) {
    if (!S.plan) return false;
    if (S.plan.lendo) S.plan.salvos.push(r);
    return porNaLista(S.plan.regs, r);
  }
  function naPlanilha(m) {
    var r = registroDoMapa(m); if (r || !S.plan || !S.plan.regs) return r;
    return S.plan.regs.filter(function (x) { return !x.excluido && String(x.mapa) === m && !S.dados.registros.some(function (y) { return y.id === x.id; }); })[0] || null;
  }
  function linhasNaPlanilha(m) { // todas as linhas do mapa: com duas equipes são duas
    if (m.length !== 6) return [];
    return S.dados.registros.concat(((S.plan && S.plan.regs) || []).filter(function (x) { return !S.dados.registros.some(function (y) { return y.id === x.id; }); }))
      .filter(function (r) { return !r.excluido && String(r.mapa) === m; });
  }
  // o que a linha da lista tem de diferente da planilha
  function difPlanilha(r, p) {
    function cods(x, ks) { return ks.map(function (k) { return x[k + '_cod'] != null ? String(x[k + '_cod']) : R.norm(x[k + '_nome'] || ''); }).filter(Boolean).sort().join(','); }
    var d = [];
    if (r.data && r.data !== p.data) d.push('data');
    if (R.normPlaca(r.placa) !== R.normPlaca(p.placa || '')) d.push('placa');
    if (cods(r, ['mot']) !== cods(p, ['mot'])) d.push('motorista');
    if (cods(r, ['mot2']) !== cods(p, ['mot2'])) d.push('motorista 2');
    if (cods(r, ['aj1', 'aj2', 'aj3']) !== cods(p, ['aj1', 'aj2', 'aj3', 'aj4'])) d.push('ajudantes');
    return d;
  }
  function sinalPlanilha(m) {
    if (m.length !== 6) return '';
    var r = naPlanilha(m), P = S.plan;
    if (!r && (!P || P.lendo && !P.regs)) return '<div class="lc-sinal lendo">Procurando o mapa ' + esc(m) + ' na Planilha Operacional…</div>';
    if (!r) return '<div class="lc-sinal livre"><b>✓ Ainda não está na Planilha Operacional.</b><small>' + (P.regs ? 'Procurei nos mapas de ' + R.dataBR(P.de) + ' a ' + R.dataBR(P.ate) + '.' : 'Só consegui olhar ' + esc(R.nomeCompetencia(S.comp)) + '. Clique em Atualizar para olhar os outros meses.') + '</small></div>';
    function pes(k) { return r[k + '_cod'] != null || r[k + '_nome'] ? [r[k + '_cod'], r[k + '_nome']].filter(function (x) { return x != null && x !== ''; }).join(' - ') : ''; }
    var aj = ['aj1', 'aj2', 'aj3', 'aj4'].map(pes).filter(Boolean);
    return '<div class="lc-sinal ja"><b>⚠ O mapa ' + esc(m) + ' já está na Planilha Operacional</b>, dia ' + R.dataBR(r.data) + ' (' + esc(R.nomeCompetencia(R.competencia(r.data, diaIni()))) + ').' +
      '<small>' + esc([['mot', 'mot2'].map(pes).filter(Boolean).join(' e ') || 'sem motorista', aj.join(' e ') || semAjTxt(r), r.placa || 'sem placa', r.promax === 'OK' ? 'PROMAX OK' : 'falta o PROMAX' + (semDiaPromax(r) ? ' (a 03.11.29 de ' + R.dataBR(semDiaPromax(r)) + ' não foi importada)' : '')].join(' · ')) + '</small></div>';
  }
  // o mapa que está sendo lançado tem pedido na Central de Mapas? Mostra se já foi resolvido
  function pedidosDaCentral(m) {
    return m.length !== 6 || !S.chat ? [] : S.chat.itens.filter(function (p) { return (p.mapas || []).map(String).indexOf(m) >= 0 || String(p.mapa || '').replace(/\D/g, '') === m; });
  }
  function resumoPedidos(l) {
    if (l.some(function (p) { return p.status === 'PENDENTE'; })) return { cor: 'ja', txt: 'pendente' };
    if (l.some(function (p) { return p.status === 'CORRIGIDO PELO AGENTE'; })) return { cor: 'ja', txt: 'corrigido pelo agente, falta você conferir' };
    return { cor: 'livre', txt: l.every(function (p) { return p.status === 'RECUSADO'; }) ? 'recusado' : l.some(function (p) { return p.status !== 'LANÇADO NA ROTINA' && p.status !== 'RECUSADO'; }) ? 'já resolvido' : 'já lançado na ROTINA' };
  }
  function sinalCentral(m) {
    if (m.length !== 6) return '';
    if (!S.chat) return '<div class="lc-sinal lendo">' + (S.chatErro ? 'Não consegui ler os pedidos da Central de Mapas. Clique em Atualizar.' : 'Lendo os pedidos da Central de Mapas…') + '</div>';
    var l = pedidosDaCentral(m); if (!l.length) return '<div class="lc-sinal lendo">Nenhum pedido deste mapa na Central de Mapas.</div>';
    var z = resumoPedidos(l);
    return '<div class="lc-sinal ' + z.cor + '"><b>' + (z.cor === 'livre' ? '✓' : '⚠') + ' Central de Mapas: ' + (l.length > 1 ? l.length + ' pedidos · ' + (z.txt === 'pendente' ? 'falta resolver ' + l.filter(function (p) { return p.status === 'PENDENTE'; }).length : z.txt) : 'pedido ' + z.txt) + '</b>' + l.map(function (p) {
      return '<small>' + esc(p.nome) + ': ' + esc(p.tipo) + ' · ' + esc(p.protocolo) + ' · <b>' + esc(CHAT_STATUS[p.status] || p.status) + '</b>' + (p.status !== 'PENDENTE' && p.tratadoPor ? ' por ' + esc(p.tratadoPor) + (p.tratadoEm ? ' em ' + esc(dataHoraBR(p.tratadoEm)) : '') : '') + '</small>';
    }).join('') + '<button type="button" class="btn pequeno" id="lcVerPedido">Ver na Central</button></div>';
  }
  // Conferir mapa: digita o número, vê motorista, ajudantes e placa, e corrige a linha ali mesmo
  function telaVerMapa() {
    carregarConferencia(); lerPlanilhaToda();
    $('#conteudo').innerHTML = '<div class="pagina lanc"><h2 style="margin:0;font-size:18px">Conferir mapa</h2>' +
      '<p class="conf-ajuda" style="margin-bottom:10px">Digite só o número do mapa. A placa da <b>matriz</b> é comparada com os outros arquivos importados. Se algo estiver errado, corrija aqui mesmo em <b>Editar linha</b>.</p>' +
      '<div class="lanc-barra"><label>Mapa<input id="vmMapa" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="off" value="' + esc(S.verMapa || '') + '"></label></div>' +
      '<div id="vmRes" aria-live="polite"></div>' +
      '<section class="vm-dia"><h2>Matriz do dia x Planilha Operacional</h2>' +
      '<p class="conf-ajuda">Escolha o dia e veja quais mapas da matriz ainda não foram adicionados. Mapa PUX, spot e freteiro não contam como falta.</p>' +
      '<div class="lanc-barra"><label>Dia<input id="vmData" type="date"></label></div><div id="vmDia" aria-live="polite"></div></section></div>';
    $('#vmData').value = S.vmData || '';
    $('#vmData').addEventListener('change', function () { S.vmData = this.value; compararDia(); });
    var i = $('#vmMapa');
    i.addEventListener('input', function () {
      S.verMapa = R.normMapa(i.value); $('#vmRes').innerHTML = conferirMapa(S.verMapa, true);
      if (S.verMapa.length === 6) i.select(); // o próximo número já entra por cima
    });
    i.addEventListener('focus', function () { i.select(); });
    $('#conteudo > .lanc').addEventListener('click', function (ev) {
      var a = ev.target.closest('[data-vm]'), r = a && a.dataset.id && registroPorId(a.dataset.id), k = a && a.dataset.vm; if (!a || (k !== 'lancar' && !r)) return;
      function voltar() { if (S.tela === 'vermapa' && $('#vmMapa')) { verMapa(); if (a.closest('#vmRes')) $('#vmMapa').focus(); } }
      if (k === 'lancar') { irPara('lancamento'); $('#lcMapa').value = S.verMapa; S.lancPrevia(); } else vmAcao(a, r, voltar);
    });
    verMapa(); i.focus();
  }
  // botões de vmBotoes: usados no Conferir mapa e no lado a lado da Remuneração
  function vmAcao(a, r, voltar) {
    var k = a.dataset.vm;
    if (k === 'ver') abrirDetalhes(r.id);
    else if (k === 'anotar') formAnotacao(null, anotDaLinha(r));
    else if (mesFechado(r)) return;
    else if (k === 'editar') abrirFormRegistro(r, null, voltar);
    else if (k === 'segunda') novaSegundaEquipe(r, null, voltar);
    else if (k === 'excluir') excluirMapa(r, voltar);
    else if (k === 'promax') { a.disabled = true; var n = copia(r); n.promax = r.promax === 'OK' ? '' : 'OK'; salvarRegistro(n, n.promax ? 'PROMAX OK.' : 'PROMAX desmarcado.').then(function () { if (voltar) voltar(); }, function () { a.disabled = false; }); }
  }
  // um ou dois mapas lado a lado, uma linha para cada arquivo. o.caixas(m) = { cx31, cxBees, dev } ou null; o.mudou() depois de editar
  function ladoALado(el, ms, o) {
    carregarConferencia(); lerPlanilhaToda();
    var conf = S.conf, lendo = !conf.dados && conf.carregando, erro = !lendo && !conf.dados ? conf.erro || 'sem resposta' : '', ix = lancIndice();
    if (lendo) conf.promessa.then(function () { if (el.isConnected && S.conf === conf) ladoALado(el, ms, o); });
    var P = S.plan, falta = P && P.lendo && ms.some(function (m) { return !linhasNaPlanilha(m).length; });
    if (falta) P.promessa.then(function () { if (el.isConnected) ladoALado(el, ms, o); });
    function pes(cod, nome) { return cod != null && cod !== '' || nome ? (cod ? '<b>' + esc(cod) + '</b> - ' : '') + esc(nome || '(fora do cadastro)') : ''; }
    function doCad(cod, fun) { var x = R.porCodigo(S.cad, cod, fun); return pes(cod, x && x.nome); }
    function temMatriz(dia) { var z = conf.dados.matriz, i = z.cols.indexOf('data'); return z.linhas.some(function (l) { return l[i] === dia; }); }
    var l = ms.map(function (m) {
      var g = ix[CF.chaveMapa(m)] || {}, regs = linhasNaPlanilha(m);
      return { m: m, regs: regs, r: regs[0] || null, z: g.matriz || null, p: g.m031 || null, x: g.px || null, fases: g.fases || [], cx: o.caixas(m) };
    });
    function dif(sim, txt) { return sim ? ' <em class="ld-dif">' + txt + '</em>' : ''; }
    function linhas(a) { return '<dl>' + a.filter(Boolean).map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + (x[1] || '—') + '</dd>'; }).join('') + '</dl>'; }
    function nao(txt) { return '<span class="px-st dif">Não aparece</span>' + (txt ? '<br><small>' + txt + '</small>' : ''); }
    function dtPl(a, data, placa) { // data e placa de um arquivo, comparadas com a planilha
      return [['Data', R.dataBR(data) + dif(a.r && data && a.r.data !== data, 'diferente da planilha')], ['Placa', esc(placa) + dif(a.r && placa && a.r.placa && R.normPlaca(a.r.placa) !== R.normPlaca(placa), 'diferente da planilha')]];
    }
    function motDif(a, cod) { return a.r && cod && Number(a.r.mot_cod) !== Number(cod) && Number(a.r.mot2_cod) !== Number(cod); }
    var fontes = [
      ['Planilha Operacional', function (a) {
        if (!a.r) return falta ? '<small>Procurando na planilha…</small>' : nao(P && P.regs ? 'Procurei de ' + R.dataBR(P.de) + ' a ' + R.dataBR(P.ate) + '.' : '');
        return a.regs.map(function (r) {
          return linhas([['Data', R.dataBR(r.data)], ['Placa', esc(r.placa)], ['Motorista', [r.mot_nome ? pes(r.mot_cod, r.mot_nome) : r.mot_cod ? doCad(r.mot_cod, 'MOT') : '', pes(r.mot2_cod, r.mot2_nome)].filter(Boolean).join('<br>')],
            ['Ajudantes', ['aj1', 'aj2', 'aj3', 'aj4'].map(function (k) { return pes(r[k + '_cod'], r[k + '_nome']); }).filter(Boolean).join('<br>') || (R.terceirizado(r) ? 'Terceirizados' : 'Sem ajudante')],
            ['PROMAX', r.promax === 'OK' ? 'OK' : 'Pendente'], r.obs ? ['Obs.', esc(r.obs)] : null, r.origem ? ['Origem', esc(r.origem)] : null]) + vmBotoes(r);
        }).join('<hr>');
      }],
      ['Matriz do dia', function (a) {
        if (!a.z) return nao(a.r && !temMatriz(a.r.data) ? 'A matriz de ' + R.dataBR(a.r.data) + ' não foi importada.' : '');
        var nome = a.r && R.norm(a.r.mot_nome);
        return linhas(dtPl(a, a.z.data, a.z.placa).concat([['Motorista', esc(a.z.mot) + dif(nome && a.z.mot && !CF.mesmaPessoa(nome, a.z.mot), 'diferente da planilha')], ['Cidade', esc(a.z.cidade)]]));
      }],
      ['03.11.20', function (a) {
        if (!a.p) return nao('');
        return linhas(dtPl(a, a.p.data, a.p.placa).concat([['Motorista', (a.p.motCod ? doCad(a.p.motCod, 'MOT') : 'Sem motorista') + dif(motDif(a, a.p.motCod), 'diferente da planilha')],
          ['Situação', a.fases.indexOf('NAO GERA CARREGAMENTO') >= 0 ? 'Não gera carregamento' : a.fases.some(function (f) { return /^PC.FINANCEIRA/.test(f); }) ? 'PC financeira' : esc((FASES_1120[a.fases[a.fases.length - 1]] || ''))]]));
      }],
      ['03.11.29', function (a) {
        var dia = semDiaPromax(a.r || { mapa: a.m }), c = a.r && a.x ? CF.compararPromax(a.r, ix.promax) : null;
        if (!a.x) return nao(dia ? 'A 03.11.29 de ' + R.dataBR(dia) + ' não foi importada.' : '');
        return linhas(dtPl(a, a.x.data, a.x.placa).concat([['Motorista', (a.x.motCod ? doCad(a.x.motCod, 'MOT') : 'Sem motorista') + dif(motDif(a, a.x.motCod), 'diferente da planilha')],
          ['Ajudantes', (a.x.ajs.map(function (k) { return doCad(k, 'AJ'); }).join('<br>') || 'Sem ajudante') + dif(c && c.st === 'DIF' && /ajudante/.test(c.txt), 'diferente da planilha')]]));
      }]];
    function caixas(a) {
      if (!a.cx) return '<small>Sem essa informação para este mapa.</small>';
      return linhas([['03.11.20', a.cx.cx31 == null ? 'Não aparece' : '<b>' + num(a.cx.cx31) + '</b>'], ['BEES', a.cx.cxBees == null ? 'Não aparece' : '<b>' + num(a.cx.cxBees) + '</b>' + (a.cx.dev ? ' e ' + num(a.cx.dev) + ' de devolução' : '')]]);
    }
    el.innerHTML = (lendo || erro ? '' : ladoResumo(l)) + '<table class="ld-tab"><thead><tr><th></th>' + l.map(function (a) { return '<th>Mapa ' + esc(a.m) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      fontes.map(function (f, i) {
        return '<tr><th>' + f[0] + '</th>' + (i && (lendo || erro) ? '<td colspan="' + l.length + '"><small>' + (lendo ? 'Lendo os arquivos importados…' : 'Não consegui ler os arquivos. ' + esc(erro)) + '</small></td>' : l.map(function (a) { return '<td>' + f[1](a) + '</td>'; }).join('')) + '</tr>';
      }).join('') + '<tr><th>Caixas</th>' + l.map(function (a) { return '<td>' + caixas(a) + '</td>'; }).join('') + '</tr></tbody></table>';
    $$('[data-vm]', el).forEach(function (b) {
      b.addEventListener('click', function () { var r = registroPorId(b.dataset.id); if (r) vmAcao(b, r, o.mudou); });
    });
  }
  // a frase de cima: onde cada número existe e o que os dois têm igual
  function ladoResumo(l) {
    function onde(a) { return [a.z && 'matriz', a.p && '03.11.20', a.x && '03.11.29'].filter(Boolean); }
    function junta(t) { return t.length > 1 ? t.slice(0, -1).join(', ') + ' e ' + t[t.length - 1] : t[0] || ''; }
    function frase(a) { var w = onde(a); return 'O <b>' + esc(a.m) + '</b> ' + (w.length ? 'aparece em: ' + junta(w) + '.' : 'não aparece na matriz, na 03.11.20 nem na 03.11.29.') + (a.r ? '' : ' Não está na planilha.'); }
    var a = l[0], b = l[1], h = l.map(frase).join(' '), cor = 'lendo';
    if (b && a.r && b.r) {
      var d = difPlanilha(a.r, b.r), soA = !onde(a).length && onde(b).length, soB = !onde(b).length && onde(a).length;
      h += '<br>Na planilha, ' + (d.length ? 'os dois têm diferente: ' + junta(d) + '.' : 'os dois têm a mesma data, placa, motorista e ajudantes.');
      if ((soA || soB) && d.indexOf('motorista') < 0) {
        var x = soA ? a : b, y = soA ? b : a; cor = 'ja';
        h += '<br><b>O ' + esc(x.m) + ' parece ser o ' + esc(y.m) + ' com o número errado, lançado duas vezes.</b> Se for isso, exclua o ' + esc(x.m) + '. Se foram duas viagens, corrija o número em Editar linha.';
      }
    }
    return '<div class="lc-sinal ' + cor + '">' + h + '</div>';
  }
  function vmBotoes(r) {
    if (!podeEditar(r.data)) return '<p class="vm-bts">O mês deste mapa está fechado para correção.</p>';
    function bt(k, txt, cls) { return '<button type="button" class="btn pequeno' + (cls || '') + '" data-vm="' + k + '" data-id="' + esc(r.id) + '">' + txt + '</button>'; }
    return '<div class="vm-bts">' + bt('editar', '✎ Editar linha', ' principal') + bt('promax', r.promax === 'OK' ? 'Desmarcar PROMAX' : '✓ Marcar PROMAX OK') + bt('segunda', '+ 2ª equipe') + bt('ver', 'Ver detalhes') + bt('anotar', '+ Anotação') + bt('excluir', 'Excluir') + '</div>';
  }
  function vmEditar(x) { // nas listas do dia: um botão por linha da planilha
    var l = (x.regs || []).filter(function (r) { return podeEditar(r.data); });
    return l.map(function (r) { return '<button type="button" class="btn pequeno" data-vm="editar" data-id="' + esc(r.id) + '">✎ Editar' + (l.length > 1 ? ' ' + esc(R.primeirosNomes(r.mot_nome) || 'sem motorista') : '') + '</button>'; }).join(' ');
  }
  function verMapa() { if (!$('#vmRes')) return; $('#vmRes').innerHTML = conferirMapa(S.verMapa || '', true); compararDia(); }
  // Matriz do dia x Planilha Operacional: a chave é o número do mapa (sem espaços nem zeros à esquerda)
  function separarDia(dia) {
    var z = S.conf.dados.matriz, ix = lancIndice(), naMatriz = {}, porMapa = {}, fora = vmFora(dia);
    var g = { linhas: 0, falta: [], outroDia: [], ambos: [], pux: [], spot: [], minhas: [], semMapa: [], soPlanilha: [], planilha: 0 };
    var todos = S.dados.registros.concat(((S.plan && S.plan.regs) || []).filter(function (x) { return !S.dados.registros.some(function (y) { return y.id === x.id; }); })).filter(function (r) { return !r.excluido; });
    todos.forEach(function (r) { var k = CF.chaveMapa(r.mapa); if (k) (porMapa[k] = porMapa[k] || []).push(r); });
    LC.objetos(z).forEach(function (b) {
      if (b.data !== dia) return;
      var k = CF.chaveMapa(b.mapa), ordem = R.norm(b.ordem), px = ix.promax.mapas[k], obs = [], l = porMapa[k];
      var x = { mapa: k, mot: b.mot, placa: R.normPlaca(b.placa), cidade: b.cidade, tipo: b.tipo || '' };
      if (!k) { g.semMapa.push(x); return; }
      if (naMatriz[k]) return;
      naMatriz[k] = 1; g.linhas++;
      if (/RECARGA/.test(ordem + ' ' + R.norm(b.mot))) obs.push('RECARGA');
      if (/^PUX\b/.test(ordem)) obs.push(b.ordem);
      if (l) {
        var aqui = l.filter(function (r) { return r.data === dia; })[0];
        if (!aqui) obs.unshift('na planilha em ' + R.dataBR(l[0].data));
        x.regs = l; x.obs = obs.join(' · '); (aqui ? g.ambos : g.outroDia).push(x); return;
      }
      if (/^PUX\b/.test(ordem)) { x.obs = obs.join(' · '); g.pux.push(x); return; }
      var tipoFora = LC.buscar(ix, k).fora;
      if (tipoFora) { x.obs = [tipoFora].concat(obs).join(' · '); g.spot.push(x); return; }
      if (px && /SPOT/.test(R.norm(px.sup))) obs.push('na 03.11.29 foi com spot');
      x.obs = obs.join(' · '); (fora[k] ? g.minhas : g.falta).push(x);
    });
    todos.forEach(function (r) {
      if (r.data !== dia) return;
      g.planilha++;
      var k = CF.chaveMapa(r.mapa); if (naMatriz[k]) return;
      var b = k && LC.buscar(ix, k), obs = [r.obs];
      if (b && b.dataMatriz) obs.push('na matriz de ' + R.dataBR(b.dataMatriz));
      else if (b && b.emissao && b.emissao !== dia) obs.push('emissão ' + R.dataBR(b.emissao));
      g.soPlanilha.push({ regs: [r], mapa: k || r.mapa || 'sem mapa', mot: [r.mot_cod, r.mot_nome].filter(Boolean).join(' - '), placa: r.placa, cidade: (b && b.cidade) || '', tipo: '', obs: obs.filter(Boolean).join(' · ') });
    });
    return g;
  }
  // mapas que a pessoa mandou desconsiderar naquele dia (ficam guardados só neste navegador)
  function vmFora(dia, novo) {
    var t = {}; try { t = JSON.parse(localStorage.getItem('rotina030303_desconsiderar')) || {}; } catch (e) { t = {}; }
    if (novo) { t[dia] = novo; try { localStorage.setItem('rotina030303_desconsiderar', JSON.stringify(t)); } catch (e) { } }
    return t[dia] || {};
  }
  function compararDia() {
    var el = $('#vmDia'), c = S.conf; if (!el) return;
    if (!c || c.carregando) { el.innerHTML = '<p>Lendo as bases…</p>'; return; }
    if (c.erro || !c.dados) { el.innerHTML = '<p class="conf-erro">Não consegui ler as bases. ' + esc(c.erro || '') + '</p>'; return; }
    var z = c.dados.matriz, i = z.cols.indexOf('data'), dias = z.linhas.map(function (l) { return l[i]; }).filter(function (d) { return d >= c.lidoDe && d <= c.lidoAte; }).sort();
    if (!S.vmData && dias.length) S.vmData = dias[dias.length - 1]; // começa no último dia importado
    var dia = S.vmData; if ($('#vmData').value !== (dia || '')) $('#vmData').value = dia || '';
    if (!dia) { el.innerHTML = '<p>Nenhuma matriz importada.</p>'; return; }
    if (dia < c.lidoDe || dia > c.lidoAte) { el.innerHTML = '<p>Este dia é de outro mês. Troque o mês no alto da página.</p>'; return; }
    if (dias.indexOf(dia) < 0) { el.innerHTML = '<p>A matriz de <b>' + R.dataBR(dia) + '</b> ainda não foi importada. <button type="button" class="btn pequeno" id="vmImportar">Importar arquivos</button></p>'; $('#vmImportar').addEventListener('click', abrirImportarBases); return; }
    if (lendoPlanilha() && !(S.plan && S.plan.regs)) { el.innerHTML = '<p>Lendo a Planilha Operacional…</p>'; return; }
    var g = separarDia(dia), abertas = $$('details[open]', el).map(function (d) { return d.dataset.g; });
    function tabela(l, acao) {
      return '<div class="tabela-wrap"><table class="lista vm-tab"><thead><tr><th>Mapa</th><th>Motorista</th><th>Carro</th><th>Cidade</th><th>Tipo</th><th>Observação</th>' + (acao ? '<th></th>' : '') + '</tr></thead><tbody>' + l.map(function (x) {
        return '<tr><td><b>' + esc(x.mapa) + '</b></td><td>' + esc(x.mot || '—') + '</td><td>' + esc(x.placa || '—') + '</td><td>' + esc(x.cidade || '—') + '</td><td>' + esc(x.tipo || '—') + '</td><td>' + esc(x.obs || '') + '</td>' +
          (acao ? '<td class="vm-acoes">' + acao(x) + '</td>' : '') + '</tr>';
      }).join('') + '</tbody></table></div>';
    }
    function dobra(k, tit, l, acao) { return l.length ? '<details data-g="' + k + '"' + (abertas.indexOf(k) >= 0 ? ' open' : '') + '><summary>' + tit + ' (' + l.length + ')</summary>' + tabela(l, acao) + '</details>' : ''; }
    el.innerHTML = '<p class="vm-tit"><b>' + R.dataBR(dia) + '</b>: ' + g.linhas + ' mapas na matriz e ' + g.planilha + ' na Planilha Operacional.</p>' +
      (S.plan && S.plan.erro ? '<p class="conf-erro">Só consegui olhar o mês aberto da planilha. Clique em Atualizar.</p>' : '') +
      '<h3>Estão na matriz e faltam na Planilha Operacional (' + g.falta.length + ')</h3>' + (g.falta.length ? tabela(g.falta, function (x) {
        return '<button type="button" class="btn pequeno principal" data-lancar="' + esc(x.mapa) + '">Lançar</button> <button type="button" class="btn pequeno" data-fora="' + esc(x.mapa) + '">Desconsiderar</button>';
      }) : '<p class="vm-certo">✓ Nenhum mapa faltando.</p>') +
      '<h3>Estão na Planilha Operacional e não estão na matriz deste dia (' + g.soPlanilha.length + ')</h3>' + (g.soPlanilha.length ? tabela(g.soPlanilha, vmEditar) : '<p class="vm-certo">✓ Nenhum.</p>') +
      dobra('outro', 'Na matriz deste dia, mas lançados na planilha com outra data', g.outroDia, vmEditar) +
      dobra('ambos', 'Já adicionados: estão na matriz e na planilha', g.ambos, vmEditar) +
      dobra('pux', 'PUX, não contam como falta', g.pux) +
      dobra('spot', 'Spot e freteiro, não entram na rotina', g.spot) +
      dobra('minhas', 'Desconsiderados por você', g.minhas, function (x) { return '<button type="button" class="btn pequeno" data-volta="' + esc(x.mapa) + '">Voltar para a lista</button>'; }) +
      dobra('sem', 'Linhas da matriz sem número do mapa', g.semMapa);
    $$('[data-fora], [data-volta]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var f = vmFora(dia); if (b.dataset.fora) f[b.dataset.fora] = 1; else delete f[b.dataset.volta];
        vmFora(dia, f); compararDia();
      });
    });
    $$('[data-lancar]', el).forEach(function (b) {
      b.addEventListener('click', function () { irPara('lancamento'); $('#lcMapa').value = ('00000' + b.dataset.lancar).slice(-6); S.lancPrevia(); });
    });
  }
  // a mesma conferência aparece na página Conferir mapa e no Lançamento rápido
  // dia do mapa (pela emissão, senão pela linha) que ainda não tem 03.11.29 importada; vazio = já tem ou não dá para saber
  function semDiaPromax(r) {
    if (!S.conf || !S.conf.dados) return '';
    var ix = lancIndice(), b = LC.buscar(ix, r.mapa), dia = (b && b.data) || r.data || '';
    if (!dia || ix.promax.mapas[CF.chaveMapa(r.mapa)] || dia < S.conf.lidoDe || dia > S.conf.lidoAte || ix.promax.dias[dia]) return '';
    return dia;
  }
  function conferirMapa(m, editar) {
    if (m.length !== 6) return '';
    var r = naPlanilha(m), lendo = !S.conf || S.conf.carregando, erro = S.conf && S.conf.erro;
    var ix = lancIndice(), b = lendo || erro ? null : LC.buscar(ix, m), px = b && ix.promax.mapas[m], c = null, selo = '';
    function pes(cod, nome) { return cod != null || nome ? (cod != null ? '<b>' + esc(cod) + '</b> - ' : '') + esc(nome || '(fora do cadastro)') : ''; }
    function doCad(cod, fun) { var x = R.porCodigo(S.cad, cod, fun); return pes(cod, x && x.nome); }
    function cartao(tit, data, placa, mots, ajs, obs, bts) {
      return '<section class="vm-cartao"><h3>' + tit + (data ? ' <small>' + R.dataBR(data) + '</small>' : '') + '</h3><dl>' +
        '<dt>Motorista</dt><dd>' + (mots.filter(Boolean).join('<br>') || '—') + '</dd><dt>Ajudantes</dt><dd>' + (ajs.filter(Boolean).join('<br>') || (R.terceirizado({ obs: obs }) ? 'Terceirizados' : 'Sem ajudante')) + '</dd>' +
        '<dt>Placa</dt><dd>' + (placa ? '<b>' + esc(placa) + '</b>' + seloPlaca(placa) : '—') + '</dd>' + (obs ? '<dt>Obs.</dt><dd>' + esc(obs) + '</dd>' : '') + '</dl>' + (bts || '') + '</section>';
    }
    function vazio(tit, txt, bts) { return '<section class="vm-cartao"><h3>' + tit + '</h3><p>' + txt + '</p>' + (bts || '') + '</section>'; }
    if (r && px) {
      c = CF.compararPromax(r, ix.promax);
      var dif = c && c.st !== 'OK' ? [c.txt] : [];
      if (px.placa && R.normPlaca(r.placa) !== px.placa) dif.push('placa ' + px.placa);
      selo = dif.length ? '<span class="conf-tag t-FALTA">Diferente na 03.11.29: ' + esc(dif.join(', ')) + '</span>' : '<span class="conf-tag t-OK">Planilha e 03.11.29 iguais</span>';
    }
    if (b && b.fora) selo += ' <span class="conf-tag">' + esc(b.fora) + ', não entra na ROTINA</span>';
    if (b && b.recarga) selo += ' <span class="conf-tag">RECARGA</span>';
    var an = !editar ? [] : (r ? linhasNaPlanilha(m) : b ? [prevista(m, b)] : [{ mapa: m }]).reduce(function (l, x) { return l.concat(anotDe(ctxLinha(x), true)); }, []);
    return '<p class="vm-tit"><b>Mapa ' + esc(m) + '</b> ' + selo + '</p>' + htmlAnot(an) + (lendo || erro ? '' : verFinanceiro(m, ix[CF.chaveMapa(m)] || {})) + '<div class="vm-lado">' +
      (r ? (editar ? linhasNaPlanilha(m) : [r]).map(function (r) {
        return cartao('Planilha Operacional' + (editar && R.segundaEquipe(r) ? ' · 2ª equipe' : ''), r.data, r.placa, [pes(r.mot_cod, r.mot_nome), pes(r.mot2_cod, r.mot2_nome)], ['aj1', 'aj2', 'aj3', 'aj4'].map(function (k) { return pes(r[k + '_cod'], r[k + '_nome']); }), r.obs,
          editar ? '<p class="vm-px">' + (r.promax === 'OK' ? '<span class="conf-tag t-OK">PROMAX OK</span>' : '<span class="conf-tag t-FALTA">PROMAX pendente</span>') + '</p>' + vmBotoes(r) : ''); }).join('')
        : vazio('Planilha Operacional', S.plan && S.plan.regs ? 'Este mapa não está na planilha (procurei de ' + R.dataBR(S.plan.de) + ' a ' + R.dataBR(S.plan.ate) + ').' : S.plan && S.plan.lendo ? 'Procurando na planilha…' : 'Este mapa não está na planilha do mês aberto.', editar && !(S.plan && S.plan.lendo) && !(b && b.fora) ? '<div class="vm-bts"><button type="button" class="btn pequeno principal" data-vm="lancar">Lançar este mapa</button></div>' : '')) +
      (lendo ? vazio('03.11.29 (Promax)', 'Lendo as bases…') : erro ? vazio('03.11.29 (Promax)', 'Não consegui ler as bases. ' + esc(erro))
        : px ? cartao('03.11.29 (Promax)', px.data, px.placa, [px.motCod ? doCad(px.motCod, 'MOT') : 'Sem motorista no Promax'], px.ajs.map(function (a) { return doCad(a, 'AJ'); }))
          : vazio('03.11.29 (Promax)', semDiaPromax(r || { mapa: m }) ? 'A 03.11.29 de <b>' + R.dataBR(semDiaPromax(r || { mapa: m })) + '</b> ainda não foi importada. Importe esse dia: se a equipe bater, o PROMAX fica OK sozinho.' : 'Este mapa não está na 03.11.29 (procurei de ' + R.dataBR(S.conf.lidoDe) + ' a ' + R.dataBR(S.conf.lidoAte) + ').')) +
      (lendo ? vazio('Matriz do dia', 'Lendo as bases…') : erro ? '' : verMatriz(m, r, ix[CF.chaveMapa(m)] || {})) + '</div>';
  }
  // PC financeira: quando o mapa foi finalizado no financeiro e por quem (fase da 03.11.20)
  var FASES_1120 = { GERADO: 'Gerado', EMITIDO: 'Emitido', 'CARGA MONTADA': 'Carga montada', 'CARGA CONFERIDA': 'Carga conferida', CARREGADO: 'Carregado', 'SAIDA CDD/FAB': 'Saída do CDD', 'ENTRADA CDD/FAB': 'Entrada no CDD', 'PC FISICA': 'PC física' };
  function verFinanceiro(m, g) {
    var f = (S.conf.dados.pcFin || {})[CF.chaveMapa(m)], fs = (g.fases || []).map(function (x) { return x.replace(/_/g, ' '); }), ult = Object.keys(FASES_1120).filter(function (k) { return fs.indexOf(k) >= 0; }).pop();
    if (f) return '<p class="vm-fin ok"><b>PC financeira:</b> ' + (f[0] ? R.dataBR(f[0]) : 'sem data') + (f[1] ? ' às ' + esc(f[1]) : '') + ' · Usuário: <b>' + esc(f[2] || 'não informado') + '</b></p>';
    if (fs.indexOf('PC FINANCEIRA') >= 0) return '<p class="vm-fin ok"><b>PC financeira:</b> finalizado. Clique em Atualizar para ver a data e o usuário.</p>';
    if (fs.indexOf('NAO GERA CARREGAMENTO') >= 0) return '<p class="vm-fin"><b>PC financeira:</b> não tem, o mapa está como "Não gera carregamento" na 03.11.20.</p>';
    return '<p class="vm-fin"><b>PC financeira:</b> ' + (ult ? 'ainda não consta na 03.11.20 importada. Última etapa: ' + FASES_1120[ult] + '. Se já foi finalizado, importe a 03.11.20 mais nova.' : 'este mapa não está na 03.11.20 importada.') + '</p>';
  }
  // cidade e placa da matriz, e a placa de cada arquivo importado comparada com a dela
  function verMatriz(m, r, g) {
    var z = g.matriz, p = g.m031 || {}, x = g.px || {}, ro = S.conf.dados.router, i = ro ? ro.cols.indexOf('mapa') : -1;
    var bees = ro ? ro.linhas.filter(function (l) { return CF.chaveMapa(l[i]) === CF.chaveMapa(m); })[0] : null;
    var lista = [['Matriz', z && z.placa], ['03.11.20', p.placa], ['03.11.29', x.placa], ['Rotas do BEES', bees && bees[ro.cols.indexOf('placa')]], ['Planilha', r && r.placa]]
      .map(function (a) { return { de: a[0], placa: R.normPlaca(a[1] || '') }; });
    var com = lista.filter(function (a) { return a.placa; }), ref = com[0], outros = com.slice(1);
    var dif = outros.filter(function (a) { return a.placa !== ref.placa; });
    var data = (z && z.data) || p.data || x.data || (r && r.data) || '', mz = S.conf.dados.matriz;
    var temDia = data && mz.linhas.some(function (l) { return l[mz.cols.indexOf('data')] === data; });
    var mot = x.motCod || (r && r.mot_cod), xd = mot && LC.equipe(S.dados.xadrez, mot, data);
    var selo = !outros.length ? '' : dif.length ? '<span class="conf-tag t-FALTA">Placa diferente: ' + esc(dif.map(function (a) { return a.de; }).join(', ')) + '</span>' : '<span class="conf-tag t-OK">Placas iguais</span>';
    return '<section class="vm-cartao vm-matriz"><h3>Matriz do dia' + (z && z.data ? ' <small>' + R.dataBR(z.data) + '</small>' : '') + ' ' + selo + '</h3>' +
      (z ? '' : '<p>' + (data && !temDia ? 'A matriz de ' + R.dataBR(data) + ' não foi importada.' : 'Este mapa não está na matriz.') + (outros.length ? ' Comparei os outros arquivos com ' + (ref.de === 'Rotas do BEES' ? 'as ' : 'a ') + esc(ref.de) + '.' : '') + '</p>') + '<dl>' +
      (z ? '<dt>Cidade</dt><dd><b>' + esc(z.cidade || '—') + '</b>' + (xd && xd.cidade ? '<br><small>No Xadrez, o motorista é de ' + esc(xd.cidade) + '</small>' : '') + '</dd>' +
        '<dt>Motorista</dt><dd>' + esc(z.mot || '—') + '</dd>' : '') +
      '<dt class="vm-placas">Placa em cada arquivo</dt><dd class="vm-placas">' + (com.length ? lista.map(function (a) {
        return !a.placa ? (a.de === 'Matriz' ? '' : '<div><span>' + a.de + '</span><i>sem placa deste mapa</i></div>') :
          '<div><span>' + a.de + '</span><b>' + esc(a.placa) + '</b>' + seloPlaca(a.placa) + (a === ref ? '' : a.placa === ref.placa ? ' <em class="ok">✓ igual</em>' : ' <em class="dif">✗ diferente</em>') + '</div>';
      }).join('') : '—') + '</dd></dl></section>';
  }
  // quem ainda não tem código: o mapa vai só com o nome, e o código da variável entra depois
  function lerPessoa(txt, mot) { // código ou nome; null = código fora do cadastro
    var t = R.norm(txt), n = t.replace(/\D/g, ''), c;
    if (!/[A-Z]{2}/.test(t)) { c = n ? R.porCodigo(S.cad, Number(n), mot ? 'MOT' : 'AJ') : null; return n && !c ? null : c ? { cod: c.cod, nome: c.nome } : { cod: null, nome: '' }; }
    var l = S.cad.lista.filter(function (x) { return R.norm(x.nome) === t; });
    c = l.filter(function (x) { return x.funcao === (mot ? 'MOTORISTA' : 'AJUDANTE'); })[0] || (mot ? null : l[0]);
    return c ? { cod: c.cod, nome: c.nome } : { cod: null, nome: t };
  }
  function parecido(nome, mot) { var c = R.porNome(S.cad, nome, mot ? 'MOT' : 'AJ'); return c && c.funcao === (mot ? 'MOTORISTA' : 'AJUDANTE') ? c : null; }
  function pessoasSemCodigo() {
    var g = {}, visto = {};
    S.dados.registros.concat((S.plan && S.plan.regs) || []).forEach(function (r) {
      if (r.excluido || visto[r.id]) return; visto[r.id] = 1; if (!podeEditar(r.data) || compFechada(R.competencia(r.data, diaIni()))) return;
      R.CAMPOS_PESSOA.forEach(function (k) {
        var n = R.norm(r[k + '_nome']), mot = k.indexOf('mot') === 0; if (!n || r[k + '_cod'] != null) return;
        var c = (mot ? 'M|' : 'A|') + n; (g[c] = g[c] || { chave: c, nome: n, mot: mot, l: [] }).l.push({ r: r, k: k });
      });
    });
    return Object.keys(g).map(function (c) { return g[c]; }).sort(function (a, b) { return a.nome < b.nome ? -1 : 1; });
  }
  function lancSemCodigo() {
    var el = $('#lcSemCod'); if (!el || el.contains(document.activeElement) && document.activeElement.value) return;
    var l = pessoasSemCodigo();
    if (!l.length) { el.innerHTML = ''; return; }
    el.innerHTML = '<details class="lc-semcod"' + (S.semCodAberto ? ' open' : '') + '><summary><b>Sem código (' + l.length + ')</b> <small>pessoas lançadas só com o nome</small></summary><p class="conf-ajuda">Quando tiver o código da variável, digite aqui: ele entra em todos os mapas da pessoa de uma vez.</p>' +
      l.map(function (p, i) {
        var s = parecido(p.nome, p.mot), ms = p.l.map(function (x) { return x.r; }).sort(function (a, b) { return a.data < b.data ? 1 : -1; });
        return '<form class="lc-sc" data-sc="' + i + '"><span><b>' + esc(p.nome) + '</b> <small>' + (p.mot ? 'motorista' : 'ajudante') + ' · ' + p.l.length + (p.l.length === 1 ? ' mapa: ' : ' mapas: ') + esc(ms.slice(0, 4).map(function (r) { return r.mapa + ' (' + R.dataBR(r.data).slice(0, 5) + ')'; }).join(', ')) + (ms.length > 4 ? '…' : '') + '</small></span>' +
          '<input inputmode="numeric" maxlength="5" placeholder="código" aria-label="Código de ' + esc(p.nome) + '"' + (S.semCodGravando ? ' disabled' : '') + '><button class="btn pequeno principal"' + (S.semCodGravando ? ' disabled' : '') + '>' + (S.semCodGravando === p.chave ? 'Gravando…' : 'Colocar o código') + '</button>' +
          (s ? '<small class="lc-sc-dica">Pode ser ' + s.cod + ' - ' + esc(s.nome) + '</small>' : '') + '</form>';
      }).join('') + '</details>';
    $('details', el).addEventListener('toggle', function () { S.semCodAberto = this.open; });
    $$('[data-sc]', el).forEach(function (f) { f.addEventListener('submit', function (ev) { ev.preventDefault(); porCodigoEm(l[+f.dataset.sc], Number($('input', f).value.replace(/\D/g, ''))); }); });
  }
  // mapas do motorista em que falta ajudante da equipe do Xadrez: digitar o código já põe na linha da planilha
  function mapasDoMotorista(cod) {
    var atual = R.competencia(R.hojeISO(), diaIni()), de = compMais(atual, -1), visto = {}; if (S.comp < de) de = S.comp;
    return S.dados.registros.concat((S.plan && S.plan.regs) || []).filter(function (r) {
      if (r.excluido || visto[r.id] || Number(r.mot_cod) !== cod || r.mot_cod == null || R.competencia(r.data, diaIni()) < de || !podeEditar(r.data)) return false;
      return (visto[r.id] = 1);
    }).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : String(a.mapa) < String(b.mapa) ? -1 : 1; });
  }
  function mesmoAj(a, b) { return a.cod != null && b.cod != null ? Number(a.cod) === Number(b.cod) : R.norm(a.nome) === R.norm(b.nome); }
  function faltaNoMapa(r) { // quem é da equipe do Xadrez e não está na linha; quem foi substituído não conta como falta
    if (R.terceirizado(r)) return [];
    var x = LC.equipe(S.dados.xadrez, r.mot_cod, r.data), tem = R.ajudantes(r);
    var fixos = !x ? [] : ['aj1', 'aj2', 'aj3'].filter(function (k) { return x[k + '_cod'] != null || x[k + '_nome']; }).map(function (k) {
      var c = x[k + '_cod'] != null ? R.porCodigo(S.cad, x[k + '_cod'], 'AJ') : null; return { cod: x[k + '_cod'], nome: (c && c.nome) || x[k + '_nome'] || '' }; });
    return tem.length + (r.mot2_cod != null || r.mot2_nome ? 1 : 0) >= fixos.length ? [] : fixos.filter(function (f) { return !tem.some(function (t) { return mesmoAj(f, t); }); });
  }
  function outroMapaNoDia(p, r) { // a pessoa já está com outro motorista neste dia?
    return S.dados.registros.concat((S.plan && S.plan.regs) || []).filter(function (o) {
      return !o.excluido && o.id !== r.id && o.data === r.data && Number(o.mot_cod) !== Number(r.mot_cod) && R.ajudantes(o).some(function (a) { return mesmoAj(a, p); }); })[0];
  }
  function lancFalta(cods, mapa, aberto) {
    var el = $('#lcFalta'); if (!el) return;
    var F = S.lancFt = S.lancFt || { feitos: {}, todos: false, gravando: '' }, ch = cods.join();
    if (F.ch !== ch) { F.ch = ch; F.feitos = {}; F.todos = false; F.aberto = null; }
    F.args = [cods, mapa, aberto];
    var todos = []; cods.forEach(function (c) { todos = todos.concat(mapasDoMotorista(c)); });
    var faltam = todos.filter(function (r) { return faltaNoMapa(r).length || (!R.ajudantes(r).length && !R.terceirizado(r) && r.mot2_cod == null && !r.mot2_nome); });
    var l = F.todos ? todos : todos.filter(function (r) { return faltam.indexOf(r) >= 0 || F.feitos[r.id] || (mapa && String(r.mapa) === mapa); });
    if (mapa) l = l.filter(function (r) { return String(r.mapa) === mapa; }).concat(l.filter(function (r) { return String(r.mapa) !== mapa; }));
    if (!todos.length || (!l.length && !aberto)) { el.innerHTML = ''; F.foto = ''; return; }
    var px = lancIndice().promax, mudo = F.gravando ? ' disabled' : '', c0 = R.porCodigo(S.cad, cods[0], 'MOT');
    var h = '<details class="lc-falta"' + ((F.aberto == null ? aberto : F.aberto) ? ' open' : '') + '><summary><b>' + esc(cods.length > 1 ? 'Motoristas deste mapa' : cods[0] + ' - ' + ((c0 && c0.nome) || 'motorista')) + ': ' +
      (faltam.length ? faltam.length + (faltam.length === 1 ? ' mapa com ajudante faltando' : ' mapas com ajudante faltando') : 'nenhum mapa com ajudante faltando') + '</b></summary>' +
      '<p class="conf-ajuda">Digite o código do ajudante e aperte Enter: ele entra direto no mapa, na Planilha Operacional. O botão azul é quem está no Xadrez e não está no mapa.</p>' + l.map(function (r) {
        var aj = R.ajudantes(r), f = faltaNoMapa(r), feito = F.feitos[r.id], cheio = aj.length >= 4, p = px && px.mapas[CF.chaveMapa(r.mapa)];
        return '<form class="lc-ft' + (mapa && String(r.mapa) === mapa ? ' este' : '') + '" data-ft="' + esc(r.id) + '"><span><b>' + R.dataBR(r.data).slice(0, 5) + ' · ' + esc(r.mapa || 'sem mapa') + '</b> ' + (aj.length ? aj.map(function (a) { return esc((a.cod == null ? 'sem código' : a.cod) + ' - ' + a.nome); }).join(' · ') : '<i>sem ajudante</i>') +
          (feito ? ' <em>✓ ' + esc(R.primeirosNomes(feito.nome)) + ' incluído</em> <button type="button" class="btn pequeno" data-ftdes' + mudo + '>Desfazer</button>' : '') +
          (p && f.length ? '<small>Na 03.11.29: ' + (p.ajs.length ? esc(p.ajs.join(' e ')) : 'sem ajudante') + '</small>' : '') + '</span>' +
          (cheio ? '' : f.map(function (a, i) { var o = outroMapaNoDia(a, r); return '<span class="lc-ft-x"><button type="button" class="btn pequeno principal" data-ftx="' + i + '"' + mudo + '>+ ' + esc((a.cod == null ? '' : a.cod + ' ') + R.primeirosNomes(a.nome)) + '</button>' + (o ? '<small>está no ' + esc(o.mapa) + ' neste dia</small>' : '') + '</span>'; }).join('') +
            '<input maxlength="60" placeholder="código" aria-label="Código do ajudante para o mapa ' + esc(r.mapa) + '"' + mudo + '><button class="btn pequeno"' + mudo + '>' + (F.gravando === r.id ? 'Gravando…' : 'Incluir') + '</button>') + '</form>';
      }).join('') + (todos.length > l.length || F.todos ? '<button type="button" class="btn pequeno" id="lcFtTodos">' + (F.todos ? 'Ver só os que faltam' : 'Ver todos os ' + todos.length + ' mapas dele') + '</button>' : '') + '</details>';
    if (h === F.foto && el.firstChild) return; // nada mudou: não mexe no que está sendo digitado
    var dig = {}, foco = el.contains(document.activeElement) && document.activeElement.closest('[data-ft]');
    foco = foco && foco.dataset.ft; $$('[data-ft] input', el).forEach(function (i) { dig[i.closest('[data-ft]').dataset.ft] = i.value; });
    el.innerHTML = F.foto = h;
    $('details', el).addEventListener('toggle', function () { F.aberto = this.open; });
    if ($('#lcFtTodos')) $('#lcFtTodos').addEventListener('click', function () { F.todos = !F.todos; lancFalta.apply(null, F.args); });
    $$('[data-ft]', el).forEach(function (f) {
      var id = f.dataset.ft, i = $('input', f);
      if (i) { i.value = dig[id] || ''; if (foco === id) i.focus(); }
      f.addEventListener('submit', function (ev) {
        ev.preventDefault(); if (!i.value.trim()) return;
        var p = lerPessoa(i.value, false);
        if (!p) { aviso('Não existe ajudante com o código ' + i.value.trim() + ' em Colaboradores. Se for motorista que foi de ajudante, use Editar linha.', 'erro'); i.select(); return; }
        incluirAjudante(id, p);
      });
      $$('[data-ftx]', f).forEach(function (b) { b.addEventListener('click', function () { incluirAjudante(id, faltaNoMapa(registroPorId(id))[+b.dataset.ftx]); }); });
      if ($('[data-ftdes]', f)) $('[data-ftdes]', f).addEventListener('click', function () {
        var r = registroPorId(id), a = F.feitos[id], n = copia(r), k = R.ajudantes(r).filter(function (x) { return mesmoAj(x, a); })[0];
        if (k) { n[k.slot + '_cod'] = null; n[k.slot + '_nome'] = ''; n.obs = a.obs; }
        gravarFalta(n, 'Mapa ' + r.mapa + ' voltou como estava.', function () { delete F.feitos[id]; });
      });
    });
  }
  function gravarFalta(n, msg, depois) {
    var F = S.lancFt; if (F.gravando) return; F.gravando = n.id; if (F.args) lancFalta.apply(null, F.args);
    function fim() { F.gravando = ''; if (S.tela === 'lancamento' && S.lancPrevia) { S.lancPrevia(); lancLista(); } }
    salvarRegistro(n, msg).then(function () {
      depois(); $$('#lcFalta [data-ft] input').forEach(function (i) { if (i.closest('[data-ft]').dataset.ft === n.id) i.value = ''; }); fim();
      var fs = $$('#lcFalta [data-ft]'), k = fs.map(function (f) { return f.dataset.ft; }).indexOf(n.id), prox = fs.slice(k + 1).concat(fs.slice(0, k + 1)).filter(function (f) { return $('.principal', f); })[0];
      if (prox && $('input', prox)) $('input', prox).focus(); // já fica pronto para o próximo mapa que falta
    }, fim);
  }
  function incluirAjudante(id, p) {
    var r = registroPorId(id), F = S.lancFt; if (!r || !p || F.gravando || mesFechado(r)) return;
    if (R.ajudantes(r).some(function (a) { return mesmoAj(a, p); })) { aviso(p.nome + ' já está no mapa ' + r.mapa + '.', 'erro'); return; }
    var k = ['aj1', 'aj2', 'aj3', 'aj4'].filter(function (s) { return r[s + '_cod'] == null && !r[s + '_nome']; })[0], o = outroMapaNoDia(p, r);
    if (!k) { aviso('O mapa ' + r.mapa + ' já tem 4 ajudantes.', 'erro'); return; }
    (o ? confirmar(p.nome + ' já está no mapa ' + o.mapa + ' deste dia, com ' + (R.primeirosNomes(o.mot_nome) || 'outro motorista') + '. Incluir também no ' + r.mapa + '?', 'Incluir') : Promise.resolve(true)).then(function (ok) {
      if (!ok) return;
      var n = copia(r); n[k + '_cod'] = p.cod; n[k + '_nome'] = p.nome; if (R.terceirizado(n)) n.obs = comTerc(n.obs, false);
      gravarFalta(n, (p.cod == null ? '' : p.cod + ' - ') + p.nome + ' entrou no mapa ' + r.mapa + '.', function () { F.feitos[id] = { cod: p.cod, nome: p.nome, obs: r.obs }; });
    });
  }
  function porCodigoEm(p, cod) {
    if (!cod || S.semCodGravando) { if (!cod) aviso('Digite o código de ' + p.nome + '.', 'erro'); return; }
    var fn = p.mot ? 'MOTORISTA' : 'AJUDANTE', c = S.dados.colaboradores.filter(function (x) { return R.norm(x.funcao) === fn && Number(x.cod) === cod; })[0], q = p.l.length + (p.l.length === 1 ? ' mapa' : ' mapas');
    var passo = c ? (R.nomesConferem(c.nome, p.nome) ? Promise.resolve(true) : confirmar('O código ' + cod + ' é de ' + c.nome + '. Trocar ' + p.nome + ' por ' + c.nome + ' em ' + q + '?', 'Trocar'))
      : confirmar('O código ' + cod + ' ainda não está em Colaboradores. Cadastrar ' + p.nome + ' como ' + fn.toLowerCase() + ' com este código e colocar em ' + q + '?', 'Cadastrar e colocar');
    passo.then(function (ok) {
      if (!ok) return;
      var nome = c ? c.nome : p.nome, novo = { cod: cod, nome: nome, funcao: fn, status: 'Ativo' }, feitos = 0;
      S.semCodGravando = p.chave; if (document.activeElement) document.activeElement.blur(); lancSemCodigo();
      return (c ? Promise.resolve() : Api.salvarColaboradores([novo], 'Incluído ' + fn + ' ' + cod + ' ' + nome).then(function () { S.dados.colaboradores = S.dados.colaboradores.concat([novo]); S.recarregar = true; recalcular(); }))
        .then(function () {
          var porId = {}; p.l.forEach(function (x) { (porId[x.r.id] = porId[x.r.id] || { r: x.r, ks: [] }).ks.push(x.k); });
          return Object.keys(porId).reduce(function (a, id) { return a.then(function () {
            var n = copia(porId[id].r); porId[id].ks.forEach(function (k) { n[k + '_cod'] = cod; n[k + '_nome'] = nome; });
            return salvarRegistro(n, 'Código ' + cod + ' em ' + nome + ', mapa ' + n.mapa + '.').then(function () { feitos++; });
          }); }, Promise.resolve());
        }).then(function () {
          lanc().linhas.forEach(function (r) { ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) { if (r[k + '_cod'] == null && R.norm(r[k + '_nome']) === p.nome && (k.indexOf('mot') === 0) === p.mot) { r[k + '_cod'] = cod; r[k + '_nome'] = nome; } }); });
          guardarLanc(); aviso('Código ' + cod + ' colocado em ' + nome + ': ' + feitos + (feitos === 1 ? ' mapa.' : ' mapas.'), 'ok');
        }).catch(function (e) { aviso((feitos ? 'Parou depois de ' + feitos + ' mapas. ' : '') + (e && e.message || e) + ' Tente de novo: só entra o que faltou.', 'erro'); })
        .then(function () { S.semCodGravando = ''; if (S.tela === 'lancamento') { lancLista(); if (S.lancPrevia) S.lancPrevia(); } });
    });
  }
  function telaLancamento() {
    var L = lanc();
    carregarConferencia(); // só lê de novo se mudou a competência
    lerPlanilhaToda();
    $('#conteudo').innerHTML = '<div class="pagina lanc">' +
      '<div class="ferr-simples"><div><h2 style="margin:0;font-size:18px">Lançamento rápido</h2>' +
      '<p class="conf-ajuda">Os arquivos importados na <b>Conferência</b> já valem aqui. Digite só o <b>mapa</b>, confira e clique em <b>Adicionar</b> (ou aperte Enter). O motorista e os ajudantes vêm da <b>03.11.29</b>; a data, a placa e a recarga vêm das bases. O Promax guarda só 2 ajudantes: se houver um terceiro, digite o código dele na lista. Motorista que saiu como ajudante vai no <b>Motorista 2</b>. Se o mapa não estiver na 03.11.29, digite o código do motorista, e os ajudantes vêm do Xadrez. Quem ainda não tem código pode ir só com o <b>nome</b>, no motorista e nos ajudantes da lista.</p></div>' +
      '<div class="acoes"><button class="btn" id="lcAnotar">+ Anotação</button><button class="btn" id="lcImportar">' + icone('subir') + 'Importar arquivos</button></div></div>' +
      '<div class="lanc-bases" id="lcBases"></div>' +
      '<form class="lanc-barra" id="lcForm" autocomplete="off">' +
      '<label>Mapa<input id="lcMapa" inputmode="numeric" maxlength="6" placeholder="000000"></label>' +
      '<label>Motorista (código ou nome)<input id="lcMot" maxlength="60"></label>' +
      '<label>Emissão<input id="lcEmissao" class="lanc-emissao" type="date" readonly tabindex="-1"></label>' +
      '<button class="btn principal" type="submit" id="lcBotao">Adicionar</button>' +
      '<div class="lanc-previa" id="lcPrevia" aria-live="polite"></div><div class="lanc-px" id="lcPx" aria-live="polite"></div><div id="lcAnot" class="anots" aria-live="polite"></div><div id="lcSinal" aria-live="polite"></div><div id="lcCentral" aria-live="polite"></div></form><div id="lcFalta"></div><div class="lanc-conf" id="lcConf" aria-live="polite"></div>' +
      '<div id="lcSemCod"></div><div id="lcPromax"></div><div id="lcLista"></div></div>';
    $('#lcImportar').addEventListener('click', abrirImportarBases);
    $('#lcAnotar').addEventListener('click', function () { formAnotacao(null, anotDaLinha(lancDigitado())); });
    var iM = $('#lcMapa'), iC = $('#lcMot'), iD = $('#lcEmissao'), forcar = '', repetir = '', dataDe = '', motDe = '';
    // data de emissão do mapa (03.11.20); sem ela, diz de onde veio a data
    function emissao(m) {
      var pronto = m.length === 6 && S.conf && !S.conf.carregando, b = pronto ? LC.buscar(lancIndice(), m) : null;
      var digitar = !!pronto && !(b && b.data) && !(b && b.fora && forcar !== m);
      if (!digitar) { iD.value = (b && b.data) || ''; dataDe = ''; }
      else if (dataDe !== m) { iD.value = S.lancData || ''; dataDe = m; } // começa com a última data digitada
      iD.readOnly = !digitar; iD.tabIndex = digitar ? 0 : -1;
      iD.className = 'lanc-emissao' + (b && b.emissao ? ' ok' : pronto ? ' alerta' : '');
      iD.title = b && b.emissao ? 'Emissão na 03.11.20' : b && b.data ? 'O mapa não está na 03.11.20. Esta data é da ' + (b.dataMatriz ? 'matriz' : '03.11.29') + '.' : digitar ? 'Mapa sem data nas bases importadas: digite a data' : '';
    }
    function placaXadrez(c) { var x = c && LC.equipe(S.dados.xadrez, c.cod, iD.value); return R.normPlaca((x && x.placa) || ''); }
    // põe no campo o motorista da 03.11.29; o que foi digitado à mão não é trocado
    function motoristaPromax(m) {
      var b = m.length === 6 && S.conf && !S.conf.carregando ? LC.buscar(lancIndice(), m) : null;
      if (iC.dataset.auto && motDe !== m) { iC.value = ''; delete iC.dataset.auto; }
      if (m.length < 6) motDe = '';
      if (!b || !b.pxMot || motDe === m || iC.value || (b.fora && forcar !== m)) return;
      motDe = m; iC.value = b.pxMot; iC.dataset.auto = '1';
    }
    // quem vai entrar como ajudante, para conferir antes de adicionar
    function codNome(cod, nome) { return '<b>' + esc(cod) + '</b> - ' + esc(nome); }
    function ajudantesTxt(b, c) {
      var r = { mot_cod: c.cod, data: (b && b.data) || iD.value, placa: '-' }, px = lancEquipePromax(r, b); if (!px) lancEquipe(r);
      var l = ['aj1', 'aj2', 'aj3'].filter(function (k) { return r[k + '_cod'] != null; }).map(function (k) { return codNome(r[k + '_cod'], r[k + '_nome'] || '(fora do cadastro)'); });
      return '<br>' + (l.join('<br>') || 'Sem ajudante') + ' <small>(' + (px ? '03.11.29' : 'Xadrez') + ')</small>';
    }
    // mapa já lançado sem PROMAX: um clique marca na linha que já está na planilha, sem lançar de novo
    function botaoPromax(m) {
      var l = linhasNaPlanilha(m), falta = l.filter(function (r) { return r.promax !== 'OK'; }), el = $('#lcPx'), des = S.lancPx && S.lancPx.mapa === m ? S.lancPx : null;
      $('#lcPrevia').classList.toggle('com-px', !!l.length);
      if (des && des.gravando) { el.innerHTML = '<button type="button" class="btn px" disabled>Gravando…</button>'; return; }
      el.innerHTML = !l.length ? '' : falta.length ? '<button type="button" class="btn px" id="lcPxOk">✓ PROMAX OK</button><small>marca na Planilha Operacional</small>'
        : '<span class="lanc-px-ok">✓ PROMAX OK</span>' + (des ? '<button type="button" class="btn pequeno" id="lcPxDes">Desfazer</button>' : '<small>já está na Planilha Operacional</small>');
      function gravar(linhas, msg, antes) {
        S.lancPx = { mapa: m, gravando: true }; botaoPromax(m);
        linhas.reduce(function (p, r) { return p.then(function () { return salvarRegistro(r, msg); }); }, Promise.resolve())
          .then(function () { S.lancPx = antes ? { mapa: m, antes: antes } : null; }, function () { S.lancPx = null; })
          .then(function () { if (S.tela !== 'lancamento' || !S.lancPrevia) return; S.lancPrevia(); lancLista(); if (R.normMapa($('#lcMapa').value) === m) { $('#lcMapa').focus(); $('#lcMapa').select(); } });
      }
      if ($('#lcPxOk')) $('#lcPxOk').addEventListener('click', function () {
        var c = S.conf && S.conf.dados ? CF.compararPromax(falta[0], lancIndice().promax) : null;
        gravar(falta.map(function (r) { return Object.assign(copia(r), { promax: 'OK', obs: obsSemPromax(r) }); }),
          'Mapa ' + m + ' ficou com PROMAX OK' + (c && c.st === 'DIF' ? ', mas na 03.11.29 está diferente: ' + c.txt : '') + '.', falta.map(copia));
      });
      if ($('#lcPxDes')) $('#lcPxDes').addEventListener('click', function () {
        gravar(l.filter(function (r) { return des.antes.some(function (a) { return a.id === r.id; }); }).map(function (r) {
          var a = des.antes.filter(function (x) { return x.id === r.id; })[0];
          return Object.assign(copia(r), { promax: a.promax, obs: a.obs });
        }), 'O PROMAX do mapa ' + m + ' voltou como estava.');
      });
    }
    // equipe do motorista no Xadrez, só para ver
    function cartaoXadrez(cod, data) {
      var x = LC.equipe(S.dados.xadrez, cod, data), c = R.porCodigo(S.cad, Number(cod), 'MOT'), nome = (c && c.nome) || (x && x.mot_nome) || '';
      if (!c && !x) return '';
      var aj = !x ? [] : ['aj1', 'aj2', 'aj3'].filter(function (k) { return x[k + '_cod'] != null || x[k + '_nome']; }).map(function (k) {
        var a = x[k + '_cod'] != null ? R.porCodigo(S.cad, x[k + '_cod'], 'AJ') : null; return codNome(x[k + '_cod'] == null ? 'sem código' : x[k + '_cod'], (a && a.nome) || x[k + '_nome'] || ''); });
      return '<div class="lc-xadrez"><small>Xadrez' + (x && x.mes ? ' de ' + esc(R.nomeCompetencia(x.mes)) : '') + ' · só para ver</small>Motorista: ' + codNome(cod, nome) + '<br>' +
        (!x ? 'Este motorista não está no Xadrez.' : (aj.map(function (a, i) { return 'Ajudante ' + (i + 1) + ': ' + a; }).join('<br>') || 'Sem ajudante no Xadrez') + (x.placa ? '<br>Placa: <b>' + esc(R.normPlaca(x.placa)) + '</b>' : '')) + '</div>';
    }
    function soNome() { var p = /[A-Za-zÀ-ú]{2}/.test(iC.value) ? lerPessoa(iC.value, true) : null; return p && p.nome ? p : null; } // digitou o nome em vez do código
    // o mapa como vai entrar, com a equipe da 03.11.29 ou do Xadrez
    function lancDigitado() {
      var m = R.normMapa(iM.value), pronto = S.conf && !S.conf.carregando, b = m.length === 6 && pronto ? LC.buscar(lancIndice(), m) : null, sn = soNome(), n = iC.value.replace(/\D/g, '');
      return prevista(m.length === 6 ? m : '', b, sn || (n ? R.porCodigo(S.cad, Number(n), 'MOT') : null), iD.value);
    }
    function previa() {
      previaLanc();
      var m = R.normMapa(iM.value), l = m.length === 6 ? linhasNaPlanilha(m) : [];
      $('#lcAnot').innerHTML = htmlAnot((l.length ? l : [lancDigitado()]).reduce(function (a, r) { return a.concat(anotDe(ctxLinha(r))); }, []));
    }
    function previaLanc() {
      motoristaPromax(R.normMapa(iM.value));
      emissao(R.normMapa(iM.value));
      var m = R.normMapa(iM.value), el = $('#lcPrevia'), sn = soNome(), n = sn ? (sn.cod == null ? '' : String(sn.cod)) : iC.value.replace(/\D/g, '');
      $('#lcConf').innerHTML = conferirMapa(m);
      if (m.length === 6) lerPlanilhaToda();
      if (repetir !== m) repetir = '';
      var jaTem = m.length === 6 && !!naPlanilha(m);
      var naP = jaTem ? linhasNaPlanilha(m) : [], edP = naP.filter(function (r) { return podeEditar(r.data); });
      var bx = m.length === 6 && S.conf && !S.conf.carregando ? LC.buscar(lancIndice(), m) : null, sx = !n && !sn && !jaTem ? lancSugestao(bx) : null;
      var mots = (n && !(jaTem && iC.dataset.auto) ? [Number(n)] : jaTem ? naP.map(function (r) { return r.mot_cod; }) : [sx && sx.cod]).filter(function (c, i, l) { return c != null && l.indexOf(c) === i; });
      $('#lcSinal').innerHTML = sinalPlanilha(m) + '<div class="lc-lado"><div class="lc-botoes">' + edP.map(function (r) {
        return '<button type="button" class="btn pequeno principal" data-lcedit="' + esc(r.id) + '">' + '✎ Editar a linha' + (edP.length > 1 ? ' de ' + esc(R.primeirosNomes(r.mot_nome) || 'sem motorista') : ' do mapa') + '</button>'; }).join('') + (jaTem ? '<button type="button" class="btn pequeno" id="lcSegunda">Foi feito por duas equipes? Incluir a 2ª</button>' : '') + '</div>' + mots.map(function (c) { return cartaoXadrez(c, naP[0] ? naP[0].data : (bx && bx.data) || iD.value); }).join('') + '</div>';
      if (!$('#lcSinal .btn, #lcSinal .lc-xadrez')) $('#lcSinal').innerHTML = sinalPlanilha(m);
      $$('#lcSinal [data-lcedit]').forEach(function (x) { x.addEventListener('click', function () {
        var r = linhasNaPlanilha(m).filter(function (y) { return y.id === x.dataset.lcedit; })[0];
        if (r) abrirFormRegistro(r, null, function () { if (S.tela === 'lancamento' && S.lancPrevia) { S.lancPrevia(); lancLista(); $('#lcMapa').focus(); $('#lcMapa').select(); } });
      }); });
      if (jaTem) $('#lcSegunda').addEventListener('click', function () { novaSegundaEquipe(naPlanilha(m)); });
      botaoPromax(m);
      lancFalta(mots.map(Number), jaTem ? m : '', (!!n && !iC.dataset.auto && m.length < 6) || jaTem);
      $('#lcCentral').innerHTML = sinalCentral(m);
      if ($('#lcVerPedido')) $('#lcVerPedido').addEventListener('click', function () { abrirCentralChat(m); });
      iM.classList.toggle('ja', jaTem); $('#lcBotao').textContent = jaTem && repetir ? 'Pôr na lista mesmo assim' : 'Adicionar';
      if (m.length < 6) { el.innerHTML = ''; iC.placeholder = ''; return; }
      if (!S.conf || S.conf.carregando) { el.textContent = 'Lendo as bases…'; return; }
      var b = LC.buscar(lancIndice(), m), sug = lancSugestao(b), ja = L.linhas.some(function (r) { return r.mapa === m; });
      iC.placeholder = sug ? String(sug.cod) : '';
      if (ja) { el.innerHTML = '<span class="conf-tag t-FALTA">Já está na lista</span>'; return; }
      if (jaTem && repetir !== m) { // já lançado: aqui vale a equipe da planilha, não a do Xadrez
        el.innerHTML = naP.map(function (r) {
          function l(ks) { return ks.filter(function (k) { return r[k + '_cod'] != null || r[k + '_nome']; }).map(function (k) { return codNome(r[k + '_cod'] == null ? 'sem código' : r[k + '_cod'], r[k + '_nome'] || '(sem nome)'); }); }
          return '<b>' + R.dataBR(r.data) + '</b> · <b>' + esc(r.placa || 'sem placa') + '</b> <small>(na planilha)</small><br>' + (l(['mot', 'mot2']).join('<br>') || 'Sem motorista') + '<br>' + (l(['aj1', 'aj2', 'aj3', 'aj4']).join('<br>') || (R.terceirizado(r) ? 'Ajudantes terceirizados' : 'Sem ajudante'));
        }).join('<br>');
        return;
      }
      if (!b) {
        var cx = n ? R.porCodigo(S.cad, Number(n), 'MOT') : sn, px = placaXadrez(cx);
        el.innerHTML = '<span class="conf-tag">Não achei nas bases</span> ' + (!n && !sn ? 'Digite o motorista e a data.' : !cx ? 'Código ' + esc(n) + ' não está no cadastro' :
          '<b>' + esc(px || 'sem placa no Xadrez') + '</b>' + (px ? ' (Xadrez)' : '') + (iD.value ? '' : ' · falta a data') + '<br>' + codNome(cx.cod == null ? 'sem código' : cx.cod, cx.nome) + ajudantesTxt(b, cx));
        return;
      }
      if (b.fora && forcar !== m) {
        el.innerHTML = '<span class="conf-tag t-FALTA">' + esc(b.fora) + ' · não entra na ROTINA</span> ' + esc([b.placa, b.motNome].filter(Boolean).join(' · ')) +
          ' <button type="button" class="btn pequeno" id="lcForcar">Incluir mesmo assim</button>';
        $('#lcForcar').addEventListener('click', function () { forcar = m; previa(); iC.focus(); });
        return;
      }
      var c = n ? R.porCodigo(S.cad, Number(n), 'MOT') : sn || sug, pb = b.placa || placaXadrez(c);
      el.innerHTML = (jaTem ? '<small>Se puser na lista, vai assim:</small><br>' : '') + '<b>' + (b.data ? R.dataBR(b.data) : 'sem data') + '</b> · <b>' + esc(pb || 'sem placa') + '</b>' + (pb && !b.placa ? ' (Xadrez)' : '') + (b.cidade ? ' · ' + esc(b.cidade) : '') +
        (b.recarga ? ' <span class="conf-tag">RECARGA</span>' : '') + (b.naoGera ? ' <span class="conf-tag t-FALTA">Não gera carregamento</span>' : '') +
        '<br>' + (n ? (c ? codNome(c.cod, c.nome) : 'Código ' + esc(n) + ' não está no cadastro') : (sn ? codNome('sem código', sn.nome) : c ? codNome(c.cod, c.nome) + ' <small>(da base, Enter usa este)</small>' : (b.motNome ? 'Na base: ' + esc(b.motNome) : ''))) + (c ? ajudantesTxt(b, c) : '');
    }
    S.lancPrevia = previa;
    iM.addEventListener('input', previa); iC.addEventListener('input', function () { delete iC.dataset.auto; previa(); }); iC.addEventListener('focus', function () { iC.select(); }); iD.addEventListener('input', previa);
    $('#lcForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var m = R.normMapa(iM.value);
      if (m.length !== 6) { aviso('O mapa precisa ter 6 números.', 'erro'); iM.focus(); return; }
      if (!S.conf || S.conf.carregando) { aviso('Espere um instante: ainda estou lendo as bases.'); return; }
      if (L.linhas.some(function (r) { return r.mapa === m; })) { aviso('O mapa ' + m + ' já está na lista.', 'erro'); iM.select(); return; }
      if (repetir !== m && naPlanilha(m)) { // já lançado: só vai para a lista se a pessoa insistir
        repetir = m; previa(); iM.focus(); iM.select();
        aviso('O mapa ' + m + ' já está na Planilha Operacional. Para corrigir, clique em Editar a linha do mapa.', 'erro'); return;
      }
      var b = LC.buscar(lancIndice(), m);
      if (b && b.fora && forcar !== m) { // spot e freteiro não entram: anota e segue para o próximo
        if (!L.fora.some(function (x) { return x.mapa === m; })) L.fora.push({ mapa: m, tipo: b.fora });
        guardarLanc(); lancLista(); previa(); iM.focus(); iM.select();
        aviso('Mapa ' + m + ' é ' + b.fora + ' e não entra na ROTINA.', 'erro'); return;
      }
      var sn = soNome(), n = sn ? (sn.cod == null ? '' : String(sn.cod)) : iC.value.replace(/\D/g, ''), sug = lancSugestao(b);
      if (!n && !sn && document.activeElement === iM) { previa(); iC.focus(); return; }
      if (!n && !sn && !sug) { aviso('Digite o código ou o nome do motorista.', 'erro'); iC.focus(); return; }
      var c = n ? R.porCodigo(S.cad, Number(n), 'MOT') : sn || sug;
      if (!c) { aviso('Código ' + n + ' não está no cadastro.', 'erro'); iC.focus(); iC.select(); return; }
      if (!iD.readOnly) { // mapa sem data nas bases: a data é digitada
        if (document.activeElement === iC || document.activeElement === iM) { iD.focus(); return; }
        if (!iD.value) { aviso('Digite a data do mapa.', 'erro'); iD.focus(); return; }
        if (!(iD.value >= '2020-01-01' && iD.value <= '2099-12-31')) { aviso('Confira o ano da data.', 'erro'); iD.focus(); return; }
        S.lancData = iD.value;
      }
      var r = { mapa: m, data: iD.readOnly ? '' : iD.value, placa: '', mot_cod: c.cod, mot_nome: c.nome, mot2_cod: null, mot2_nome: '', aj3_cod: null, aj3_nome: '', promax: '', obs: '' };
      lancDasBases(r, b); if (!lancEquipePromax(r, b)) lancEquipe(r);
      L.linhas.unshift(r);
      L.fora = L.fora.filter(function (x) { return x.mapa !== m; });
      forcar = ''; repetir = ''; guardarLanc(); lancLista();
      iM.value = ''; iC.value = ''; delete iC.dataset.auto; dataDe = ''; motDe = ''; previa(); iM.focus();
    });
    lancAtualizar();
    iM.focus();
  }
  // chamado quando as bases terminam de carregar: não mexe no que está sendo digitado
  function lancAtualizar() {
    var el = $('#lcBases'); if (!el) return;
    if (!S.conf || S.conf.carregando) el.innerHTML = '<span>Lendo as bases…</span>';
    else if (S.conf.erro) el.innerHTML = '<div class="conf-erro"><b>Não consegui ler as bases.</b> ' + esc(S.conf.erro) + '</div>';
    else {
      var c = S.conf, d = c.dados;
      el.innerHTML = [['m031120', '03.11.20 (data)'], ['matriz', 'Matriz (placa, recarga, spot)'], ['m031129', '03.11.29 (Promax)']].map(function (t) {
        var b = d[t[0]] || { cols: ['data'], linhas: [] }, i = b.cols.indexOf('data'), max = '';
        b.linhas.forEach(function (l) { if (l[i] <= c.lidoAte && l[i] > max) max = l[i]; });
        return '<span class="' + (max ? '' : 'vazia') + '"><b>' + t[1] + ':</b> ' + (max ? 'até ' + R.dataBR(max) : 'sem dados de ' + R.dataBR(c.lidoDe) + ' a ' + R.dataBR(c.lidoAte) + ', importe o arquivo') + '</span>';
      }).join('') + (d.matriz.cols.indexOf('frota') < 0 ? '<span class="vazia"><b>Atenção:</b> o servidor ainda não informa a frota, então spot e freteiro não são barrados.</span>' : '');
      lanc().linhas.forEach(function (r) {
        var antes = r.data; lancDasBases(r, LC.buscar(lancIndice(), r.mapa));
        if (!antes && r.data && r.auto) lancEquipe(r); // agora sabe o mês do Xadrez
      });
      guardarLanc();
      lancCaixaPromax();
    }
    lancLista();
    if (S.lancPrevia) S.lancPrevia();
  }
  // todos os mapas da 03.11.29 no período, já no formato da ROTINA; o que foi arrumado na lista tem prioridade
  function lancPromax(de, ate) {
    var ix = lancIndice(), out = { linhas: [], spot: 0, semCarga: 0, semMot: [], semCad: [] }, naLista = {};
    lanc().linhas.forEach(function (r) { naLista[r.mapa] = r; });
    Object.keys(ix.promax.mapas).forEach(function (m) {
      var b = LC.buscar(ix, m), r = naLista[m], data = (r && r.data) || b.data;
      if (!(data >= de && data <= ate)) return;
      if (!r) {
        if (b.fora) { out.spot++; return; }
        if (b.naoGera && !b.pxMot) { out.semCarga++; return; }
        var c = b.pxMot && R.porCodigo(S.cad, b.pxMot, 'MOT');
        r = { mapa: m, data: '', placa: '', mot_cod: b.pxMot, mot_nome: c ? c.nome : '', mot2_cod: null, mot2_nome: '', aj1_cod: null, aj1_nome: '', aj2_cod: null, aj2_nome: '', aj3_cod: null, aj3_nome: '', promax: '', obs: '' };
        lancDasBases(r, b); lancEquipePromax(r, b);
        if (!R.ajudantes(r).length && R.terceirizado(naPlanilha(m))) r.obs = comTerc(r.obs, true);
      }
      if (r.mot_cod == null) out.semMot.push(m);
      ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) { var n = r[k + '_cod']; if (n != null && !r[k + '_nome'] && out.semCad.indexOf(n) < 0) out.semCad.push(n); });
      out.linhas.push(r);
    });
    return out;
  }
  function lancCaixaPromax() {
    var el = $('#lcPromax'), px = lancIndice().promax, dias = px ? Object.keys(px.dias).sort() : [];
    if (!el) return;
    if (!dias.length) { el.innerHTML = ''; return; }
    var ult = dias[dias.length - 1], e = S.lancExp || { de: ult, ate: ult };
    el.innerHTML = '<div class="lanc-barra lanc-promax"><div class="lanc-promax-tit"><b>Exportar a 03.11.29 já preenchida</b><br><small>Excel no formato da ROTINA, uma aba por dia, sem digitar mapa por mapa.</small></div>' +
      '<label>De<input type="date" id="lpDe" value="' + esc(e.de) + '"></label><label>Até<input type="date" id="lpAte" value="' + esc(e.ate) + '"></label>' +
      '<button class="btn verde" type="button" id="lpVer">' + icone('lupa') + 'Visualizar e exportar Excel Promax</button><div class="lanc-previa" id="lpInfo"></div></div>';
    function info() {
      var p = lancPromax($('#lpDe').value, $('#lpAte').value), n = p.linhas.length;
      $('#lpVer').disabled = !n;
      $('#lpInfo').innerHTML = '<b>' + n + (n === 1 ? ' mapa' : ' mapas') + '</b>' + (p.spot || p.semCarga ? '. Ficam fora: ' + [p.spot && p.spot + ' de spot ou freteiro', p.semCarga && p.semCarga + ' sem carregamento'].filter(Boolean).join(' e ') : '') +
        (p.semMot.length ? '<br>Sem motorista no Promax, vão com o aviso VERIFICAR: ' + esc(p.semMot.join(', ')) : '') +
        (p.semCad.length ? '<br><span class="conf-erro-txt">Códigos fora do cadastro, vão sem o nome: ' + esc(p.semCad.join(', ')) + '</span>' : '');
      return p;
    }
    ['#lpDe', '#lpAte'].forEach(function (q) { $(q).addEventListener('change', function () { S.lancExp = { de: $('#lpDe').value, ate: $('#lpAte').value }; info(); }); });
    $('#lpVer').addEventListener('click', function () { var x = saida(); if (x.dias.length) verPromax(x, x.dias[x.dias.length - 1], ''); });
    function saida() { // o que vai para o Excel
      var ds = {}, l = info().linhas.map(function (r) { ds[r.data] = 1; return LC.saida(r, lancIndice()); });
      return { linhas: l, dias: Object.keys(ds).sort() };
    }
    info();
  }
  function baixarPromax(x) {
    var dm = function (d) { return R.dataBR(d).slice(0, 5).replace('/', '-'); }, ds = x.dias;
    gerarExcelRotina(x.linhas, ds, 'ROTINA PROMAX 031129 ' + dm(ds[0]) + (ds.length > 1 ? ' a ' + dm(ds[ds.length - 1]) : '') + '.xlsx', function (r) { return r.obs; });
  }
  // o que chama a atenção numa linha do Excel, antes de exportar
  function faltaNoExcel(r) {
    var f = [];
    if (r.mot_cod == null && !r.mot_nome) f.push('sem motorista');
    if (!r.placa) f.push('sem placa');
    if (!R.ajudantes(r).length && !R.terceirizado(r)) f.push('sem ajudante');
    ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) { if (r[k + '_cod'] == null && r[k + '_nome']) f.push(r[k + '_nome'] + ' sem código'); });
    ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) { if (r[k + '_cod'] != null && !r[k + '_nome']) f.push('código ' + r[k + '_cod'] + ' fora do cadastro'); });
    if (/VERIFICAR/.test(r.obs || '')) f.push('VERIFICAR');
    return f;
  }
  // OK que o gestor marcou na visualização: fica guardado neste navegador e cai sozinho se a linha mudar
  function marcasOk() {
    if (!S.vpOk) { try { S.vpOk = JSON.parse(localStorage.getItem('rotina_ok_promax') || '{}') || {}; } catch (e) { S.vpOk = {}; } }
    return S.vpOk;
  }
  function assinaturaLinha(r) { return [r.data, r.placa].concat(['mot', 'mot2', 'aj1', 'aj2', 'aj3'].map(function (k) { return r[k + '_cod'] == null ? r[k + '_nome'] || '' : r[k + '_cod']; })).join('|'); }
  function temOk(r) { return r.mot_cod != null && marcasOk()[r.mapa] === assinaturaLinha(r); }
  function marcarOk(linhas, sim) {
    var m = marcasOk();
    linhas.forEach(function (r) { delete m[r.mapa]; if (sim && r.mot_cod != null) m[r.mapa] = assinaturaLinha(r); });
    var k = Object.keys(m); k.slice(0, Math.max(0, k.length - 3000)).forEach(function (x) { delete m[x]; });
    try { localStorage.setItem('rotina_ok_promax', JSON.stringify(m)); } catch (e) { /* vale só até fechar a página */ }
  }
  // como a linha sai no Excel: com OK, PROMAX = OK; sem OK, o mapa vai junto com VERIFICAR na OBS
  function linhaDoExcel(r) {
    var o = r.obs || '';
    if (temOk(r)) return Object.assign({}, r, { promax: 'OK', obs: /VERIFICAR$/.test(o) ? comTerc(/RECARGA/.test(o) ? 'RECARGA' : '', R.terceirizado(r)) : o });
    return Object.assign({}, r, { promax: '', obs: /VERIFICAR$/.test(o) ? o : [o, 'VERIFICAR'].filter(Boolean).join(' - ') });
  }
  // as mesmas linhas, colunas e ordem do Excel, um dia de cada vez; mostra: '' todos, 'ok' ou 'sem'
  function verPromax(x, dia, mostra) {
    var todas = linhasDoDia(x.linhas, dia), ok = todas.filter(temOk), sem = todas.filter(function (r) { return !temOk(r); }), l = mostra === 'ok' ? ok : mostra === 'sem' ? sem : todas;
    var limpos = sem.filter(function (r) { return !faltaNoExcel(r).length; }), nOk = x.linhas.filter(temOk).length, nSem = x.linhas.length - nOk;
    function c(v) { return '<td>' + esc(v == null ? '' : v) + '</td>'; }
    function cod(v) { return '<td class="vp-cod">' + esc(v == null ? '' : v) + '</td>'; }
    function filtro(k, n) { return '<button type="button" class="btn pequeno' + (mostra === k ? ' principal' : '') + '" data-vpver="' + k + '">' + n + '</button>'; }
    abrirModal('Visualizar e dar OK antes de exportar', '<div class="vp-dias">' + x.dias.map(function (d) {
      var ld = linhasDoDia(x.linhas, d); return '<button type="button" class="btn pequeno' + (d === dia ? ' principal' : '') + '" data-vpdia="' + d + '">' + R.dataBR(d).slice(0, 5) + ' · ' + ld.filter(temOk).length + ' de ' + ld.length + ' com OK</button>'; }).join('') + '</div>' +
      '<div class="vp-dias vp-res">' + filtro('', 'Todos (' + todas.length + ')') + filtro('ok', 'Com OK (' + ok.length + ')') + filtro('sem', 'Sem OK, verificar (' + sem.length + ')') + '<span class="vp-esp"></span>' +
      (limpos.length ? '<button type="button" class="btn pequeno" id="vpTodos">Dar OK nos ' + limpos.length + ' sem aviso</button>' : '') + '</div>' +
      '<div class="vp-rola"><table class="vp-tab"><thead><tr>' + ['OK', 'Aviso (não vai no Excel)', 'MOTORISTA', 'CÓD', 'MOTORISTA 2', 'CÓD 2', 'DATA', 'MAPA', 'PLACA', 'AJUDANTE 1', 'CÓD. 1', 'AJUDANTE 2', 'CÓD. 2', 'AJUDANTE 3', 'CÓD. 3', 'PROMAX', 'OBS'].map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      (l.map(function (r) {
        var f = faltaNoExcel(r), e = linhaDoExcel(r), m = r.mot_cod != null;
        return '<tr' + (f.length ? ' class="vp-aviso"' : '') + '><td class="vp-marca"><input type="checkbox" data-vpok="' + esc(r.mapa) + '" aria-label="OK no mapa ' + esc(r.mapa) + '"' + (temOk(r) ? ' checked' : '') + (m ? '' : ' disabled title="Sem motorista: lance este mapa na lista antes de dar OK"') + '></td><td class="vp-txt">' + esc(f.join(', ')) + '</td>' +
          c(r.mot_nome) + cod(r.mot_cod) + c(r.mot2_nome) + cod(r.mot2_cod) + c(R.dataBR(r.data)) + c(r.mapa) + c(r.placa) + c(r.aj1_nome) + cod(r.aj1_cod) + c(r.aj2_nome) + cod(r.aj2_cod) + c(r.aj3_nome) + cod(r.aj3_cod) +
          '<td class="' + (e.promax ? 'vp-ok' : '') + '">' + e.promax + '</td><td class="' + (/VERIFICAR$/.test(e.obs) ? 'vp-ver' : e.obs === 'RECARGA' ? 'vp-rec' : '') + '">' + esc(e.obs) + '</td></tr>';
      }).join('') || '<tr><td colspan="17">Nenhum mapa aqui.</td></tr>') + '</tbody></table></div><p class="conf-ajuda">Quem fica sem OK também vai no Excel, com VERIFICAR na OBS, para nenhum mapa sumir. Para mudar um mapa, feche, digite o número dele no Lançamento rápido, clique em Adicionar e arrume na lista. Se a linha mudar, o OK dela sai.</p>',
      '<button class="btn" data-fechar-modal>Fechar</button><button class="btn verde" id="vpExcel">' + icone('baixar') + 'Exportar Excel: ' + nOk + ' com OK e ' + nSem + ' para verificar</button>');
    $('#modal .modal-caixa').classList.add('larga', 'vp-caixa');
    function refaz(d, k) { // não perde o lugar da tabela
      var e = $('.vp-rola'), y = d === dia && k === mostra ? [e.scrollTop, e.scrollLeft] : [0, e.scrollLeft];
      verPromax(x, d, k); e = $('.vp-rola'); e.scrollTop = y[0]; e.scrollLeft = y[1];
    }
    $$('[data-vpdia]').forEach(function (b) { b.addEventListener('click', function () { refaz(b.dataset.vpdia, mostra); }); });
    $$('[data-vpver]').forEach(function (b) { b.addEventListener('click', function () { refaz(dia, b.dataset.vpver); }); });
    $$('[data-vpok]').forEach(function (i) { i.addEventListener('change', function () {
      marcarOk(todas.filter(function (r) { return String(r.mapa) === i.dataset.vpok; }), i.checked); refaz(dia, mostra);
      var n = $('[data-vpok="' + i.dataset.vpok + '"]'); if (n) n.focus({ preventScroll: true });
    }); });
    if ($('#vpTodos')) $('#vpTodos').addEventListener('click', function () { marcarOk(limpos, true); refaz(dia, mostra); });
    $('#vpExcel').addEventListener('click', function () { fecharModal(); baixarPromax({ linhas: x.linhas.map(linhaDoExcel), dias: x.dias }); });
  }
  function lancAvisos(r) {
    var L = lanc(), b = LC.buscar(lancIndice(), r.mapa), out = [], f = LC.faltando(r);
    if (f.length) out.push(['t-FALTA', 'Falta ' + f.join(', ')]);
    anotDe(ctxLinha(r)).forEach(function (x) { out.push([x.n === 2 ? 't-FALTA an-aviso' : 'an-aviso', '🗒 ' + x.a.texto]); });
    var pl = !r.naPlanilha && naPlanilha(String(r.mapa)), dp = pl ? difPlanilha(r, pl) : [];
    if (pl) out.push([dp.length ? 't-FALTA' : 't-OK', 'Já está na planilha, ' + (dp.length ? 'diferente: ' + dp.join(', ') : 'igual')]);
    var pc = pedidosDaCentral(String(r.mapa)), zc = pc.length && resumoPedidos(pc);
    if (zc) out.push([zc.cor === 'livre' ? 't-OK' : 't-MOTORISTA', 'Central: ' + zc.txt]);
    ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) {
      if (r[k + '_cod'] != null || !r[k + '_nome']) return;
      var s = parecido(r[k + '_nome'], k.indexOf('mot') === 0); out.push(['t-MOTORISTA', 'Sem código: ' + r[k + '_nome'] + (s ? '. Pode ser ' + s.cod + ' - ' + s.nome : '')]);
    });
    var semCad = ['aj1', 'aj2', 'aj3'].filter(function (k) { return r[k + '_cod'] != null && !r[k + '_nome']; }).map(function (k) { return r[k + '_cod']; });
    if (semCad.length) out.push(['t-FALTA', 'Ajudante ' + semCad.join(' e ') + ' fora do cadastro']);
    if (b && b.fora) out.push(['t-FALTA', b.fora]);
    if (b && b.naoGera) out.push(['t-FALTA', 'Não gera carregamento']);
    var px = lancIndice().promax, cp = px && CF.compararPromax(r, px);
    if (cp && cp.st === 'FALTA') out.push(['t-FALTA', 'Não está na rotina 030303 Promax, verificar']);
    if (cp && cp.st === 'DIF') out.push(['t-MOTORISTA', 'No Promax: ' + cp.txt]);
    if (cp && cp.st === 'OK') out.push(['t-OK', 'Promax OK']);
    if (r.semXadrez && r.auto) out.push(['', 'Motorista fora do Xadrez']);
    if (b && b.motNome && r.mot_nome && !CF.mesmaPessoa(r.mot_nome, b.motNome)) out.push(['t-MOTORISTA', 'Matriz: ' + b.motNome]);
    if (b && b.dataMatriz && r.data === b.data && b.dataMatriz !== b.data) out.push(['', 'Matriz: dia ' + R.dataBR(b.dataMatriz)]);
    if (b && b.data && r.data && r.data !== b.data) out.push(['t-FALTA', 'Data na base: ' + R.dataBR(b.data)]);
    if (r.placaX) out.push(['', 'Placa do Xadrez, confira']);
    if (b && b.placa && r.placa && r.placa !== b.placa) out.push(['', 'Na base: ' + b.placa]);
    var rec = /RECARGA/.test(r.obs);
    if (!rec && r.data) {
      var cods = ['mot', 'mot2', 'aj1', 'aj2', 'aj3'];
      var rep = L.linhas.some(function (o) {
        return o !== r && o.data === r.data && !/RECARGA/.test(o.obs) && cods.some(function (k) {
          return r[k + '_cod'] != null && cods.some(function (q) { return (k.indexOf('mot') === 0) === (q.indexOf('mot') === 0) && o[q + '_cod'] === r[k + '_cod']; });
        });
      });
      if (rep) out.push(['', 'Pessoa em 2 mapas no dia']);
    }
    return out;
  }
  // grava direto na Planilha Operacional. Mapa que já está lá com outra equipe, placa ou data só troca se o gestor marcar
  function lancNaPlanilha(linhas, trocar) {
    if (!linhas.length || S.lancGravando) return;
    S.lancGravando = true; lancLista();
    var envio = linhas.map(function (r) {
      var x = LC.saida(r, lancIndice()), n = { data: r.data, mapa: r.mapa, placa: r.placa, promax: x.promax, obs: x.obs || '' };
      ['mot', 'mot2', 'aj1', 'aj2', 'aj3'].forEach(function (k) { n[k + '_cod'] = r[k + '_cod'] == null ? null : r[k + '_cod']; n[k + '_nome'] = r[k + '_nome'] || ''; });
      return n;
    });
    Api.lancarMapas(envio, trocar).then(function (res) {
      var cont = {}, dif = [], erros = [], mudou = false;
      res.forEach(function (x, i) {
        cont[x.st] = (cont[x.st] || 0) + 1;
        if (x.st === 'ERRO') { erros.push(x.mapa + ': ' + x.erro); return; }
        if (x.st === 'DIFERENTE') { dif.push({ linha: linhas[i], novo: envio[i], hoje: x.registro }); return; }
        // só marca se a linha da lista não mudou enquanto gravava
        if (assinaturaLinha(linhas[i]) === assinaturaLinha(envio[i])) linhas[i].naPlanilha = true;
        if (x.st === 'IGUAL') return;
        mudou = true;
        var l = S.dados.registros, k = l.map(function (r) { return r.id; }).indexOf(x.registro.id);
        if (k < 0) l.push(x.registro); else l[k] = x.registro;
      });
      if (mudou) { S.recarregar = true; recalcular(); atualizarSino(); }
      var partes = [['INCLUIDO', 'adicionado(s)'], ['TROCADO', 'trocado(s)'], ['COMPLETADO', 'completado(s)'], ['IGUAL', 'já estava(m) lá']].filter(function (p) { return cont[p[0]]; }).map(function (p) { return cont[p[0]] + ' ' + p[1]; });
      var semAj = linhas.filter(function (r, i) { return /INCLUIDO|TROCADO/.test(res[i].st) && LC.faltando(r).length && r.mot2_cod == null; }).map(function (r) { return r.mapa; });
      var txt = (partes.length ? 'Planilha Operacional: ' + partes.join(', ') + '.' : '') + (semAj.length ? ' Confira, foi sem ajudante: ' + semAj.join(', ') + '.' : '') + (erros.length ? ' Não entrou: ' + erros.join('; ') : '');
      if (txt) aviso(txt.trim(), erros.length || semAj.length ? 'erro' : 'ok');
      if (dif.length) lancTrocar(dif);
    }).catch(falhou).then(function () { S.lancGravando = false; guardarLanc(); lancLista(); });
  }
  function lancTrocar(dif) {
    function equipe(r) {
      function n(k) { return r[k + '_nome'] || (r[k + '_cod'] != null ? 'cód. ' + r[k + '_cod'] : ''); }
      return [R.dataBR(r.data), r.placa, 'Mot. ' + ([n('mot'), n('mot2')].filter(Boolean).join(' e ') || '—'), 'Aj. ' + (['aj1', 'aj2', 'aj3', 'aj4'].map(n).filter(Boolean).join(', ') || '—')].map(esc).join(' · ');
    }
    abrirModal('Já está na Planilha Operacional, mas diferente', '<p class="conf-ajuda">Marque só os mapas que devem ser trocados pelo que está na sua lista. Os outros ficam como estão.</p>' + dif.map(function (d) {
      return '<label class="pedido lc-troca"><b><input type="checkbox" value="' + esc(d.novo.mapa) + '"> Mapa ' + esc(d.novo.mapa) + '</b><div class="ag-linha"><span>Hoje</span>' + equipe(d.hoje) + '</div><div class="ag-linha novo"><span>Fica</span>' + equipe(d.novo) + '</div></label>'; }).join(''),
      '<button class="btn" data-fechar-modal>Deixar como está</button><button class="btn principal" id="lcTrocar" disabled>Trocar os marcados</button>');
    function marcados() { return $$('.lc-troca input:checked').map(function (i) { return i.value; }); }
    $$('.lc-troca input').forEach(function (i) { i.addEventListener('change', function () { $('#lcTrocar').disabled = !marcados().length; }); });
    $('#lcTrocar').addEventListener('click', function () {
      var m = marcados(), l = dif.filter(function (d) { return m.indexOf(d.novo.mapa) >= 0; }).map(function (d) { return d.linha; });
      fecharModal(); lancNaPlanilha(l, m);
    });
  }
  function lancLista() {
    var L = lanc(), el = $('#lcLista'); if (!el) return;
    lancSemCodigo();
    function pessoa(r, i, k, rot) {
      return '<td class="lc-pes"><input class="lc-cod" data-i="' + i + '" data-k="' + k + '_cod" maxlength="60" title="Código, ou o nome de quem ainda não tem código" aria-label="Código ou nome ' + rot + ' do mapa ' + esc(r.mapa) + '" value="' + esc(r[k + '_cod'] == null ? r[k + '_nome'] || '' : r[k + '_cod']) + '">' +
        '<small title="' + esc(r[k + '_nome']) + '">' + (r[k + '_cod'] == null && r[k + '_nome'] ? '<b>sem código</b> ' : '') + esc(r[k + '_nome']) + '</small>' + (k === 'aj1' ? terc(r, i) : '') + '</td>';
    }
    // só aparece onde não há ajudante confirmado: linha vazia ou preenchida pelo Xadrez
    function terc(r, i) {
      var sim = R.terceirizado(r) && !R.ajudantes(r).length;
      return sim || r.auto || !R.ajudantes(r).length ? '<button type="button" class="mini-btn terc" data-terc="' + i + '" aria-label="' + (sim ? 'Desfazer terceirizados' : 'Ajudantes terceirizados') + ' do mapa ' + esc(r.mapa) + '">' + (sim ? '✓ Terceirizados' : 'São terceirizados') + '</button>' : '';
    }
    function campo(r, i, k, tipo, rot) { return '<td><input class="lc-' + k + '" data-i="' + i + '" data-k="' + k + '" type="' + tipo + '" aria-label="' + rot + ' do mapa ' + esc(r.mapa) + '" value="' + esc(r[k]) + '"' + (k === 'obs' ? ' list="dlObs"' : '') + '></td>'; }
    var pend = L.linhas.filter(function (r) { return LC.faltando(r).length; }).length;
    el.innerHTML = '<div class="ferr-simples lanc-acoes"><div><b>' + L.linhas.length + (L.linhas.length === 1 ? ' mapa' : ' mapas') + ' na lista</b>' + (pend ? ' · <span class="conf-erro-txt">' + pend + ' com campo faltando</span>' : '') +
      (L.fora.length ? '<br><small>Fora da ROTINA: ' + L.fora.map(function (x) { return esc(x.mapa + ' (' + x.tipo + ')'); }).join(', ') + '</small>' : '') + '</div>' +
      '<div class="acoes"><button class="btn principal" id="lcAdd"' + (L.linhas.some(function (r) { return !r.naPlanilha; }) && !S.lancGravando ? '' : ' disabled') + '>' + (S.lancGravando ? 'Adicionando…' : 'Adicionar à Planilha Operacional') + '</button>' +
      '<button class="btn verde" id="lcCopiar"' + (L.linhas.length ? '' : ' disabled') + '>' + icone('doc') + 'Copiar para colar na ROTINA</button>' +
      '<button class="btn" id="lcExcel"' + (L.linhas.length ? '' : ' disabled') + '>' + icone('baixar') + 'Exportar Excel</button>' +
      '<button class="btn perigo" id="lcLimpar"' + (L.linhas.length || L.fora.length ? '' : ' disabled') + '>Limpar lista</button></div></div>' +
      (L.linhas.length ? '<div class="tabela-wrap"><table class="lista lanc-tabela"><tr><th>Motorista</th><th>Motorista 2</th><th>Data</th><th>Mapa</th><th>Placa</th><th>Ajudante 1</th><th>Ajudante 2</th><th>Ajudante 3</th><th>OBS</th><th>Avisos</th><th>Planilha</th><th>Copiar</th><th></th></tr>' +
        L.linhas.map(function (r, i) {
          return '<tr>' + pessoa(r, i, 'mot', 'do motorista') + pessoa(r, i, 'mot2', 'do motorista 2') + campo(r, i, 'data', 'date', 'Data') + '<td><b>' + esc(r.mapa) + '</b></td>' + campo(r, i, 'placa', 'text', 'Placa').replace('</td>', seloPlaca(r.placa) + '</td>') +
            pessoa(r, i, 'aj1', 'do ajudante 1') + pessoa(r, i, 'aj2', 'do ajudante 2') + pessoa(r, i, 'aj3', 'do ajudante 3') + campo(r, i, 'obs', 'text', 'OBS') +
            '<td class="lc-av">' + lancAvisos(r).map(function (a) { return '<span class="conf-tag ' + a[0] + '">' + esc(a[1]) + '</span>'; }).join(' ') + '</td>' +
            '<td><button class="btn pequeno lc-copiar' + (r.naPlanilha ? ' feito' : ' principal') + '" data-add="' + i + '"' + (r.naPlanilha || S.lancGravando ? ' disabled' : '') + ' aria-label="Adicionar o mapa ' + esc(r.mapa) + ' à Planilha Operacional">' + (r.naPlanilha ? '✓ Na planilha' : 'Adicionar') + '</button></td>' +
            '<td><button class="btn pequeno lc-copiar' + (r.copiado ? ' feito' : '') + '" data-copiar="' + i + '" aria-label="Copiar o mapa ' + esc(r.mapa) + '" title="Copia só esta linha, para colar na ROTINA">' + (r.copiado ? '✓ Copiado' : 'Copiar') + '</button></td>' +
            '<td><button class="btn pequeno perigo" data-tirar="' + i + '" aria-label="Tirar o mapa ' + esc(r.mapa) + '">×</button></td></tr>';
        }).join('') + '</table></div>' : '<p class="conf-vazio">A lista está vazia. Digite o primeiro mapa acima.</p>');
    // com o mouse apertado, não redesenha: senão o clique num botão da linha se perderia
    el.onmousedown = function () { S.lancMouse = true; window.addEventListener('mouseup', function () { setTimeout(function () { S.lancMouse = false; }, 0); }, { once: true }); };
    function copiar(linhas, msg) {
      navigator.clipboard.writeText(LC.paraColar(linhas.map(function (r) { return LC.saida(r, lancIndice()); }))).then(function () {
        linhas.forEach(function (r) { r.copiado = true; }); guardarLanc(); lancLista(); msg();
      }).catch(function () { aviso('O navegador não deixou copiar. Use Exportar Excel.', 'erro'); });
    }
    $$('[data-copiar]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = L.linhas[+b.dataset.copiar], f = LC.faltando(r);
        copiar([r], function () { aviso('Mapa ' + r.mapa + ' copiado. Na ROTINA, clique na coluna A da linha vazia e aperte Ctrl+V.' + (f.length ? ' Atenção: falta ' + f.join(', ') + '.' : ''), f.length ? 'erro' : 'ok'); });
      });
    });
    $$('[data-add]', el).forEach(function (b) { b.addEventListener('click', function () { lancNaPlanilha([L.linhas[+b.dataset.add]]); }); });
    $('#lcAdd').addEventListener('click', function () { lancNaPlanilha(L.linhas.filter(function (r) { return !r.naPlanilha; })); });
    $$('[data-terc]', el).forEach(function (b) { b.addEventListener('click', function () {
      var r = L.linhas[+b.dataset.terc], sim = !(R.terceirizado(r) && !R.ajudantes(r).length), ks = ['aj1_cod', 'aj1_nome', 'aj2_cod', 'aj2_nome', 'aj3_cod', 'aj3_nome'];
      if (sim) { r.ajAntes = { auto: r.auto }; ks.forEach(function (k) { r.ajAntes[k] = r[k]; r[k] = /_cod$/.test(k) ? null : ''; }); r.auto = false; }
      else if (r.ajAntes) { Object.keys(r.ajAntes).forEach(function (k) { r[k] = r.ajAntes[k]; }); delete r.ajAntes; }
      r.obs = comTerc(r.obs, sim); r.naPlanilha = false; r.copiado = false;
      guardarLanc(); lancLista(); if (sim && avisoTerc(r)) aviso(avisoTerc(r), 'erro');
    }); });
    $$('[data-tirar]', el).forEach(function (b) { b.addEventListener('click', function () { L.linhas.splice(+b.dataset.tirar, 1); guardarLanc(); lancLista(); $('#lcMapa').focus(); }); });
    $$('input[data-k]', el).forEach(function (inp) {
      inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); inp.blur(); } });
      inp.addEventListener('change', function () {
        var r = L.linhas[+inp.dataset.i], k = inp.dataset.k;
        if (/_cod$/.test(k)) {
          var s = k.replace('_cod', ''), c = lerPessoa(inp.value, s.indexOf('mot') === 0);
          if (!c) { aviso('Código ' + inp.value.replace(/\D/g, '') + ' não está no cadastro. Se a pessoa ainda não tem código, digite o nome.', 'erro'); inp.value = r[k] == null ? r[s + '_nome'] || '' : r[k]; return; }
          if (!c.nome) c = null;
          r[k] = c ? c.cod : null; r[s + '_nome'] = c ? c.nome : '';
          if (s === 'mot') { if (c) { if (r.auto) lancEquipe(r); else lancPlaca(r); } }
          else if (s !== 'mot2') { r.auto = false; if (c) r.obs = comTerc(r.obs, false); } // ajudante trocado à mão não é mais mexido
        } else if (k === 'placa') {
          var lp = lerPlaca(inp.value);
          if (/^\d{1,4}$/.test(lp)) { aviso('Não achei a placa do código ' + lp + '.', 'erro'); inp.value = r.placa; return; }
          r.placa = lp; r.placaX = false;
        }
        else if (k === 'obs') { r.obs = R.norm(inp.value); r.obsMexida = true; }
        else r[k] = inp.value;
        r.naPlanilha = false; r.copiado = false; // mudou depois de copiar: precisa copiar de novo
        guardarLanc();
        // espera o foco ir para o próximo campo antes de redesenhar, para o Tab continuar funcionando
        setTimeout(function redesenhar() {
          if (S.lancMouse) { setTimeout(redesenhar, 30); return; }
          var a = document.activeElement, q = a && a.dataset && a.dataset.k && el.contains(a) ? 'input[data-i="' + a.dataset.i + '"][data-k="' + a.dataset.k + '"]' : '';
          lancLista(); if (q && $(q, el)) { $(q, el).focus(); if ($(q, el).type === 'text') $(q, el).select(); }
        }, 0);
      });
    });
    function avisarFalta(ok) { aviso(ok + (pend ? ' Atenção: ' + pend + ' com campo faltando.' : ''), pend ? 'erro' : 'ok'); }
    $('#lcCopiar').addEventListener('click', function () {
      copiar(L.linhas, function () { avisarFalta(L.linhas.length + ' linha(s) copiada(s). Na ROTINA, clique na coluna A da primeira linha vazia e aperte Ctrl+V.'); });
    });
    $('#lcExcel').addEventListener('click', function () {
      if (L.linhas.some(function (r) { return !r.data; })) { aviso('Preencha a data de todas as linhas antes de exportar.', 'erro'); return; }
      var ds = {}; L.linhas.forEach(function (r) { ds[r.data] = 1; }); ds = Object.keys(ds).sort();
      gerarExcelRotina(L.linhas.map(function (r) { return LC.saida(r, lancIndice()); }), ds, 'LANCAMENTO ROTINA ' + R.dataBR(ds[0]).slice(0, 5).replace('/', '-') + (ds.length > 1 ? ' a ' + R.dataBR(ds[ds.length - 1]).slice(0, 5).replace('/', '-') : '') + '.xlsx', function (r) { return r.obs; });
    });
    $('#lcLimpar').addEventListener('click', function () {
      confirmar('Limpar a lista inteira? Faça isso depois de adicionar à Planilha Operacional ou colar na ROTINA, porque não dá para desfazer.', 'Limpar').then(function (ok) { if (ok) { S.lanc = { linhas: [], fora: [] }; guardarLanc(); telaLancamento(); } });
    });
  }

  // =====================================================================
  // PUXADORES: visão do administrador (quantas puxadas cada um tem no mês e
  // a confirmação que ele mandou pela Consulta dos Puxadores). Sem valores.
  // =====================================================================
  function moeda(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  // o valor por viagem que o puxador digitou bate com o do PAINEL?
  function valorBate(p) { return p.confirmacao && p.confirmacao.valor != null && p.rem ? valoresPux(p).some(function (v) { return Math.abs(p.confirmacao.valor - v) < 0.005; }) : null; }
  // valor por viagem de cada cidade do puxador (quase sempre é uma só)
  function valoresPux(p) { return p.rem.valores && p.rem.valores.length ? p.rem.valores : [p.rem.pontosViagem]; }
  function moedasPux(p) { return valoresPux(p).filter(function (v, i, l) { return l.indexOf(v) === i; }).map(moeda).join(' / '); }
  function valorInformado(p) {
    var b = valorBate(p); if (b == null) return '<span class="px-st pend">Não enviou</span>';
    return '<span class="px-st ' + (b ? 'ok">✔ Bate' : 'dif">⚠ Não bate') + '</span><small class="px-quando">' + moeda(p.confirmacao.valor) + (b ? '' : ' · cadastro ' + moedasPux(p)) + '</small>';
  }
  function linkPuxadores() { return location.href.replace(/[#?].*$/, '').replace(/[^\/]*$/, '') + 'puxadores.html'; }
  function telaPuxadores() {
    var comp = S.comp, gestor = perfil() === 'ADMIN' || perfil() === 'GESTOR';
    if (!S.pux || S.pux.comp !== comp) {
      S.pux = { comp: comp, carregando: true };
      Api.puxadoresAdmin(comp).then(function (d) { S.pux = { comp: comp, dados: d }; })
        .catch(function (e) { S.pux = { comp: comp, erro: e.message }; })
        .then(function () { if (S.tela === 'puxadores') telaPuxadores(); });
    }
    var cab = '<div class="ferr-simples"><div><h2 style="margin:0;font-size:18px">Puxadores</h2>' +
      '<p class="conf-ajuda">Puxadas lançadas no formulário dos puxadores no mês dos mapas, a conferência que cada um enviou (pode ser todo dia) e o valor por viagem que ele informou (1 vez por mês). Os puxadores entram com o CPF e não veem os valores do PAINEL.</p></div>' +
      '<div class="acoes"><a class="btn principal" href="' + esc(linkPuxadores()) + '" target="_blank" rel="noopener">Abrir Consulta dos Puxadores ↗</a>' +
      (gestor ? '<button class="btn" id="pxNovo">+ Puxador</button><button class="btn" id="pxNova">+ Viagem</button><button class="btn" id="pxNovoMapa">+ Mapa com valor</button>' : '') + '<button class="btn" id="pxCopiar">Copiar link</button><button class="btn" id="pxExp">' + icone('baixar') + 'Exportar Excel</button><button class="btn" id="pxAtu">Atualizar</button></div></div>';
    if (S.pux.carregando || S.pux.erro) {
      $('#conteudo').innerHTML = '<div class="pagina">' + cab + (S.pux.erro ? '<div class="conf-erro"><b>Não consegui ler a planilha dos puxadores.</b><br>' + esc(S.pux.erro) + '</div>' : '<div class="carregando">Lendo a planilha dos puxadores…</div>') + '</div>';
      ligarTopoPux(); return;
    }
    var d = S.pux.dados, f = S.pxBusca || '', aberto = S.pxAberto || {};
    if (S.pxAba === 'individual') { telaIndividualPux(d, cab); return; }
    var conf = d.puxadores.filter(function (p) { return p.confirmacao && p.confirmacao.situacao === 'CONFIRMADO'; }).length;
    var dif = d.puxadores.filter(function (p) { return p.confirmacao && p.confirmacao.situacao === 'DIVERGENCIA'; }).length;
    var comValores = d.puxadores.some(function (p) { return p.rem; });
    var kp = [[d.puxadores.length, 'Puxadores na lista'], [d.total, 'Viagens no mês (formulário)'], [conf, 'Conferiram, tudo certo'], [dif, 'Informaram diferença'], [d.puxadores.length - conf - dif, 'Ainda não conferiram']];
    if (comValores) kp.push([moeda(d.puxadores.reduce(function (a, p) { return a + (p.rem ? p.rem.valorFinal : 0); }, 0)), 'Total a pagar (só gestores)']);
    var lista = d.puxadores.filter(function (p) { return !f || R.norm([p.nome, p.promax, p.cidade].join(' ')).indexOf(R.norm(f)) >= 0; })
      .sort(function (a, b) { return b.viagens.length - a.viagens.length || (a.nome < b.nome ? -1 : 1); });
    var adm = perfil() === 'ADMIN', comMapa = comValores && d.puxadores.some(function (p) { return p.rem && (p.rem.porMapa || p.rem.caixa); });
    var linhas = lista.map(function (p, k) {
      var c = p.confirmacao && p.confirmacao.situacao ? p.confirmacao : null, st = !c ? '<span class="px-st pend">Pendente</span>' : c.situacao === 'CONFIRMADO' ? '<span class="px-st ok">✔ Confirmou</span>' : '<span class="px-st dif">⚠ Diferença</span>';
      var h = '<tr class="px-linha" data-px="' + esc(p.promax) + '"><td><b>' + esc(p.promax || '—') + '</b></td><td>' + esc(p.cidade) + '</td><td>' + esc(p.nome) + (p.temCpf || p.cpfCadastro ? '' : ' <small class="px-semcpf">sem CPF, não entra na consulta</small>') + (p.site ? '<small class="no-rh">' + (p.site === 'novo' ? 'Só no site, fora do PAINEL do Excel' : 'Cidade e valor do site, o PAINEL do Excel está diferente') + '</small>' : '') + '</td>' +
        '<td class="px-num">' + p.viagens.length + '</td>' +
        (comValores ? '<td class="px-r">' + (p.rem ? moedasPux(p) : '') + '</td><td class="px-r">' + (p.rem ? moeda(p.rem.pontos) : '') + '</td>' + (comMapa ? '<td class="px-r">' + (p.rem && p.rem.porMapa ? moeda(p.rem.porMapa) + '<small class="no-rh">' + p.rem.mapas.length + ' mapa(s)</small>' : '—') + '</td><td class="px-r">' + (p.rem && p.rem.caixa ? moeda(p.rem.caixa.total) + '<small class="no-rh">' + num(p.rem.caixa.caixas) + ' caixas</small>' : '—') + '</td>' : '') + '<td class="px-r">' + (p.rem && p.rem.combustivel ? moeda(p.rem.combustivel) : '—') + '</td><td class="px-r"><b>' + (p.rem ? moeda(p.rem.valorFinal) : '') + '</b></td>' : '') +
        '<td>' + st + (c ? '<small class="px-quando">' + esc(String(c.enviado_em).slice(8, 10) + '/' + String(c.enviado_em).slice(5, 7) + ' ' + String(c.enviado_em).slice(11, 16)) + ' · ' + esc(c.viagens) + ' viag.' + (Number(c.viagens) !== p.viagens.length ? ' (agora ' + p.viagens.length + ')' : '') + '</small>' : '') + '</td>' +
        (comValores ? '<td>' + valorInformado(p) + '</td>' : '') +
        '<td>' + esc(c && c.obs || '') + '</td><td class="px-acoes">' + (adm && p.confirmacao && p.confirmacao.valor != null ? '<button class="btn pequeno" data-liberar="' + esc(p.promax) + '" title="Apaga o valor informado para ele poder enviar de novo">Liberar valor</button> ' : '') +
        (gestor ? '<button class="btn pequeno" data-px-cad="' + p.linha + '">Editar</button> ' : '') + '<button class="btn pequeno" data-ver="' + esc(p.promax) + '">' + (aberto[p.promax] ? 'Fechar' : 'Ver viagens') + '</button> <button class="btn pequeno" data-pxind="' + k + '">Consulta</button></td></tr>';
      if (aberto[p.promax]) h += '<tr class="px-det"><td colspan="' + (comMapa ? 14 : comValores ? 12 : 7) + '">' + tabelaViagensPux(p.viagens, gestor) + ganhosPux(p, d.de, d.ate) + '</td></tr>';
      return h;
    }).join('');
    var alertas = '';
    if (d.semCadastro.length) alertas += '<div class="px-alerta"><b>Puxadores do formulário que não estão na lista</b> (as viagens não somam para ninguém): ' +
      d.semCadastro.map(function (x) { return esc(x.nome) + ' (' + x.viagens.length + ')'; }).join(', ') + '. Se o nome só foi escolhido errado, corrija em Editar na viagem, no fim desta página. Se for puxador novo, clique em Informar cidade e valor, no nome dele no fim desta página.</div>';
    if (d.repetidos.length) alertas += '<div class="px-alerta"><b>Mapas lançados mais de uma vez pelo mesmo puxador:</b> ' + d.repetidos.map(function (x) { return esc(x.mapa) + ' (' + x.vezes + 'x)'; }).join(', ') + '.</div>';
    $('#conteudo').innerHTML = '<div class="pagina">' + cab + abasPux() +
      '<div class="conf-kpis px-kpis' + (comValores ? ' seis' : '') + '">' + kp.map(function (k) { return '<div class="conf-kpi tem"><b style="color:var(--verde-inst)">' + (typeof k[0] === 'number' ? num(k[0]) : k[0]) + '</b><span>' + k[1] + '</span></div>'; }).join('') + '</div>' + alertas +
      '<div class="conf-filtros"><label class="busca">' + icone('lupa') + '<input id="pxBusca" placeholder="Nome, PROMAX ou cidade…" value="' + esc(f) + '"></label>' +
      '<span class="conf-periodo">Competência ' + esc(R.nomeCompetencia(d.comp)) + ' · ' + R.dataBR(d.de) + ' a ' + R.dataBR(d.ate) + '</span></div>' +
      '<div class="tabela-wrap"><table class="lista conf-tabela px-tabela"><tr><th>PROMAX</th><th>Cidade</th><th>Puxador</th><th>Viagens</th>' + (comValores ? '<th>Pontos/viagem</th><th>Pontos</th>' + (comMapa ? '<th>Por mapa</th><th>Por caixa</th>' : '') + '<th>Combustível</th><th>Valor final</th>' : '') + '<th>Conferência</th>' + (comValores ? '<th>Valor que ele informou</th>' : '') + '<th>Observação do puxador</th><th></th></tr>' +
      (linhas || '<tr><td colspan="14" class="conf-vazio">Nenhum puxador encontrado.</td></tr>') + '</table></div>' +
      (d.semCadastro.length ? '<h3 class="px-sub">Viagens de quem não está na lista</h3>' + d.semCadastro.map(function (x) { return '<p class="px-nome-fora"><b>' + esc(x.nome) + '</b>' + (!gestor ? '' : parPux(d, x.nome) ? ' <button class="btn pequeno" data-px-junta="' + esc(x.nome) + '">Juntar com ' + esc(parPux(d, x.nome).nome) + '</button>' : ' <button class="btn pequeno" data-px-fora="' + esc(x.nome) + '">Informar cidade e valor</button>') + '</p>' + tabelaViagensPux(x.viagens, gestor); }).join('') : '') +
      ((d.excluidas || []).length ? '<h3 class="px-sub">Viagens excluídas</h3>' + tabelaViagensPux(d.excluidas, gestor, true) : '') + '</div>';
    ligarTopoPux(); ligarEdicaoPux(d); ligarAbasPux();
    $$('[data-pxind]').forEach(function (b) { b.addEventListener('click', function () { abrirIndividualPux(lista[+b.dataset.pxind]); }); });
    $('#pxBusca').addEventListener('change', function () { S.pxBusca = this.value; telaPuxadores(); });
    $$('[data-ver]').forEach(function (b) { b.addEventListener('click', function () { S.pxAberto = S.pxAberto || {}; S.pxAberto[b.dataset.ver] = !S.pxAberto[b.dataset.ver]; telaPuxadores(); }); });
    $$('[data-liberar]').forEach(function (b) {
      b.addEventListener('click', function () {
        var p = d.puxadores.filter(function (x) { return x.promax === b.dataset.liberar; })[0];
        abrirModal('Liberar novo envio do valor', '<p>O valor por viagem que <b>' + esc(p.nome) + '</b> informou em ' + esc(R.nomeCompetencia(d.comp)) + ' será apagado, para poder enviar de novo. A conferência das viagens continua.</p>',
          '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="pxSim">Liberar</button>');
        $('#pxSim').addEventListener('click', function () {
          Api.puxadorLimparConfirmacao(d.comp, p.promax).then(function () { fecharModal(); aviso('Liberado: ' + p.nome + ' pode enviar o valor de novo.', 'ok'); S.pux = null; telaPuxadores(); }).catch(falhou);
        });
      });
    });
  }
  // ---------- consulta individual do puxador (no mês aberto) ----------
  function todosPux(d) { return d.puxadores.concat(d.semCadastro.map(function (x) { return { nome: x.nome, promax: '', cidade: '', viagens: x.viagens, fora: true }; })); }
  function acharPux(d, termo) {
    var t = R.norm(termo), l = todosPux(d); if (!t) return [];
    if (/^\d+$/.test(t)) return l.filter(function (p) { return p.promax === String(Number(t)); });
    return l.filter(function (p) { var n = R.norm(p.nome + ' ' + p.cidade); return t.split(' ').every(function (x) { return n.indexOf(x) >= 0; }); });
  }
  function abrirIndividualPux(p) { S.pxInd = { nome: p.nome, termo: p.promax || p.nome }; S.pxAba = 'individual'; telaPuxadores(); }
  function abasPux() {
    return '<div class="chips px-abas" style="padding:0 0 12px">' + [['', 'Todos os puxadores'], ['individual', 'Consulta individual']].map(function (a) {
      return '<button class="chip' + ((S.pxAba || '') === a[0] ? ' ativo' : '') + '" data-pxaba="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div>';
  }
  function ligarAbasPux() { $$('[data-pxaba]').forEach(function (b) { b.addEventListener('click', function () { S.pxAba = b.dataset.pxaba; telaPuxadores(); }); }); }
  // o que conferir nas viagens dele: repetida, sem mapa, fora da ROTINA ou com placa diferente
  function pendenciasPux(vs) {
    var vez = {}, out = []; vs.forEach(function (v) { if (v.mapa) vez[v.mapa] = (vez[v.mapa] || 0) + 1; });
    vs.forEach(function (v) {
      var t = [], r = registroDoMapa(v.mapa);
      if (!v.mapa) t.push('Viagem sem número de mapa'); else if (vez[v.mapa] > 1) t.push('Mapa lançado ' + vez[v.mapa] + ' vezes');
      if (v.mapa && !r) t.push('O mapa não está na ROTINA deste mês');
      if (r && r.placa && v.placa && r.placa !== v.placa) t.push('Placa ' + v.placa + ', na ROTINA está ' + r.placa);
      if (v.cidadeDe === 'confira') t.push('Não deu para saber a cidade: contou como ' + v.cidade);
      if (t.length) out.push({ v: v, t: t });
    });
    return out;
  }
  function telaIndividualPux(d, cab) {
    var I = S.pxInd = S.pxInd || { termo: '' }, gestor = perfil() === 'ADMIN' || perfil() === 'GESTOR';
    if (I.comp !== d.comp) { I.comp = d.comp; I.de = d.de; I.ate = d.ate; }
    var p = I.nome ? todosPux(d).filter(function (x) { return x.nome === I.nome; })[0] : null, achados = p ? [] : acharPux(d, I.termo), corpo, vs = [], cids = [];
    if (!p) {
      corpo = !I.termo ? '<div class="bloco"><p>Digite o código PROMAX ou o nome do puxador, ou escolha na lista:</p><div class="ind-achados">' + botoes(achados = todosPux(d).sort(function (a, b) { return a.nome < b.nome ? -1 : 1; })) + '</div></div>'
        : achados.length ? '<div class="bloco"><h3>Quem você quer ver?</h3><div class="ind-achados">' + botoes(achados) + '</div></div>'
          : '<div class="bloco"><p>Não achei "' + esc(I.termo) + '" entre os puxadores.</p></div>';
    } else {
      vs = p.viagens.filter(function (v) { return v.data >= I.de && v.data <= I.ate; }); cids = p.cidades || [];
      corpo = corpoPux(p);
    }
    function botoes(l) { return l.map(function (x, i) { return '<button class="btn" data-pxi="' + i + '"><b>' + esc(x.promax || '—') + '</b> ' + esc(x.nome) + (x.fora ? ' · fora da lista' : '') + '</button>'; }).join(''); }
    function corpoPux() {
      var dias = {}, ativos = d.puxadores.filter(function (x) { return x.viagens.length; });
      function dentro(l) { return l.filter(function (v) { return v.data >= I.de && v.data <= I.ate; }).length; }
      vs.forEach(function (v) { dias[v.data] = (dias[v.data] || 0) + 1; });
      var nd = Object.keys(dias).length, media = ativos.length ? ativos.reduce(function (a, x) { return a + dentro(x.viagens); }, 0) / ativos.length : 0, pend = pendenciasPux(vs), c = p.confirmacao;
      function n1(v) { return v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
      function tops(k) { var m = {}; vs.forEach(function (v) { if (v[k]) m[v[k]] = (m[v[k]] || 0) + 1; }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 3).map(function (x) { return esc(x) + ' (' + m[x] + ')'; }).join('<br>') || '—'; }
      var contam = vs.filter(function (v) { return !v.noMapa; });
      var porCid = cids.map(function (x) { var n = cids.length > 1 ? contam.filter(function (v) { return v.cidade === x.cidade; }).length : contam.length; return { c: x, n: n, total: p.rem ? x.valor * n : 0 }; });
      var g = ganhosNoPeriodo(p, I.de, I.ate), total = porCid.reduce(function (a, x) { return a + x.total; }, 0) + g.porMapa + g.porCaixa, inteiro = I.de === d.de && I.ate === d.ate;
      return '<div class="bloco ind-topo"><div><h3>' + esc(p.nome) + '</h3><p>Puxador · PROMAX <b>' + esc(p.promax || '—') + '</b> · ' + esc(p.cidade || 'fora da lista') + '<br>Viagens de <b>' + R.dataBR(I.de) + '</b> a <b>' + R.dataBR(I.ate) + '</b></p></div>' +
        '<div class="acoes"><button class="btn verde-claro" id="piImagem">' + icone('imagem') + 'Copiar imagem</button><button class="btn principal" id="piFolha">' + icone('doc') + 'Ver PDF para imprimir</button><button class="btn" id="piExcel">' + icone('baixar') + 'Exportar Excel</button>' +
        (!gestor ? '' : p.fora ? '<button class="btn" data-px-fora="' + esc(p.nome) + '">Informar cidade e valor</button>' : '<button class="btn" data-px-cad="' + p.linha + '">Editar cidade e valor</button><button class="btn" data-px-mapa="' + esc(p.promax) + '|">+ Mapa com valor</button>') + '</div></div>' +
        '<div class="cartoes"><div class="cartao"><span>Viagens</span><b>' + vs.length + '</b></div><div class="cartao"><span>Dias com viagem</span><b>' + nd + '</b></div>' +
        '<div class="cartao"><span>Dias com mais de 1 viagem</span><b>' + Object.keys(dias).filter(function (k) { return dias[k] > 1; }).length + '</b></div><div class="cartao"><span>Média dos puxadores</span><b>' + n1(media) + '</b></div>' +
        '<div class="cartao' + (pend.length ? ' erro' : ' ok') + '"><span>Viagens para conferir</span><b>' + pend.length + '</b></div>' + (p.rem ? '<div class="cartao"><span>' + (inteiro ? 'Valor final' : 'Total no período') + ' (só gestores)</span><b>' + moeda(inteiro ? p.rem.valorFinal : total) + '</b></div>' : '') + '</div>' +
        '<div class="duas-colunas"><div class="bloco"><h3>Desempenho</h3><table class="ind-tab"><tr><th>Viagens por dia</th><td>' + n1(nd ? vs.length / nd : 0) + '</td></tr>' +
        '<tr><th>Comparado com a média</th><td>' + (vs.length && media ? n1(Math.abs(vs.length - media)) + ' viagem(ns) ' + (vs.length >= media ? 'acima' : 'abaixo') : '—') + '</td></tr>' +
        '<tr><th>Motoristas que mais atendeu</th><td>' + tops('motorista') + '</td></tr><tr><th>Placas mais usadas</th><td>' + tops('placa') + '</td></tr>' +
        (porCid.length ? '<tr><th>Por cidade</th><td>' + porCid.map(function (x) { return esc(x.c.cidade || '—') + ': ' + x.n + (p.rem ? ' x ' + moeda(x.c.valor) + ' = <b>' + moeda(x.total) + '</b>' : ''); }).join('<br>') + '</td></tr>' : '') +
        (g.mapas.length ? '<tr><th>Mapas com valor</th><td>' + g.mapas.length + ' mapa(s) = <b>' + moeda(g.porMapa) + '</b></td></tr>' : '') +
        (g.caixa ? '<tr><th>Produtividade</th><td>' + num(g.caixas) + ' caixas x ' + moeda(g.caixa.valor) + ' = <b>' + moeda(g.porCaixa) + '</b></td></tr>' : '') +
        (p.rem && p.rem.combustivel ? '<tr><th>Combustível</th><td>' + moeda(p.rem.combustivel) + ' no mês</td></tr>' : '') + '</table></div>' +
        '<div class="bloco"><h3>Conferência e pendências</h3><p>' + (c && c.situacao ? (c.situacao === 'CONFIRMADO' ? 'Ele conferiu e disse que está tudo certo' : 'Ele informou diferença') + ' em ' + esc(R.dataBR(String(c.enviado_em).slice(0, 10))) + ', com ' + esc(c.viagens) + ' viagem(ns).' + (c.obs ? '<br>💬 "' + esc(c.obs) + '"' : '') : 'Ele ainda não conferiu as viagens deste mês.') + '</p>' +
        (p.rem ? '<p>Valor que ele informou: ' + valorInformado(p) + '</p>' : '') +
        (pend.length ? '<ul class="alertas ind-pend">' + pend.map(function (x) { return '<li class="erro"' + (gestor ? ' data-px-edit="' + x.v.linha + '"' : '') + '><b>Mapa ' + esc(x.v.mapa || '—') + ' · ' + R.dataBR(x.v.data) + '</b>' + esc(x.t.join(' | ')) + '</li>'; }).join('') + '</ul>' : '<p>Nenhuma viagem com problema.</p>') + '</div></div>' +
        '<div class="tabela-wrap" style="margin-top:16px">' + tabelaViagensPux(vs, gestor) + '</div>' + ganhosPux(p, I.de, I.ate);
    }
    var mudou = I.de !== d.de || I.ate !== d.ate;
    $('#conteudo').innerHTML = '<div class="pagina">' + cab + abasPux() + '<form class="ind-form" id="piForm" autocomplete="off"><label>Código PROMAX ou nome<input id="piTermo" value="' + esc(I.termo) + '"></label>' +
      '<label>Começa em<input type="date" id="piDe" min="' + d.de + '" max="' + d.ate + '" value="' + I.de + '"></label><label>Termina em<input type="date" id="piAte" min="' + d.de + '" max="' + d.ate + '" value="' + I.ate + '"></label>' +
      '<button class="btn principal">Consultar</button>' + (p ? '<button type="button" class="btn" id="piOutro">Ver outro puxador</button>' : '') + (mudou ? '<button type="button" class="btn" id="piMes">Mês inteiro</button>' : '') + '</form>' +
      '<p class="conf-ajuda" style="margin-top:-6px">Para ver outro mês, troque a competência no alto da página.</p>' + corpo + '</div>';
    ligarTopoPux(); ligarEdicaoPux(d); ligarAbasPux();
    $('#piForm').noValidate = true;
    $('#piForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var t = $('#piTermo').value.trim(), de = $('#piDe').value, ate = $('#piAte').value;
      if (!de || !ate || de > ate || de < d.de || ate > d.ate) { aviso('Escolha datas de ' + R.dataBR(d.de) + ' a ' + R.dataBR(d.ate) + '. Para outro mês, troque a competência no alto.', 'erro'); return; }
      if (t !== I.termo) I.nome = '';
      I.termo = t; I.de = de; I.ate = ate;
      var l = I.nome ? [] : acharPux(d, t); if (l.length === 1) I.nome = l[0].nome;
      telaPuxadores();
    });
    if ($('#piMes')) $('#piMes').addEventListener('click', function () { I.comp = ''; telaPuxadores(); });
    if ($('#piOutro')) $('#piOutro').addEventListener('click', function () { I.nome = I.termo = ''; telaPuxadores(); });
    $$('[data-pxi]').forEach(function (b) { b.addEventListener('click', function () { abrirIndividualPux(achados[+b.dataset.pxi]); }); });
    if (!p) return;
    // imagem e folha vão para o puxador: sem valores em dinheiro
    function folhaPux() {
      if (!vs.length) { aviso('Não há viagens para mostrar neste período.', 'erro'); return null; }
      var dias = {}; vs.forEach(function (v) { dias[v.data] = 1; });
      return { titulo: C.NOME_SISTEMA, pes: { cod: p.promax || '—', nome: p.nome, funcao: 'PUXADOR' }, de: I.de, ate: I.ate, dias: Object.keys(dias).length, correcao: '',
        mapas: vs.map(function (v) { return { slot: 'pux', r: Object.assign(R.registroVazio(), { data: v.data, mapa: v.mapa, placa: v.placa, mot_nome: v.motorista || '' }), cidade: cids.length > 1 ? v.cidade : '' }; }) };
    }
    $('#piImagem').addEventListener('click', function () { var f = folhaPux(); if (f) copiarCanvas(IN.imagem(f), 'Viagens ' + f.pes.cod + ' ' + p.nome + '.png'); });
    $('#piFolha').addEventListener('click', function () { var f = folhaPux(); if (f) verFolha(f); });
    $('#piExcel').addEventListener('click', function () {
      exportar('Viagens ' + (p.promax || '') + ' ' + p.nome + '.xlsx', [{ nome: 'Viagens', cabecalho: ['DATA', 'MAPA', 'PLACA', 'MOTORISTA ENTREGA', 'CIDADE', 'OBSERVAÇÃO'], linhas: vs.map(function (v) { return [R.dataBR(v.data), v.mapa, v.placa, v.motorista, v.cidade || p.cidade, v.obs]; }) }]);
    });
  }
  // ---------- puxadores: edição à mão (só gestores) ----------
  function recarregarPux(msg) { fecharModal(); S.pux = null; S.recarregar = true; aviso(msg, 'ok'); telaPuxadores(); }
  function ligarEdicaoPux(d) {
    var todas = [].concat.apply([], d.puxadores.concat(d.semCadastro).map(function (p) { return p.viagens; })).concat(d.excluidas || []);
    function viagem(l) { return todas.filter(function (v) { return String(v.linha) === l; })[0]; }
    if ($('#pxNovo')) $('#pxNovo').addEventListener('click', function () { formCadastroPux({ nome: '' }, d); });
    $$('[data-px-fora]').forEach(function (b) { b.addEventListener('click', function () { formCadastroPux({ nome: b.dataset.pxFora }, d); }); });
    $$('[data-px-junta]').forEach(function (b) { b.addEventListener('click', function () { juntarPux(d, b.dataset.pxJunta); }); });
    if ($('#pxNova')) $('#pxNova').addEventListener('click', function () { formViagemPux(d, null); });
    $$('[data-px-cad]').forEach(function (b) { b.addEventListener('click', function () { formCadastroPux(d.puxadores.filter(function (p) { return String(p.linha) === b.dataset.pxCad; })[0], d); }); });
    if ($('#pxNovoMapa')) $('#pxNovoMapa').addEventListener('click', function () { formMapaPux(d, '', null); });
    $$('[data-px-mapa]').forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.pxMapa.split('|'), p = d.puxadores.filter(function (x) { return x.promax === k[0]; })[0]; formMapaPux(d, k[0], p.rem.mapas.filter(function (m) { return m.mapa === k[1]; })[0] || null); }); });
    $$('[data-px-edit]').forEach(function (b) { b.addEventListener('click', function () { formViagemPux(d, viagem(b.dataset.pxEdit)); }); });
    $$('[data-px-volta]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = viagem(b.dataset.pxVolta); b.disabled = true;
        Api.puxadorExcluirViagem({ linha: v.linha, antes: v, restaurar: true }).then(function () { recarregarPux('Viagem restaurada.'); }).catch(function (e) { b.disabled = false; falhou(e); });
      });
    });
  }
  // o que ele ganha além das viagens (só gestores): mapas com valor próprio e, para quem também é da distribuição, caixas x valor por caixa
  function ganhosNoPeriodo(p, de, ate) {
    function dentro(m) { return m.data >= de && m.data <= ate; }
    function soma(l, k) { return l.reduce(function (a, m) { return a + m[k]; }, 0); }
    var r = p.rem || {}, ms = (r.mapas || []).filter(dentro), cx = r.caixa || null, cm = cx ? cx.mapas.filter(dentro) : [], n = soma(cm, 'caixas');
    return { mapas: ms, porMapa: soma(ms, 'valor'), caixa: cx, mapasCx: cm, caixas: n, porCaixa: cx ? Math.round(n * cx.valor * 100) / 100 : 0 };
  }
  function ganhosPux(p, de, ate) {
    var g = ganhosNoPeriodo(p, de, ate), h = '', ed = perfil() === 'ADMIN' || perfil() === 'GESTOR';
    if (g.mapas.length) h += '<h4 class="px-ganho">Mapas com valor: ' + moeda(g.porMapa) + '</h4><table class="px-viagens"><tr><th>Data</th><th>Mapa</th><th>Valor</th><th>Viagem</th><th>Observação</th><th></th></tr>' + g.mapas.map(function (m) {
      return '<tr><td>' + R.dataBR(m.data) + '</td><td>' + esc(m.mapa) + '</td><td>' + moeda(m.valor) + '</td><td>' + (m.modo === 'TROCA' ? 'No lugar da viagem' : 'Além da viagem') + '</td><td>' + esc(m.obs) + '</td><td>' + (ed ? '<button class="btn pequeno" data-px-mapa="' + esc(p.promax + '|' + m.mapa) + '">Editar</button>' : '') + '</td></tr>'; }).join('') + '</table>';
    if (g.caixa) h += '<h4 class="px-ganho">Produtividade na distribuição: ' + moeda(g.porCaixa) + '</h4><p class="conf-ajuda">' + num(g.caixas) + ' caixas x ' + moeda(g.caixa.valor) + '. Mapas da ROTINA em que ele é o motorista ou Motorista 2 (código ' + g.caixa.cod + '), com as mesmas caixas da aba Remuneração.</p>' +
      (g.mapasCx.length ? '<table class="px-viagens"><tr><th>Data</th><th>Mapa</th><th>Placa</th><th>Caixas</th><th>Valor</th></tr>' + g.mapasCx.map(function (m) {
        return '<tr><td>' + R.dataBR(m.data) + '</td><td>' + esc(m.mapa) + '</td><td>' + esc(m.placa) + '</td><td>' + (m.caixas ? num(m.caixas) : '<small class="px-semcpf">sem caixas</small>') + '</td><td>' + moeda(m.caixas * g.caixa.valor) + '</td></tr>'; }).join('') + '</table>' : '<p class="conf-ajuda">Nenhum mapa dele neste período.</p>');
    return h;
  }
  function formMapaPux(d, promax, m0) {
    var m = m0 || { data: '', mapa: '', valor: '', modo: '', obs: '' }, l = d.puxadores.filter(function (p) { return p.promax; }).sort(function (a, b) { return a.nome < b.nome ? -1 : 1; });
    abrirModal(m0 ? 'Editar mapa com valor' : 'Mapa com valor', '<div id="errosForm"></div><p>Para o mapa que tem um valor próprio, por exemplo 150,00. Ele entra no total do puxador junto com as viagens.</p><div class="form-grade">' +
      '<div class="campo c6"><label>Puxador *</label><select id="pmQuem"' + (m0 ? ' disabled' : '') + '><option value="">Escolha</option>' + l.map(function (p) { return '<option value="' + esc(p.promax) + '"' + (p.promax === promax ? ' selected' : '') + '>' + esc(p.promax + ' - ' + p.nome) + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo"><label>Mapa *</label><input id="pmMapa" inputmode="numeric" maxlength="6" value="' + esc(m.mapa) + '"></div>' +
      '<div class="campo"><label>Data do mapa *</label><input type="date" id="pmData" value="' + esc(m.data) + '"><small class="pm-dica" id="pmDataDica" aria-live="polite"></small></div>' +
      '<div class="campo"><label>Valor do mapa (R$) *</label><input id="pmValor" inputmode="decimal" placeholder="0,00" autocomplete="off" value="' + esc(valorTxt(m.valor)) + '"><small class="pm-dica" id="pmPuxada" aria-live="polite"></small></div>' +
      '<div class="campo c6" id="pmModoCx" hidden><label>Esse mapa também está nas viagens dele</label><select id="pmModo"><option value="SOMA">Ganha os dois: a viagem e o mapa</option><option value="TROCA"' + (m.modo === 'TROCA' ? ' selected' : '') + '>Ganha só o valor do mapa, no lugar da viagem</option></select></div>' +
      '<div class="campo c6"><label>Observação</label><input id="pmObs" value="' + esc(m.obs) + '"></div></div>',
      (m0 ? '<button class="btn perigo" id="pmExcluir" style="margin-right:auto">Tirar este mapa</button>' : '') + '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="pmSalvar">Salvar</button>');
    function nMapa() { var t = $('#pmMapa').value.replace(/\D/g, ''); return t ? String(Number(t)) : ''; }
    function viagemDele() { var p = l.filter(function (x) { return x.promax === $('#pmQuem').value; })[0], n = nMapa(); return p && n ? p.viagens.filter(function (v) { return String(Number(v.mapa)) === n; })[0] : null; }
    function ver() {
      var v = viagemDele(), r = registroDoMapa(nMapa());
      $('#pmModoCx').hidden = !v; valorPuxada(); dataDoMapa(v || r);
    }
    // só informa quanto ele ganha por puxada; não preenche nem muda o valor digitado
    function valorPuxada() {
      var p = l.filter(function (x) { return x.promax === $('#pmQuem').value; })[0], cs = ((p && p.cidades) || []).filter(function (c) { return c.valor; });
      $('#pmPuxada').innerHTML = !p ? '' : cs.length > 1 ? 'Valor da puxada: ' + cs.map(function (c) { return esc(c.cidade) + ' <b>' + moeda(c.valor) + '</b>'; }).join(' · ')
        : p.rem && valoresPux(p)[0] ? 'O valor da puxada é <b>' + moedasPux(p) + '</b>' : 'Este puxador está sem valor de puxada no cadastro.';
    }
    // a data do mapa é a emissão da 03.11.20; sem ela, a da viagem ou da planilha. O que foi digitado à mão não é trocado
    var dataAuto = '';
    function dataDoMapa(outra) {
      var cheio = $('#pmMapa').value.replace(/\D/g, '').length === 6, C6 = S.conf, lendo = C6 && C6.carregando, b = cheio && C6 && C6.dados ? LC.buscar(lancIndice(), nMapa()) : null;
      var em = (b && b.emissao) || '', dt = cheio ? em || (lendo ? '' : (b && b.data) || (outra && outra.data) || '') : '', i = $('#pmData');
      if (!m0 && (!i.value || i.value === dataAuto)) { i.value = dt; dataAuto = dt; }
      $('#pmDataDica').innerHTML = !cheio ? '' : em ? (i.value === em ? '✓ Emissão na 03.11.20' : 'Na 03.11.20 a emissão é <b>' + R.dataBR(em) + '</b>') + (em < d.de || em > d.ate ? '. Entra em ' + esc(R.nomeCompetencia(R.competencia(em, diaIni()))) : '')
        : lendo ? 'Procurando a data na 03.11.20…' : C6 && C6.erro ? 'Não consegui ler a 03.11.20. Confira a data.' : 'Este mapa não está na 03.11.20 importada. ' + (dt ? 'Confira a data.' : 'Digite a data.');
    }
    $('#pmMapa').addEventListener('input', ver); $('#pmQuem').addEventListener('change', ver); $('#pmData').addEventListener('change', ver); ver();
    var campo = $('#pmMapa'); carregarConferencia().then(function () { setTimeout(function () { if ($('#pmMapa') === campo) ver(); }, 0); });
    $('#pmSalvar').addEventListener('click', function () {
      var b = this, x = { antes: m0 ? m0.mapa : '', promax: $('#pmQuem').value, data: $('#pmData').value, mapa: nMapa(), valor: lerValor($('#pmValor').value), modo: viagemDele() ? $('#pmModo').value : 'SOMA', obs: $('#pmObs').value.trim() };
      if (!x.promax || !x.mapa || !x.data) { errosNoForm('Preencha o puxador, o mapa e a data.'); return; }
      if (!(x.valor > 0)) { errosNoForm('Digite o valor do mapa, por exemplo 150,00.'); return; }
      b.disabled = true;
      Api.puxadorSalvarMapa(x).then(function () { recarregarPux((m0 ? 'Mapa alterado.' : 'Mapa incluído no total do puxador.') + (x.data < d.de || x.data > d.ate ? ' A data é de outra competência: veja no mês dela.' : '')); }).catch(function (e) { b.disabled = false; errosNoForm(e.message); });
    });
    if (m0) $('#pmExcluir').addEventListener('click', function () {
      confirmar('Tirar o valor do mapa ' + m0.mapa + ' (' + moeda(m0.valor) + ')? Para voltar, é preciso lançar de novo.', 'Tirar').then(function (ok) {
        if (ok) Api.puxadorExcluirMapa({ promax: promax, mapa: m0.mapa }).then(function () { recarregarPux('Mapa tirado do total.'); }).catch(falhou);
      });
    });
  }
  // puxador que também dirige na distribuição: valor por caixa pelo tempo de casa, como na planilha de Remuneração
  var NIVEIS_CX = [[0.22, 'Nível 1 (novo)'], [0.24, 'Nível 2 (intermediário)'], [0.26, 'Nível 3 (sênior)'], [0.29, 'Nível 4 (veterano)']];
  function blocoCaixa(caixa, atual, quemEh) {
    caixa.innerHTML = '<label class="px-tambem"><input type="checkbox" id="pcCaixa"' + (atual ? ' checked' : '') + '> Também é motorista da distribuição: ganha por caixa + viagens</label><div class="pux-cid" id="pcCaixaCx" hidden><div class="campo"><label>Código dele como motorista</label><input id="pcCodMot" inputmode="numeric" value="' + (atual ? atual.cod : '') + '"></div>' +
      '<div class="campo"><label>Valor por caixa (R$)</label><input id="pcValCx" list="dlNiveis" inputmode="decimal" autocomplete="off" value="' + (atual ? valorTxt(atual.valor) : '') + '"><datalist id="dlNiveis">' + NIVEIS_CX.map(function (n) { return '<option value="' + valorTxt(n[0]) + '">' + n[1] + '</option>'; }).join('') + '</datalist></div></div><p id="pcCaixaInfo" hidden>0,22 nível 1 (novo) · 0,24 nível 2 · 0,26 nível 3 · 0,29 nível 4 (veterano), da planilha de Remuneração. O valor vale para todos os meses.</p>';
    function ver() {
      var on = $('#pcCaixa').checked; $('#pcCaixaCx').hidden = $('#pcCaixaInfo').hidden = !on;
      if (on && !$('#pcCodMot').value) { var m = quemEh(); if (m) $('#pcCodMot').value = m; }
    }
    $('#pcCaixa').addEventListener('change', ver); ver();
    return {
      erro: function () { return !$('#pcCaixa').checked ? '' : !Number($('#pcCodMot').value.replace(/\D/g, '')) ? 'Informe o código dele como motorista.' : !(lerValor($('#pcValCx').value) > 0) ? 'Digite o valor por caixa, por exemplo 0,26.' : ''; },
      ler: function () { return $('#pcCaixa').checked ? { cod: Number($('#pcCodMot').value.replace(/\D/g, '')), valor: lerValor($('#pcValCx').value) } : null; }
    };
  }
  function errosNoForm(e) { $('#errosForm').innerHTML = '<div class="erros-form">' + esc(e) + '</div>'; }
  function formViagemPux(d, v0) {
    var v = v0 || { data: '', puxador: '', motorista: '', mapa: '', placa: '', obs: '' }, nomes = d.puxadores.map(function (p) { return p.nome; }).sort();
    if (v.puxador && nomes.indexOf(v.puxador) < 0) nomes.unshift(v.puxador);
    abrirModal(v0 ? 'Editar viagem do puxador' : 'Nova viagem de puxador', '<div id="errosForm"></div><div class="form-grade">' +
      '<div class="campo c6"><label>Puxador *</label><select data-v="puxador"><option value="">Escolha</option>' + nomes.map(function (n) { return '<option' + (n === v.puxador ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select><div class="pv-cad" id="pvCad"></div></div>' +
      '<div class="campo"><label>Data do mapa *</label><input type="date" data-v="data" value="' + esc(v.data) + '"></div>' +
      '<div class="campo"><label>Mapa *</label><input data-v="mapa" inputmode="numeric" maxlength="6" value="' + esc(v.mapa) + '"></div>' +
      '<div class="campo"><label>Placa</label><input data-v="placa" maxlength="8" value="' + esc(v.placa) + '"></div>' +
      '<div class="campo c6"><label>Motorista da entrega</label><input data-v="motorista" list="dlMotoristas" value="' + esc(v.motorista) + '"></div>' +
      '<div class="campo c6" id="pvCidadeCx" hidden><label>Cidade</label><select id="pvCidade"></select></div>' +
      '<div class="campo c6"><label>Observação</label><input data-v="obs" value="' + esc(v.obs) + '"></div></div>',
      (v0 ? '<button class="btn perigo" id="pvExcluir" style="margin-right:auto">Excluir viagem</button>' : '') + '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="pvSalvar">Salvar</button>');
    ligarPlaca($('[data-v="placa"]'));
    // só para puxador de duas cidades: de qual cidade é esta viagem
    function verCidade() {
      var n = $('[data-v="puxador"]').value, p = d.puxadores.filter(function (x) { return x.nome === n; })[0], l = (p && p.cidades) || [];
      // cidade e valor dele, com o mesmo formulário de Editar puxador
      $('#pvCad').innerHTML = !n ? '' : (l.length ? esc(l.map(function (c) { return (c.cidade || 'sem cidade') + (c.valor ? ', ' + moeda(c.valor) : ''); }).join(' / ')) : 'Ainda sem cidade e valor') + ' <button type="button" class="btn pequeno" id="pvEditarCad">' + (p ? 'Editar' : 'Informar') + ' cidade e valor</button>';
      if (n) $('#pvEditarCad').addEventListener('click', function () { formCadastroPux(p || { nome: n }, d); });
      $('#pvCidadeCx').hidden = l.length < 2;
      $('#pvCidade').innerHTML = '<option value="">Automática (pela placa no Xadrez)</option>' + l.map(function (c) { return '<option' + (v.cidadeDe === 'manual' && v.cidade === c.cidade ? ' selected' : '') + '>' + esc(c.cidade) + '</option>'; }).join('');
    }
    $('[data-v="puxador"]').addEventListener('change', verCidade); verCidade();
    $('[data-v="mapa"]').addEventListener('change', function () { // mapa que está na rotina completa o que estiver vazio
      var r = registroDoMapa(this.value); if (!r) return;
      [['data', r.data], ['placa', r.placa], ['motorista', r.mot_nome]].forEach(function (x) { var e = $('[data-v="' + x[0] + '"]'); if (!e.value) e.value = x[1] || ''; });
    });
    $('#pvSalvar').addEventListener('click', function () {
      var n = {}, b = this; $$('[data-v]').forEach(function (e) { n[e.dataset.v] = e.value.trim(); });
      n.placa = lerPlaca(n.placa);
      if (!$('#pvCidadeCx').hidden) n.cidade = $('#pvCidade').value;
      if (!n.puxador || !n.data || !n.mapa) { errosNoForm('Preencha o puxador, a data e o mapa.'); return; }
      if (n.placa && !R.placaValida(n.placa)) { errosNoForm('Confira a placa.'); return; }
      b.disabled = true;
      Api.puxadorSalvarViagem({ linha: v0 ? v0.linha : null, antes: v0, viagem: n }).then(function () { recarregarPux(v0 ? 'Viagem alterada.' : 'Viagem incluída.'); }).catch(function (e) { b.disabled = false; errosNoForm(e.message); });
    });
    if (v0) $('#pvExcluir').addEventListener('click', function () {
      confirmar('Excluir a viagem do mapa ' + v0.mapa + ' de ' + R.dataBR(v0.data) + ' (' + v0.puxador + ')? Ela deixa de contar para o puxador, e dá para restaurar no fim desta página.', 'Excluir viagem').then(function (ok) {
        if (ok) Api.puxadorExcluirViagem({ linha: v0.linha, antes: v0 }).then(function () { recarregarPux('Viagem excluída.'); }).catch(falhou);
      });
    });
  }
  // ---------- cidades e valor por viagem do puxador (ficha do colaborador e tela Puxadores) ----------
  function valorTxt(v) { return v ? Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''; }
  function lerValor(t) { t = String(t || '').replace(/[R$\s]/g, ''); if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.'); return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; }
  function blocoCidades(caixa, cidades, precos) {
    function linha(c) {
      var d = document.createElement('div'); d.className = 'pux-cid';
      d.innerHTML = '<div class="campo"><label>Cidade</label><input data-cid list="dlCidPux" autocomplete="off" value="' + esc(c.cidade) + '"></div>' +
        '<div class="campo"><label>Valor por viagem (R$)</label><input data-val inputmode="decimal" placeholder="0,00" autocomplete="off" value="' + esc(valorTxt(c.valor)) + '"></div>' +
        '<button type="button" class="btn" title="Tirar esta cidade" aria-label="Tirar esta cidade">✕</button>';
      $('[data-cid]', d).addEventListener('change', function () { // cidade que outro puxador já faz: traz o valor dela
        var k = R.norm(this.value), v = $('[data-val]', d), x = Object.keys(precos).filter(function (n) { return R.norm(n) === k; })[0];
        if (x) { this.value = x; if (!v.value) v.value = valorTxt(precos[x]); }
      });
      $('[data-val]', d).addEventListener('focus', function () { this.select(); }); // digitar troca o valor sugerido
      $('button', d).addEventListener('click', function () { d.remove(); if (!$$('.pux-cid', caixa).length) linha({ cidade: '', valor: '' }); });
      $('.pux-cids', caixa).appendChild(d); return d;
    }
    caixa.innerHTML = '<datalist id="dlCidPux">' + Object.keys(precos).sort().map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist><div class="pux-cids"></div><button type="button" class="btn pequeno" data-mais>+ Outra cidade</button>';
    (cidades.length ? cidades : [{ cidade: '', valor: '' }]).forEach(linha);
    $('[data-mais]', caixa).addEventListener('click', function () { $('[data-cid]', linha({ cidade: '', valor: '' })).focus(); });
    function ler() { return $$('.pux-cid', caixa).map(function (d) { return { cidade: $('[data-cid]', d).value.trim().toUpperCase(), valor: $('[data-val]', d).value.trim() }; }).filter(function (c) { return c.cidade || c.valor; }); }
    var inicio = JSON.stringify(ler());
    return {
      vazio: function () { return !ler().length; },
      mudou: function () { return JSON.stringify(ler()) !== inicio; },
      erro: function () {
        var l = ler(), v = {};
        if (!l.length) return 'Informe a cidade e o valor por viagem.';
        for (var i = 0; i < l.length; i++) {
          if (!l[i].cidade) return 'Escreva o nome da cidade.';
          if (!(lerValor(l[i].valor) > 0)) return 'Digite o valor por viagem de ' + l[i].cidade + ', por exemplo 54,52.';
          if (v[R.norm(l[i].cidade)]) return 'A cidade ' + l[i].cidade + ' está repetida.';
          v[R.norm(l[i].cidade)] = 1;
        }
        return '';
      },
      ler: function () { return ler().map(function (c) { return { cidade: c.cidade, valor: lerValor(c.valor) }; }); }
    };
  }
  var AVISO_VALOR = 'O valor novo vale para todos os meses, inclusive os que já passaram. Com duas cidades, o site vê a cidade de cada viagem pela placa no Xadrez, e você pode trocar em Editar na viagem.';
  // nome fora do PAINEL que é de alguém que já está lá, escrito de outro jeito ("MAURO AYRES" e "MAURO AYRES CACERES")
  function parPux(d, nome) { var l = d.puxadores.filter(function (p) { return R.nomesConferem(p.nome.split(' - ')[0], nome.split(' - ')[0]); }); return l.length === 1 ? l[0] : null; }
  function juntarPux(d, nome) {
    var par = parPux(d, nome), vs = d.semCadastro.filter(function (x) { return x.nome === nome; })[0].viagens;
    confirmar('Passar ' + vs.length + ' viagem(ns) deste mês de "' + nome + '" para "' + par.nome + '"? O nome muda na planilha dos puxadores.', 'Juntar').then(function (ok) {
      if (!ok) return;
      aviso('Juntando…', 'ok');
      vs.reduce(function (p, v) { return p.then(function () { return Api.puxadorSalvarViagem({ linha: v.linha, antes: v, viagem: Object.assign({}, v, { puxador: par.nome }) }); }); }, Promise.resolve())
        .then(function () { recarregarPux('Viagens juntadas em ' + par.nome + '.'); }).catch(function (e) { S.pux = null; telaPuxadores(); falhou(e); });
    });
  }
  // quem é este puxador no cadastro: pelo nome do formulário ("FULANO - NAVIRAÍ"), só se não houver dúvida
  function colabDoPux(nome) {
    var n = String(nome || '').split(' - ')[0], l = n ? S.dados.colaboradores.filter(function (c) { return !principalDe(c) && R.nomesConferem(c.nome, n); }) : [];
    var ig = l.filter(function (c) { return R.norm(c.nome) === R.norm(n); }); if (ig.length) l = ig;
    var px = l.filter(function (c) { return R.norm(c.funcao) === 'PUXADOR'; }); if (px.length) l = px;
    return l.length === 1 ? l[0] : null;
  }
  // o mesmo formulário para editar quem está no PAINEL e para incluir quem ainda não está (p sem linha)
  function formCadastroPux(p, d) {
    var novo = !p.linha, cad = novo ? S.dados.colaboradores.filter(function (c) { return !principalDe(c) && !inativo(c.status); }).sort(function (a, b) { return a.nome < b.nome ? -1 : 1; }) : [], quem = novo ? colabDoPux(p.nome) : null;
    var nomes = d.semCadastro.map(function (x) { return x.nome; }); if (novo && p.nome && nomes.indexOf(p.nome) < 0) nomes.push(p.nome);
    abrirModal(novo ? 'Incluir puxador' : 'Editar puxador', '<div id="errosForm"></div>' + (novo ? '' : '<p><b>' + esc(p.nome) + '</b><br><small>O nome não muda aqui, porque precisa ser igual ao do formulário dos puxadores.</small></p>') + '<div class="form-grade">' +
      (novo ? '<div class="campo c6"><label>Quem é (código ou nome do cadastro) *</label><input id="pcQuem" list="dlQuemPux" autocomplete="off" value="' + (quem ? esc(nomeColab(quem)) : '') + '"><datalist id="dlQuemPux">' + cad.map(function (c) { return '<option value="' + esc(nomeColab(c)) + '">'; }).join('') + '</datalist><small id="pcInfo"></small></div>' +
        '<div class="campo c6"><label>Nome dele no formulário dos puxadores</label><select id="pcNome"></select><small>Precisa ser o mesmo nome do formulário, para as viagens contarem para ele.</small></div>' : '') +
      '<div class="campo c3"><label>PROMAX *</label><input id="pcPromax" inputmode="numeric" value="' + esc(p.promax || '') + '"></div>' +
      '<div class="campo c3"><label>' + (p.temCpf ? 'Novo CPF (vazio mantém o atual)' : novo || p.cpfCadastro ? 'CPF (vazio usa o do cadastro)' : 'CPF (falta cadastrar)') + '</label><input id="pcCpf" inputmode="numeric" maxlength="14" autocomplete="off"></div>' +
      '<div class="pux-bloco"><h4>Cidade e valor por viagem</h4><div id="pcCidades"></div><p>' + AVISO_VALOR + '</p></div><div class="pux-bloco"><h4>Produtividade na distribuição</h4><div id="pcCaixaBloco"></div></div></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="pcSalvar">Salvar</button>');
    var precos = {};
    d.puxadores.forEach(function (x) { (x.cidades || []).forEach(function (c) { if (c.cidade && c.valor && precos[c.cidade] == null) precos[c.cidade] = c.valor; }); });
    var bc = blocoCidades($('#pcCidades'), p.cidades || [], precos);
    var bx = blocoCaixa($('#pcCaixaBloco'), p.rem && p.rem.caixa, function () { // cadastro de motorista da mesma pessoa
      var n = (quem ? quem.nome : p.nome || '').split(' - ')[0], l = n ? S.dados.colaboradores.filter(function (c) { return R.norm(c.funcao) === 'MOTORISTA' && R.nomesConferem(c.nome, n); }) : [];
      return l.length === 1 ? l[0].cod : '';
    });
    if (novo) {
      var verNomes = function (escolha) {
        if (!$('#pcNome')) return;
        $('#pcNome').innerHTML = '<option value="">Igual ao do cadastro</option>' + nomes.map(function (n) { return '<option' + (n === escolha ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
      };
      var verQuem = function () {
        var t = R.norm($('#pcQuem').value); quem = cad.filter(function (c) { return R.norm(nomeColab(c)) === t; })[0] || null;
        $('#pcInfo').textContent = !quem ? (t ? 'Escolha a pessoa na lista.' : '') : R.norm(quem.funcao) === 'PUXADOR' ? '' : 'Na distribuição passa a valer puxador. O cadastro de ' + quem.funcao.toLowerCase() + ' fica guardado como o do RH.';
        if (!quem) return;
        $('#pcPromax').value = quem.cod;
        var sug = nomes.filter(function (n) { return R.nomesConferem(n.split(' - ')[0], quem.nome); }), ig = sug.filter(function (n) { return R.norm(n) === R.norm(quem.nome); }); if (ig.length) sug = ig;
        if (!p.nome) verNomes(sug.length === 1 ? sug[0] : '');
      };
      verNomes(p.nome); verQuem(); $('#pcQuem').addEventListener('input', verQuem);
      // nomes do formulário nos últimos 90 dias, não só no mês aberto
      Api.puxadorFicha('0', '').then(function (r) { if (!$('#pcNome')) return; var at = $('#pcNome').value; r.nomes.forEach(function (n) { if (nomes.indexOf(n) < 0) nomes.push(n); }); nomes.sort(); verNomes(at); if (!at) verQuem(); }).catch(function () {});
      if (!S.fichas) lerFichas().catch(function () {});
    }
    $('#pcSalvar').addEventListener('click', function () {
      var b = this, cpf = $('#pcCpf').value.replace(/\D/g, ''), promax = Number($('#pcPromax').value.replace(/\D/g, ''));
      if (novo && !quem) { errosNoForm('Escolha na lista quem é o puxador. Se a pessoa não aparece, inclua antes em Colaboradores.'); return; }
      if (!promax) { errosNoForm('Informe o código PROMAX.'); return; }
      if (cpf && cpf.length !== 11) { errosNoForm('O CPF precisa ter 11 números.'); return; }
      if (bc.erro() || bx.erro()) { errosNoForm(bc.erro() || bx.erro()); return; }
      var px = novo ? acharColaborador('PUXADOR', promax) : null;
      if (px && px !== quem && !R.nomesConferem(px.nome, quem.nome)) { errosNoForm('O código ' + promax + ' de puxador já é de ' + px.nome + '.'); return; }
      b.disabled = true;
      var nome = novo ? $('#pcNome').value || quem.nome : p.nome;
      if (novo && !cpf) cpf = fichaDe(quem).cpf || '';
      Api.puxadorSalvarCadastro({ linha: p.linha || null, nome: nome, promax: String(promax), cpf: cpf, cidades: bc.ler(), caixa: bx.ler() }).then(function (r) {
        var fim = r && r.painel === false ? ' Ficou salvo no site: o PAINEL do Excel é protegido.' : '';
        if (!novo) { recarregarPux('Puxador alterado.' + fim); return; }
        return virarPuxador(quem, promax).then(function () { recarregarPux('Puxador incluído, com cidade e valor.' + fim); })
          .catch(function (e) { recarregarPux('Puxador incluído. Falta associar o cadastro em Colaboradores: ' + e.message); });
      }).catch(function (e) { b.disabled = false; errosNoForm(e.message); });
    });
  }
  // cria o cadastro de puxador, se faltar, e deixa o de motorista ou ajudante como o do RH
  function virarPuxador(c, promax) {
    if (R.norm(c.funcao) === 'PUXADOR') return Promise.resolve();
    var px = acharColaborador('PUXADOR', promax), novo = { cod: promax, nome: c.nome, funcao: 'PUXADOR', status: c.status || 'Ativo' };
    return (px ? Promise.resolve() : Api.salvarColaboradores([novo], 'Incluído PUXADOR ' + promax + ' ' + c.nome).then(function () { S.dados.colaboradores.push(novo); px = novo; }))
      .then(function () { return gravarAssociacao(px, c, false); });
  }
  function tabelaViagensPux(vs, editar, excluidas) {
    if (!vs.length) return '<p class="conf-ajuda">Nenhuma viagem neste mês.</p>';
    var comC = vs.some(function (v) { return v.cidade; });
    return '<table class="px-viagens"><tr><th>Data</th><th>Motorista da entrega</th><th>Mapa</th><th>Placa</th>' + (comC ? '<th>Cidade</th>' : '') + '<th>Observação</th>' + (editar ? '<th></th>' : '') + '</tr>' +
      vs.map(function (v) { return '<tr><td>' + R.dataBR(v.data) + '</td><td>' + esc(v.motorista) + '</td><td>' + esc(v.mapa) + '</td><td>' + esc(v.placa) + '</td>' + (comC ? '<td>' + esc(v.cidade) + (v.cidadeDe === 'confira' ? ' <small class="px-semcpf">confira</small>' : '') + '</td>' : '') + '<td>' + esc(v.obs) + '</td>' +
        (editar ? '<td>' + (excluidas ? esc(v.puxador.replace(/^EXCLU[IÍ]DA - /i, '')) + ' <button class="btn pequeno" data-px-volta="' + v.linha + '">Restaurar</button>' : '<button class="btn pequeno" data-px-edit="' + v.linha + '">Editar</button>') + '</td>' : '') + '</tr>'; }).join('') + '</table>';
  }
  function ligarTopoPux() {
    $('#pxAtu').addEventListener('click', function () { S.pux = null; telaPuxadores(); });
    $('#pxCopiar').addEventListener('click', function () {
      var l = linkPuxadores();
      (navigator.clipboard ? navigator.clipboard.writeText(l) : Promise.reject()).then(function () { aviso('Link copiado: ' + l, 'ok'); }, function () { prompt('Copie o link:', l); });
    });
    $('#pxExp').addEventListener('click', function () {
      var d = S.pux && S.pux.dados; if (!d) return;
      var cv = d.puxadores.some(function (p) { return p.rem; }), mv = [], cm = [];
      if (cv) d.puxadores.forEach(function (p) { if (!p.rem) return; p.rem.mapas.forEach(function (m) { mv.push([p.promax, p.nome, R.dataBR(m.data), m.mapa, m.valor, m.modo === 'TROCA' ? 'NO LUGAR DA VIAGEM' : 'ALÉM DA VIAGEM', m.obs]); }); if (p.rem.caixa) p.rem.caixa.mapas.forEach(function (m) { cm.push([p.promax, p.nome, R.dataBR(m.data), m.mapa, m.placa, m.caixas, p.rem.caixa.valor, Math.round(m.caixas * p.rem.caixa.valor * 100) / 100]); }); });
      var res = d.puxadores.map(function (p) { var c = p.confirmacao && p.confirmacao.situacao ? p.confirmacao : null, r = p.rem, b = valorBate(p);
        return [p.promax, p.cidade, p.nome, p.viagens.length].concat(cv ? [r ? r.matricula : '', r ? (valoresPux(p).length > 1 ? valoresPux(p).join(' / ') : r.pontosViagem) : '', r ? r.pontos : '', r ? r.porMapa : '', r && r.caixa ? r.caixa.total : '', r ? r.combustivel : '', r ? r.valorFinal : ''] : [])
          .concat([c ? (c.situacao === 'CONFIRMADO' ? 'CONFERIU' : 'DIFERENÇA') : 'PENDENTE', c ? c.enviado_em : '', c ? c.obs : '']).concat(cv ? [b == null ? '' : p.confirmacao.valor, b == null ? 'NÃO ENVIOU' : b ? 'BATE' : 'NÃO BATE'] : []); });
      var vs = []; d.puxadores.forEach(function (p) { p.viagens.forEach(function (v) { vs.push([p.promax, p.nome, R.dataBR(v.data), v.motorista, v.mapa, v.placa, v.obs]); }); });
      d.semCadastro.forEach(function (x) { x.viagens.forEach(function (v) { vs.push(['', x.nome + ' (fora da lista)', R.dataBR(v.data), v.motorista, v.mapa, v.placa, v.obs]); }); });
      exportar('Puxadores ' + d.comp + '.xlsx', [
        { nome: 'Resumo', cabecalho: ['PROMAX', 'CIDADE', 'PUXADOR', 'VIAGENS'].concat(cv ? ['MATRÍCULA', 'PONTOS POR VIAGEM', 'PONTOS', 'POR MAPA', 'POR CAIXA', 'COMBUSTÍVEL', 'VALOR FINAL'] : []).concat(['CONFERÊNCIA', 'ENVIADO EM', 'OBSERVAÇÃO']).concat(cv ? ['VALOR INFORMADO POR VIAGEM', 'COMPARADO COM O PAINEL'] : []), linhas: res },
        { nome: 'Viagens', cabecalho: ['PROMAX', 'PUXADOR', 'DATA', 'MOTORISTA ENTREGA', 'MAPA', 'PLACA', 'OBSERVAÇÃO'], linhas: vs }].concat(mv.length ? [{ nome: 'Mapas com valor', cabecalho: ['PROMAX', 'PUXADOR', 'DATA', 'MAPA', 'VALOR', 'VIAGEM', 'OBSERVAÇÃO'], linhas: mv }] : [])
        .concat(cm.length ? [{ nome: 'Produtividade', cabecalho: ['PROMAX', 'PUXADOR', 'DATA', 'MAPA', 'PLACA', 'CAIXAS', 'VALOR POR CAIXA', 'TOTAL'], linhas: cm }] : []));
    });
  }

  // =====================================================================
  // CONSULTA INDIVIDUAL: tudo de um só colaborador, pelo código
  // =====================================================================
  var IN = window.Individual;
  function pessoasDoTermo(termo, inativos) { // inativos: true devolve só eles. Cadastro + quem só aparece nos mapas; código existe para motorista e para ajudante
    var t = R.norm(termo), cod = /^\d+$/.test(t) ? Number(t) : null, out = [];
    if (!t || (cod == null && t.length < 3)) return out;
    function add(c, n, f, st) {
      if (cod != null ? Number(c) !== cod : c == null || !t.split(' ').every(function (p) { return R.norm(n).split(' ').some(function (x) { return x.indexOf(p) === 0; }); })) return;
      var a = pessoaAtual({ cod: Number(c), nome: n, funcao: f });
      if (a) { c = a.cod; n = a.nome; f = a.funcao; st = a.status; }
      if (inativo(st) !== !!inativos) return;
      if (!out.some(function (o) { return Number(o.cod) === Number(c) && (o.funcao === f || (!a && R.mesmaPessoa({ slot: o.funcao === 'MOTORISTA' ? 'mot' : 'aj', cod: o.cod, nome: o.nome }, { slot: f === 'MOTORISTA' ? 'mot' : 'aj', cod: Number(c), nome: n }))); })) out.push({ cod: Number(c), nome: R.norm(n), funcao: f, status: st || 'Fora do cadastro' });
    }
    S.dados.colaboradores.forEach(function (c) { if (R.norm(c.funcao) !== 'PUXADOR') add(c.cod, c.nome, R.norm(c.funcao), c.status); });
    S.dados.registros.forEach(function (r) { if (!r.excluido) R.equipe(r).forEach(function (p) { if (p.cod != null && p.nome) add(p.cod, p.nome, p.slot.indexOf('mot') === 0 ? 'MOTORISTA' : 'AJUDANTE'); }); });
    return out.sort(function (a, b) { return a.nome < b.nome ? -1 : 1; });
  }
  // =====================================================================
  // ANOTAÇÕES: lembrete por dia, mapa, motorista ou ajudante. Só avisa, nunca muda nem barra o lançamento
  // =====================================================================
  function gestao() { return perfil() === 'ADMIN' || perfil() === 'GESTOR'; }
  function anotAbertas() { return gestao() && S.dados ? (S.dados.anotacoes || []).filter(function (a) { return a.feita !== 'SIM'; }) : []; }
  function contarAnot() { var n = anotAbertas().length, el = $('#menuAnot'); if (el) { el.hidden = !n; el.textContent = n; } }
  function ctxLinha(r) { return { mapa: String(r.mapa || ''), data: r.data || '', eq: R.equipe(r) }; }
  function anotDaLinha(r) { return { data: r.data || R.hojeISO(), mapa: r.mapa || '', mot_cod: r.mot_cod == null ? null : r.mot_cod, mot_nome: r.mot_nome || '', aj_cod: null, aj_nome: '' }; }
  // mapa que ainda não foi lançado, com a equipe que as bases dariam
  function prevista(m, b, mot, data) {
    var c = mot || (b && lancSugestao(b)), r = { mapa: m, data: (b && b.data) || data || '', placa: '-', mot_cod: c ? c.cod : null, mot_nome: c ? c.nome : '', obs: '' };
    if (c && c.cod != null && !lancEquipePromax(r, b)) lancEquipe(r);
    return r;
  }
  // 0 = não tem a ver, 1 = lembrete, 2 = o ajudante que "não foi" está na equipe deste mapa
  function casaAnot(a, x, soNoDia) {
    function tem(k) {
      if (a[k + '_cod'] == null && !a[k + '_nome']) return false;
      return x.eq.some(function (p) { return R.mesmaPessoa({ slot: p.slot, cod: p.cod == null || p.cod === '' ? null : p.cod, nome: p.nome }, { slot: k, cod: a[k + '_cod'], nome: a[k + '_nome'] }); });
    }
    var noMapa = !!a.mapa && a.mapa === x.mapa, dif = a.data && x.data && !noMapa ? Math.abs(new Date(a.data) - new Date(x.data)) / 864e5 : 0;
    if ((a.mapa && x.mapa && !noMapa) || dif > (soNoDia ? 0 : 1)) return 0; // um dia de folga: a emissão pode ser da véspera
    var m = tem('mot'), j = tem('aj'), semMot = a.mot_cod == null && !a.mot_nome;
    if (!noMapa && !m && !j) return 0;
    return a.tipo === 'NAO_FOI' && j && (m || semMot) && !dif && (!a.data || x.data || noMapa) ? 2 : 1;
  }
  function anotDe(x, soNoDia) {
    return anotAbertas().map(function (a) { return { a: a, n: casaAnot(a, x, soNoDia), outro: a.data && x.data && a.data !== x.data ? x.data : '' }; })
      .filter(function (y) { return y.n; }).sort(function (p, q) { return q.n - p.n; });
  }
  function pesAnot(a, k) { return a[k + '_cod'] != null || a[k + '_nome'] ? [a[k + '_cod'], a[k + '_nome']].filter(function (v) { return v != null && v !== ''; }).join(' - ') : ''; }
  function htmlAnot(l, tela) {
    var visto = {};
    return l.filter(function (x) { if (visto[x.a.id]) return false; return visto[x.a.id] = true; }).map(function (x) {
      var a = x.a, feita = a.feita === 'SIM', info = [a.data && 'Dia ' + R.dataBR(a.data), a.mapa && 'Mapa ' + a.mapa, pesAnot(a, 'mot') && 'Motorista ' + pesAnot(a, 'mot'), pesAnot(a, 'aj') && 'Ajudante ' + pesAnot(a, 'aj') + (a.tipo === 'NAO_FOI' ? ' (não foi)' : '')].filter(Boolean);
      return '<div class="anot' + (feita ? ' feita' : x.n === 2 ? ' nao' : '') + '">' + (tela ? '' : '<b>' + (x.n === 2 ? '⚠ Atenção, confira o ajudante: ' : '🗒 Anotação: ') + '</b>') + esc(a.texto) +
        (info.length ? '<small>' + esc(info.join(' · ')) + '</small>' : '') + (x.outro ? '<small><b>A anotação é de ' + R.dataBR(a.data) + ' e este mapa está em ' + R.dataBR(x.outro) + '.</b></small>' : '') +
        (tela ? '<small>' + esc((a.por || '') + (a.em ? ' em ' + dataHoraBR(a.em) : '')) + '</small>' + tela(a) : '') +
        '<div class="anot-bts"><button type="button" class="btn pequeno" data-anot="feita" data-an-id="' + esc(a.id) + '">' + (feita ? 'Reabrir' : '✓ Resolvida') + '</button>' +
        (tela ? '<button type="button" class="btn pequeno" data-anot="editar" data-an-id="' + esc(a.id) + '">✎ Editar</button><button type="button" class="btn pequeno perigo" data-anot="excluir" data-an-id="' + esc(a.id) + '">Excluir</button>' : '') + '</div></div>';
    }).join('');
  }
  function anotRefazer() {
    contarAnot();
    if (!$('#modal').hidden && $('#fAnot') && S.anotForm) S.anotForm();
    if (!$('#gaveta').hidden && S.gavetaId) abrirDetalhes(S.gavetaId);
    if (S.tela === 'anotacoes') listaAnot();
    else if (S.tela === 'rotina') desenharGrade();
    else if (S.tela === 'vermapa') verMapa();
    else if (S.tela === 'lancamento') { lancLista(); if (S.lancPrevia) S.lancPrevia(); }
  }
  function gravarAnot(a, msg) {
    return Api.salvarAnotacao(a).then(function (s) {
      S.dados.anotacoes = (S.dados.anotacoes || []).filter(function (x) { return x.id !== s.id; }).concat(s.excluido ? [] : [s]);
      S.recarregar = true; anotRefazer(); aviso(msg, 'ok');
    });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-anot]'); if (!b) return;
    ev.preventDefault();
    var a = (S.dados.anotacoes || []).filter(function (x) { return x.id === b.dataset.anId; })[0]; if (!a) return;
    if (b.dataset.anot === 'editar') formAnotacao(a);
    else if (b.dataset.anot === 'feita') { b.disabled = true; gravarAnot({ id: a.id, feita: a.feita !== 'SIM' }, a.feita === 'SIM' ? 'Anotação reaberta.' : 'Anotação resolvida. O lembrete não aparece mais.').catch(function (e) { b.disabled = false; falhou(e); }); }
    else confirmar('Excluir esta anotação? "' + a.texto.slice(0, 120) + '"', 'Excluir').then(function (ok) { if (ok) return gravarAnot({ id: a.id, excluido: true }, 'Anotação excluída.'); }).catch(falhou);
  });
  function formAnotacao(a0, pre) {
    var a = Object.assign({ data: '', mapa: '', mot_cod: null, mot_nome: '', aj_cod: null, aj_nome: '', tipo: '', texto: '' }, a0 || pre || { data: R.hojeISO() });
    function v(k) { return a[k + '_cod'] != null ? a[k + '_cod'] : a[k + '_nome']; }
    abrirModal(a0 ? 'Editar anotação' : 'Nova anotação', '<div class="anot-form"><div id="anErro"></div><div class="form-grade">' +
      '<div class="campo c3"><label>Dia<input type="date" id="anData" value="' + esc(a.data) + '"></label></div><div class="campo c3"><label>Mapa (se já souber)<input id="anMapa" inputmode="numeric" maxlength="6" value="' + esc(a.mapa) + '"></label></div>' +
      '<div class="campo c3"><label>Motorista (código ou nome)<input id="anMot" list="dlMotoristas" autocomplete="off" maxlength="60" value="' + esc(v('mot')) + '"><small id="anMotN"></small></label></div>' +
      '<div class="campo c3"><label>Ajudante (código ou nome)<input id="anAj" list="dlAjudantes" autocomplete="off" maxlength="60" value="' + esc(v('aj')) + '"><small id="anAjN"></small></label></div></div>' +
      '<label class="linha"><input type="checkbox" id="anNao"' + (a.tipo === 'NAO_FOI' ? ' checked' : '') + '><span>O ajudante <b>não foi</b> com este motorista</span></label>' +
      '<label>Anotação<textarea id="anTexto" maxlength="500">' + esc(a.texto) + '</textarea></label></div>' +
      '<p class="conf-ajuda" style="margin:10px 0 0">O lembrete aparece quando você lançar, editar ou conferir o mapa, o motorista ou o ajudante desse dia. Só avisa, não muda nenhum mapa. Os colaboradores não veem.</p>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="anSalvar">Salvar anotação</button>');
    // nome incompleto só vale quando uma única pessoa ativa combina
    function pessoa(id, mot) {
      var t = R.norm($(id).value), p = lerPessoa(t, mot); if (!p || p.cod != null || !p.nome) return p;
      var l = S.cad.lista.filter(function (c) { return c.funcao === (mot ? 'MOTORISTA' : 'AJUDANTE') && !inativo(c.status) && t.split(' ').every(function (q) { return c.nome.split(' ').some(function (w) { return w.indexOf(q) === 0; }); }); });
      return l.length === 1 ? { cod: l[0].cod, nome: l[0].nome } : { cod: null, nome: t, varios: l.length };
    }
    function rot(p) { return !p ? 'Código fora do cadastro' : p.cod != null ? p.cod + ' - ' + p.nome : p.nome ? (p.varios ? p.varios + ' pessoas com esse nome: digite o código' : 'Sem código no cadastro') : ''; }
    function frase(d, m, j) { return m && j && j.nome ? 'O ajudante ' + [j.cod, j.nome].filter(Boolean).join(' ') + ' não foi' + (m.nome ? ' com o motorista ' + [m.cod, m.nome].filter(Boolean).join(' ') : '') + (d ? ' no dia ' + R.dataBR(d) : '') + '.' : ''; }
    function ver() {
      var m = pessoa('#anMot', true), j = pessoa('#anAj', false);
      $('#anMotN').textContent = rot(m); $('#anAjN').textContent = rot(j);
      $('#anTexto').placeholder = ($('#anNao').checked && frase($('#anData').value, m, j)) || 'Ex.: foi sozinho e vai usar os ajudantes de outra cidade';
    }
    ['#anMot', '#anAj', '#anNao', '#anData'].forEach(function (s) { $(s).addEventListener('input', ver); $(s).addEventListener('change', ver); }); ver();
    $('#anSalvar').addEventListener('click', function () {
      var m = pessoa('#anMot', true), j = pessoa('#anAj', false), nao = $('#anNao').checked, d = $('#anData').value, mapa = R.normMapa($('#anMapa').value), e = [], bt = this;
      if (!m || m.varios) e.push('Confira o motorista: ' + rot(m) + '.');
      if (!j || j.varios) e.push('Confira o ajudante: ' + rot(j) + '.');
      if (mapa && mapa.length !== 6) e.push('O mapa precisa ter 6 números.');
      if (nao && j && !j.nome) e.push('Diga qual ajudante não foi.');
      var texto = $('#anTexto').value.trim() || (nao ? frase(d, m, j) : '');
      if (!texto && !e.length) e.push('Escreva a anotação.');
      if (e.length) { $('#anErro').innerHTML = '<div class="erros-form"><ul>' + e.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>'; return; }
      bt.disabled = true; bt.textContent = 'Salvando…';
      var n = { data: d, mapa: mapa, mot_cod: m.cod, mot_nome: m.nome, aj_cod: j.cod, aj_nome: j.nome, tipo: nao ? 'NAO_FOI' : '', texto: texto }; if (a0) n.id = a0.id;
      gravarAnot(n, 'Anotação salva.').then(fecharModal).catch(function (x) { bt.disabled = false; bt.textContent = 'Salvar anotação'; falhou(x); });
    });
    setTimeout(function () { var i = $('#anMot'); if (i) (i.value ? $('#anAj') : i).focus(); }, 50);
  }
  function telaAnotacoes() {
    lerPlanilhaToda();
    $('#conteudo').innerHTML = '<div class="pagina"><div class="ferr-simples"><div><h2 style="margin:0;font-size:18px">Anotações</h2><p class="conf-ajuda">Lembretes seus para quando for lançar ou conferir um mapa. Só Administrador e Gestor veem.</p></div>' +
      '<div class="acoes"><label class="busca">' + icone('lupa') + '<input id="anBusca" placeholder="Nome, código, mapa ou texto" value="' + esc(S.anBusca || '') + '"></label><button class="btn principal" id="anNova">+ Nova anotação</button></div></div><div class="chips" id="anChips"></div><div id="anLista"></div></div>';
    $('#anNova').addEventListener('click', function () { formAnotacao(); });
    $('#anBusca').addEventListener('input', function () { S.anBusca = this.value; listaAnot(); });
    listaAnot();
  }
  function listaAnot() {
    var t = R.norm(S.anBusca), todas = (S.dados.anotacoes || []).slice().sort(function (a, b) { return (b.data || b.em || '') < (a.data || a.em || '') ? -1 : 1; });
    function lado(f) { return todas.filter(function (a) { return (a.feita === 'SIM') === f; }); }
    $('#anChips').innerHTML = [[false, 'Abertas'], [true, 'Resolvidas']].map(function (f) { return '<button type="button" class="chip' + (!!S.anFeitas === f[0] ? ' ativo' : '') + '" data-anf="' + (f[0] ? 1 : '') + '">' + f[1] + '<span class="n">' + lado(f[0]).length + '</span></button>'; }).join('');
    $$('[data-anf]').forEach(function (b) { b.addEventListener('click', function () { S.anFeitas = !!b.dataset.anf; listaAnot(); }); });
    var l = lado(!!S.anFeitas).filter(function (a) { return !t || R.norm([a.texto, a.mapa, pesAnot(a, 'mot'), pesAnot(a, 'aj'), R.dataBR(a.data)].join(' ')).indexOf(t) >= 0; });
    var ids = {}, regs = S.dados.registros.concat((S.plan && S.plan.regs) || []).filter(function (r) { if (r.excluido || ids[r.id]) return false; return ids[r.id] = true; });
    $('#anLista').innerHTML = htmlAnot(l.map(function (a) { return { a: a, n: 1 }; }), function (a) { // o que já está na planilha para esta anotação
      if (!a.data && !a.mapa) return '';
      var q = regs.filter(function (r) { return (a.data || a.mapa) && casaAnot(a, ctxLinha(r), true); });
      return q.length ? '<small>Na planilha: ' + q.slice(0, 4).map(function (r) { return '<button type="button" class="link" data-an-ver="' + esc(r.id) + '">mapa ' + esc(r.mapa) + ' de ' + R.dataBR(r.data) + '</button> (' + esc(R.equipe(r).map(function (p) { return R.primeirosNomes(p.nome); }).join(', ')) + ')'; }).join(' · ') + '</small>' : '<small>Ainda não há mapa lançado para esta anotação.</small>';
    }) || '<p class="conf-vazio">' + (t ? 'Nenhuma anotação com "' + esc(S.anBusca) + '".' : S.anFeitas ? 'Nenhuma anotação resolvida.' : 'Nenhuma anotação aberta. Clique em + Nova anotação.') + '</p>';
    $$('[data-an-ver]').forEach(function (b) { b.addEventListener('click', function () { abrirDetalhes(b.dataset.anVer); }); });
  }
  // linha nova já com a data, a placa e a equipe da 03.11.29 (ou do pedido da Central)
  function preDasBases(m) {
    var pre = { mapa: m }, b = S.conf && S.conf.dados ? LC.buscar(lancIndice(), m) : null, p = pedidosDoMapa(m).filter(function (x) { return !x.naoFez && x.status !== 'RECUSADO'; })[0], eq = p && mapasDoPedido(p).length === 1 ? equipeDoPedido(p) : {};
    function por(k, cod, fun) { var c = cod && R.porCodigo(S.cad, cod, fun); if (c) { pre[k + '_cod'] = Number(cod); pre[k + '_nome'] = c.nome; } return !!c; }
    if (b && b.data) { pre.data = b.data; pre._data = 'Data das bases importadas'; } if (b && b.placa) pre.placa = b.placa;
    if (!(b && por('mot', b.pxMot, 'MOT')) && eq.mot) { pre.mot_cod = eq.mot.cod; pre.mot_nome = eq.mot.nome; }
    if (b && b.pxAjs.length) b.pxAjs.slice(0, 2).forEach(function (c, i) { por('aj' + (i + 1), c, 'AJ'); });
    else ['aj1', 'aj2'].forEach(function (k) { if (eq[k]) { pre[k + '_cod'] = eq[k].cod; pre[k + '_nome'] = eq[k].nome; } });
    return pre;
  }
  // qualquer mapa pelo número, dentro da Consulta individual: ver, editar e salvar sem ir para a data dele
  function mostrarMapaInd() {
    var el = $('#iMapaRes'), m = S.ind && S.ind.mapa; if (!el) return;
    if (!m) { el.innerHTML = ''; return; }
    lerPlanilhaToda();
    var l = linhasDoMapa(m, true), P = S.plan, ed = perfil() === 'ADMIN' || perfil() === 'GESTOR', ex = !l.length && excluidoDoMapa(m);
    if (!l.length) {
      el.innerHTML = '<div class="bloco ind-mapa-res">' + (P.lendo ? '<p>Procurando o mapa ' + esc(m) + ' nos outros meses…</p>' :
        '<h3>O mapa ' + esc(m) + ' não está na planilha</h3><p>' + (P.regs ? 'Procurei nos mapas de ' + R.dataBR(P.de) + ' a ' + R.dataBR(P.ate) + '.' : 'Só consegui olhar ' + esc(R.nomeCompetencia(S.comp)) + '. Clique em Atualizar para olhar os outros meses.') + '</p>' +
        (ex ? '<p class="mi-excl"><b>' + esc(textoExcluido(m).trim()) + '</b><br>Estava assim: ' + R.dataBR(ex.data) + ' · ' + esc([ex.placa].concat(R.equipe(ex).map(function (q) { return [q.cod, q.nome].filter(function (v) { return v != null && v !== ''; }).join(' - '); })).filter(Boolean).join(' · ')) + '</p>' : '') +
        '<div class="ind-acoes">' + (ed ? '<button type="button" class="btn pequeno principal" data-mi="novo">Lançar este mapa</button>' : '') + (ex && podeEditar(ex.data) ? '<button type="button" class="btn pequeno" data-mi="restaurar" data-id="' + esc(ex.id) + '">Restaurar como estava</button>' : '') + '<button type="button" class="btn pequeno" data-mi="fechar">Fechar</button></div>') + '</div>';
    } else {
      el.innerHTML = l.map(function (r) {
        function pes(k) { return r[k + '_cod'] != null || r[k + '_nome'] ? esc([r[k + '_cod'], r[k + '_nome']].filter(function (x) { return x != null && x !== ''; }).join(' - ')) : ''; }
        var aj = ['aj1', 'aj2', 'aj3', 'aj4'].map(pes).filter(Boolean), pend = temErroR(r) ? pendenciasDe(r) : '';
        return '<div class="bloco ind-mapa-res' + (pend ? ' erro' : '') + '"><h3>Mapa ' + esc(r.mapa) + ' · ' + R.dataBR(r.data) + (R.segundaEquipe(r) ? ' · 2ª equipe' : '') + '</h3><table class="ind-tab">' +
          '<tr><th>Motorista</th><td>' + (['mot', 'mot2'].map(pes).filter(Boolean).join('<br>') || '—') + '</td></tr><tr><th>Ajudantes</th><td>' + (aj.join('<br>') || '—') + '</td></tr>' +
          '<tr><th>Placa</th><td>' + esc(r.placa || '—') + seloPlaca(r.placa) + '</td></tr><tr><th>Cidade</th><td class="js-cidade"><span class="lendo-cidade">procurando na matriz…</span>' + '</td></tr>' +
          '<tr><th>PROMAX</th><td>' + (r.promax === 'OK' ? 'OK' : 'Pendente') + '</td></tr><tr><th>OBS</th><td>' + esc(r.obs || '—') + '</td></tr>' + (pend ? '<tr><th>Pendência</th><td class="mi-pend">' + esc(pend) + '</td></tr>' : '') + '</table>' +
          '<div class="ind-acoes">' + (podeEditar(r.data) ? '<button type="button" class="btn pequeno principal" data-mi="editar" data-id="' + esc(r.id) + '">Editar linha</button><button type="button" class="btn pequeno" data-mi="segunda" data-id="' + esc(r.id) + '">+ 2ª equipe</button>' : ed ? '<span>O mês deste mapa está fechado para correção.</span>' : '') +
          '<button type="button" class="btn pequeno" data-mi="ver" data-id="' + esc(r.id) + '">Ver detalhes</button><button type="button" class="btn pequeno" data-mi="fechar">Fechar</button></div></div>';
      }).join('');
      $$('.js-cidade', el).forEach(function (c, i) { cidadeDaData(c, l[i]); });
    }
    $$('[data-mi]', el).forEach(function (b) {
      b.addEventListener('click', function () {
        var r = b.dataset.id && registroPorId(b.dataset.id);
        if (b.dataset.mi === 'fechar') { S.ind.mapa = $('#iMapa').value = ''; mostrarMapaInd(); }
        else if (b.dataset.mi === 'novo') {
          b.disabled = true; b.textContent = 'Lendo as bases…';
          Promise.resolve(S.conf && S.conf.dados ? null : carregarConferencia()).then(function () { if (S.tela === 'individual' && $('#modal').hidden) { mostrarMapaInd(); abrirFormRegistro(null, preDasBases(m)); } });
        } else if (b.dataset.mi === 'restaurar') { b.disabled = true; var volta = copia(r); volta.excluido = false; salvarRegistro(volta, 'Mapa ' + m + ' restaurado.').catch(function () { b.disabled = false; }); }
        else if (b.dataset.mi === 'editar') abrirFormRegistro(r);
        else if (b.dataset.mi === 'segunda') novaSegundaEquipe(r);
        else abrirDetalhes(r.id);
      });
    });
  }
  // ---------- cidade de cada mapa (matriz do dia) ----------
  // devolve o índice das bases quando já está lido; senão lê por trás e pinta a tela depois
  function lerCidades(I) {
    var de = I.de, ate = I.ate, k = de + ate, P = S.cidPer = S.cidPer || {};
    function noLido() { var c = S.conf; return !!c && !!c.dados && de >= c.lidoDe && ate <= c.lidoAte; }
    if (noLido()) return lancIndice();
    if (P[k]) return P[k].ix || null;
    var x = P[k] = {};
    x.promessa = (S.conf && S.conf.dados ? Promise.resolve() : carregarConferencia()).then(function () {
      if (!noLido()) return Api.basesConferencia(de, ate).then(function (b) { x.ix = LC.indice(b); });
    }).catch(function (e) { x.erro = e.message; }).then(function () {
      if (S.cidPer === P && !x.erro && !x.ix) delete P[k];
      if (S.tela !== 'individual' || S.ind.de !== de || S.ind.ate !== ate) return;
      if (S.ind.pes) pintarCidades(); else if ($('#iCidRes')) telaIndividual();
    });
    return null;
  }
  function erroCidades(I) { var x = (S.cidPer || {})[I.de + I.ate]; return x && x.erro ? 'Não consegui ler a matriz: ' + x.erro : ''; }
  function cidadeDoMapa(ix, mapa) { var m = R.normMapa(mapa), b = m.length === 6 ? LC.buscar(ix, m) : null; return b && b.cidade && IN.partesCidade(b.cidade).length ? b.cidade : ''; }
  function casaCidade(c, busca) { var t = R.norm(busca); return !t || IN.partesCidade(c).some(function (x) { return x.indexOf(t) >= 0; }); }
  // caixa das cidades atendidas, cidade em cada linha e o filtro
  function pintarCidades() {
    var I = S.ind, cx = $('#iCidades'); if (!cx || !I.mapas) return;
    var ix = lerCidades(I), erro = erroCidades(I), n = {}, sem = [], lis = $('#iCidLista');
    if (!ix) {
      lis.innerHTML = erro ? esc(erro) : 'Lendo as cidades na matriz…'; $('#iCidBusca').disabled = true;
      $$('#conteudo [data-cid]').forEach(function (td) { td.textContent = erro ? '—' : '…'; });
      return;
    }
    $('#iCidBusca').disabled = false;
    I.mapas.forEach(function (x) {
      x.cidade = cidadeDoMapa(ix, x.r.mapa);
      if (!x.cidade) sem.push(x.r);
      IN.partesCidade(x.cidade).forEach(function (c) { n[c] = (n[c] || 0) + 1; });
    });
    var l = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (a < b ? -1 : 1); }), t = R.norm(I.cid), dias = sem.map(function (r) { return R.dataBR(r.data).slice(0, 5); }).filter(function (d, i, a) { return a.indexOf(d) === i; });
    lis.innerHTML = (l.map(function (c) { return '<button type="button" class="chip' + (t === c ? ' ativo' : '') + '" data-cidade="' + esc(c) + '">' + esc(c) + '<span class="n">' + n[c] + (n[c] === 1 ? ' mapa' : ' mapas') + '</span></button>'; }).join('') || 'Nenhuma cidade encontrada na matriz.') +
      (sem.length ? '<p class="conf-ajuda">Sem cidade na matriz: ' + sem.length + (sem.length === 1 ? ' mapa' : ' mapas') + ' (' + dias.slice(0, 12).join(', ') + (dias.length > 12 ? '…' : '') + ').</p>' : '');
    $('#dlCidInd').innerHTML = l.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('');
    var vis = 0;
    $$('#conteudo tr[data-linha]').forEach(function (tr) {
      var x = I.mapas[+tr.dataset.linha], ok = casaCidade(x.cidade, t);
      $('[data-cid]', tr).textContent = x.cidade || '—'; tr.hidden = !ok; if (ok) vis++;
    });
    $('#iCidConta').innerHTML = t ? '<b>' + vis + '</b> de ' + I.mapas.length + ' mapas em "' + esc(I.cid) + '". A lista abaixo, a impressão, a imagem e o Excel mostram só esses. <button type="button" class="btn pequeno" id="iCidTodas">Ver todas as cidades</button>' : '';
    $$('[data-cidade]', lis).forEach(function (b) { b.addEventListener('click', function () { I.cid = R.norm(I.cid) === b.dataset.cidade ? '' : b.dataset.cidade; $('#iCidBusca').value = I.cid; pintarCidades(); }); });
    if ($('#iCidTodas')) $('#iCidTodas').addEventListener('click', function () { I.cid = $('#iCidBusca').value = ''; pintarCidades(); });
  }
  // para imprimir, copiar ou exportar: espera a matriz, se ainda estiver lendo
  function comCidades(I, fn) {
    var x = (S.cidPer || {})[I.de + I.ate];
    if (lerCidades(I) || !x || !x.promessa || x.erro) { fn(); return; }
    aviso('Lendo as cidades na matriz…', 'ok'); x.promessa.then(fn);
  }
  function mapasDaCidade(I) { return I.cid ? I.mapas.filter(function (x) { return casaCidade(x.cidade, I.cid); }) : I.mapas; }
  // digitou uma cidade no campo de busca: quem atendeu no período
  function corpoCidade(I, fora, quieto) { // quieto: já achou gente, então procura as cidades sem avisar na tela
    var ix = lerCidades(I), erro = erroCidades(I);
    if (!ix) return '<div class="bloco" id="iCidRes"' + (quieto ? ' hidden' : '') + '><p>' + (erro ? esc(erro) : 'Procurando "' + esc(I.termo) + '" nas cidades da matriz…') + '</p></div>';
    var gente = {}, l = (fora ? I.regs : S.dados.registros).filter(function (r) { return !r.excluido && r.data >= I.de && r.data <= I.ate; })
      .map(function (r) { return { r: r, cidade: cidadeDoMapa(ix, r.mapa) }; }).filter(function (x) { return x.cidade && casaCidade(x.cidade, I.termo); })
      .sort(function (a, b) { return a.r.data < b.r.data ? -1 : a.r.data > b.r.data ? 1 : 0; });
    if (!l.length) return '';
    l.forEach(function (x) {
      R.equipe(x.r).forEach(function (q) {
        if (q.cod == null) return;
        var f = q.slot.indexOf('mot') === 0 ? 'MOTORISTA' : 'AJUDANTE', a = q.nome && pessoaAtual({ cod: q.cod, nome: q.nome, funcao: f }), k;
        if (a) { if (inativo(a.status)) return; f = a.funcao; }
        q = { cod: a ? a.cod : q.cod, nome: a ? a.nome : q.nome }; k = f + '|' + q.cod;
        (gente[k] = gente[k] || { cod: q.cod, nome: q.nome, funcao: f, n: 0 }).n++;
      });
    });
    var g = Object.keys(gente).map(function (k) { return gente[k]; }).sort(function (a, b) { return b.n - a.n || (a.nome < b.nome ? -1 : 1); });
    function lado(f, tit) {
      return '<div><h4>' + tit + '</h4><p class="ind-cid-gente">' + (g.filter(function (p) { return p.funcao === f; }).map(function (p) { return '<button type="button" class="btn pequeno" data-cid-pes="' + f + '|' + p.cod + '">' + p.cod + ' ' + esc(R.primeirosNomes(p.nome)) + ' · ' + p.n + '</button>'; }).join(' ') || '—') + '</p></div>';
    }
    return '<div class="bloco ind-parc" id="iCidRes"><h3>Quem atendeu "' + esc(I.termo) + '": ' + l.length + (l.length === 1 ? ' mapa' : ' mapas') + '</h3><p class="conf-ajuda">Cidade pela matriz do dia, de ' + R.dataBR(I.de) + ' a ' + R.dataBR(I.ate) + '. O número é de mapas; clique na pessoa para ver os dela nessa cidade.</p><div class="ind-parc-l">' + lado('MOTORISTA', 'Motoristas') + lado('AJUDANTE', 'Ajudantes') + '</div></div>' +
      '<div class="tabela-wrap" style="margin-top:16px"><table class="lista"><tr><th>Data</th><th>Mapa</th><th>Cidade</th><th>Placa</th><th>Equipe</th></tr>' + l.map(function (x) {
        return '<tr class="clicavel" data-abrir="' + esc(x.r.id) + '"><td>' + R.dataBR(x.r.data) + '</td><td><b>' + esc(x.r.mapa) + '</b></td><td>' + esc(x.cidade) + '</td><td>' + esc(x.r.placa) + '</td><td>' + esc(R.equipe(x.r).map(function (q) { return (q.nome || '—') + (q.cod != null ? ' (' + q.cod + ')' : ''); }).join(', ')) + '</td></tr>';
      }).join('') + '</table></div>';
  }
  function telaIndividual() {
    var per = periodo(), I = S.ind = S.ind || { termo: '' };
    if (I.comp !== S.comp) { I.comp = S.comp; I.de = per.de; I.ate = per.ate; I.regs = null; I.chave = ''; }
    // quem foi consultado antes: o primeiro é o atual (código se repete, por isso guarda a função também)
    var hist = S.indHist || [];
    function chavePes(p) { return p.funcao + '|' + p.cod; }
    function certa(p) { var a = pessoaAtual(p); return a ? { cod: a.cod, nome: a.nome, funcao: a.funcao, status: a.status } : p; } // era ajudante e virou motorista
    if (I.pes) I.pes = certa(I.pes);
    hist = hist.map(certa).filter(function (p, i, l) { return !inativo(p.status) && l.map(chavePes).indexOf(chavePes(p)) === i; });
    if (I.pes && !inativo(I.pes.status)) hist = [I.pes].concat(hist.filter(function (p) { return chavePes(p) !== chavePes(I.pes); })).slice(0, 7);
    S.indHist = hist;
    var antes = I.pes && !inativo(I.pes.status) ? hist.slice(1) : hist.slice(0, 6);
    var fora = I.de < per.de || I.ate > per.ate;
    if ((I.pes || I.termo) && fora && I.chave !== I.de + I.ate) { // período fora do mês aberto: busca no servidor
      I.chave = I.de + I.ate; I.regs = null; I.erro = '';
      var ch = I.chave;
      Api.carregar(I.de, I.ate).then(function (d) {
        if (I.chave !== ch) return;
        nomesDoCadastro(d.registros); I.regs = d.registros; analisarInd();
      }).catch(function (e) { if (I.chave === ch) I.erro = e.message; }).then(function () { if (S.tela === 'individual' && I.chave === ch) telaIndividual(); });
    }
    var achados = I.pes ? [] : pessoasDoTermo(I.termo), saiu = I.pes || achados.length ? [] : pessoasDoTermo(I.termo, true), corpo, daCid = '';
    if (!I.pes) {
      if (R.norm(I.termo).length > 2 && !/\d/.test(I.termo)) daCid = fora && !I.regs ? '<div class="carregando">' + (I.erro ? esc(I.erro) : 'Buscando os mapas…') + '</div>' : corpoCidade(I, fora, achados.length || saiu.length);
      corpo = daCid && !achados.length ? daCid : !I.termo ? '<div class="bloco"><p>Digite o código do motorista ou do ajudante para ver os mapas, as cidades, o desempenho, as solicitações e as pendências dele. Ou digite uma cidade para ver quem atendeu.</p></div>' :
        achados.length ? '<div class="bloco"><h3>Quem você quer ver?</h3><div class="ind-achados">' + achados.slice(0, 30).map(function (p, i) {
          return '<button class="btn" data-pes="' + i + '"><b>' + p.cod + '</b> ' + esc(p.nome) + ' · ' + (p.funcao === 'MOTORISTA' ? 'Motorista' : 'Ajudante') + '</button>';
        }).join('') + '</div></div>' : '<div class="bloco"><p>Não achei "' + esc(I.termo) + '" no cadastro, nos mapas nem nas cidades da matriz deste período.</p></div>';
      if (achados.length) corpo += daCid;
      if (saiu.length) corpo = '<div class="bloco"><p>' + (saiu.length === 1 ? 'Este colaborador está inativo no cadastro. ' : 'Estes colaboradores estão inativos no cadastro. ') + 'Se ainda trabalha, mude a situação em Colaboradores, na lista Inativos.</p><div class="ind-achados">' + saiu.slice(0, 10).map(function (p, i) {
        return '<button class="btn" data-inat="' + i + '"><b>' + p.cod + '</b> ' + esc(p.nome) + ' · ver os mapas antigos</button>'; }).join('') + '</div></div>' + daCid;
    } else corpo = fora && I.erro ? '<div class="conf-erro">' + esc(I.erro) + '</div>' : fora && !I.regs ? '<div class="carregando">Buscando os mapas…</div>' : corpoIndividual(I, fora);
    $('#conteudo').innerHTML = '<div class="pagina"><div class="ferr-simples"><h2 style="margin:0;font-size:18px">Consulta individual</h2></div>' +
      '<div class="ind-linha"><form class="ind-form" id="iForm" autocomplete="off"><label>Código, nome ou cidade<input id="iTermo" value="' + esc(I.termo) + '"></label>' +
      '<label>Começa em<input type="date" id="iDe" value="' + I.de + '"></label><label>Termina em<input type="date" id="iAte" value="' + I.ate + '"></label>' +
      '<button class="btn principal">Consultar</button>' + (fora || I.de !== per.de || I.ate !== per.ate ? '<button type="button" class="btn" id="iMes">Voltar para ' + esc(R.nomeCompetencia(S.comp)) + '</button>' : '') + '</form>' +
      '<form class="ind-form ind-mapa" id="iMapaForm" autocomplete="off"><label>Consultar e editar um mapa<input id="iMapa" inputmode="numeric" maxlength="6" placeholder="Número do mapa" value="' + esc(I.mapa || '') + '"></label><button class="btn principal">Buscar mapa</button></form></div><div id="iMapaRes"></div>' +
      (antes.length ? '<div class="ind-antes">' + antes.map(function (p, i) {
        return '<button type="button" class="btn pequeno' + (i ? '' : ' principal') + '" data-antes="' + i + '" title="' + esc(p.nome) + ' · ' + (p.funcao === 'MOTORISTA' ? 'Motorista' : 'Ajudante') + '">' + (i ? '' : '← Voltar para ') + p.cod + ' ' + esc(R.primeirosNomes(p.nome)) + '</button>';
      }).join('') + '</div>' : '') + corpo + '</div>';
    $$('[data-antes]').forEach(function (b) { b.addEventListener('click', function () { var p = antes[+b.dataset.antes]; I.termo = String(p.cod); I.pes = p; I.cid = ''; telaIndividual(); window.scrollTo(0, 0); }); });
    $$('[data-inat]').forEach(function (b) { b.addEventListener('click', function () { escolher(saiu[+b.dataset.inat]); }); });
    function escolher(p) { I.pes = p; I.cid = ''; telaIndividual(); }
    $('#iMapaForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var m = R.normMapa($('#iMapa').value);
      if (m && m.length !== 6) { aviso('O mapa precisa ter 6 números.', 'erro'); return; }
      I.mapa = m; mostrarMapaInd();
    });
    mostrarMapaInd();
    $('#iForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (/^\d{6}$/.test($('#iTermo').value.trim())) { I.mapa = $('#iMapa').value = $('#iTermo').value.trim(); $('#iTermo').value = I.termo; mostrarMapaInd(); return; } // digitou um mapa no campo da pessoa
      var t = $('#iTermo').value.trim(), de = $('#iDe').value, ate = $('#iAte').value;
      if (!de || !ate || de > ate) { aviso('Confira as datas: a primeira precisa vir antes da última.', 'erro'); return; }
      if ((new Date(ate) - new Date(de)) / 864e5 > 366) { aviso('Escolha um período de no máximo 1 ano.', 'erro'); return; }
      if (t !== I.termo) { I.pes = null; I.cid = ''; }
      S.cidPer = null;
      I.termo = t; I.de = de; I.ate = ate; I.chave = '';
      var l = I.pes ? [] : pessoasDoTermo(t);
      if (l.length === 1) I.pes = l[0];
      telaIndividual();
    });
    if ($('#iMes')) $('#iMes').addEventListener('click', function () { I.comp = ''; telaIndividual(); });
    $$('[data-pes]').forEach(function (b) { b.addEventListener('click', function () { escolher(achados[+b.dataset.pes]); }); });
    $$('[data-cid-pes]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.dataset.cidPes.split('|'), cid = I.termo, p = pessoasDoTermo(k[1]).filter(function (x) { return x.funcao === k[0] && String(x.cod) === k[1]; })[0]; if (!p) return;
        I.termo = k[1]; I.pes = p; I.cid = cid; telaIndividual(); window.scrollTo(0, 0);
      });
    });
    if (!I.pes) {
      $$('#conteudo tr[data-abrir]').forEach(function (tr) { tr.addEventListener('click', function () { abrirDetalhes(tr.dataset.abrir); }); });
      if (!I.mapa) $('#iTermo').focus();
      return;
    }
    if (!$('#iImagem')) return;
    if ($('#iCidBusca')) { $('#iCidBusca').addEventListener('input', function () { I.cid = this.value.trim(); pintarCidades(); }); pintarCidades(); }
    ligarPedidos($('#iPedidos'));
    if ($('#iTratadas')) $('#iTratadas').addEventListener('click', function () { I.tratadas = !I.tratadas; telaIndividual(); });
    $$('[data-abrir]').forEach(function (tr) { tr.addEventListener('click', function () { abrirDetalhes(tr.dataset.abrir); }); });
    $$('[data-editar]').forEach(function (b) { b.addEventListener('click', function (ev) { ev.stopPropagation(); abrirFormRegistro(registroPorId(b.dataset.editar), null, function (s) { fecharPedidosDoMapa(s, I.pes); }); }); });
    $$('[data-resolver]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        ev.stopPropagation(); b.disabled = true;
        var r = registroPorId(b.dataset.resolver);
        var pes = I.pes;
        salvarRegistro(resolver(r), 'Mapa ' + r.mapa + ' resolvido.').then(function () { return fecharPedidosDoMapa(resolver(r), pes); }).catch(function () { b.disabled = false; });
      });
    });
    $('#iImagem').addEventListener('click', function () { comCidades(I, function () { var d = dadosDaFolha(I); if (d) copiarCanvas(IN.imagem(d), 'Mapas ' + I.pes.cod + ' ' + I.pes.nome + '.png'); }); });
    $('#iFolha').addEventListener('click', function () { comCidades(I, function () { var d = dadosDaFolha(I); if (d) verFolha(d); }); });
    $('#iExcel').addEventListener('click', function () { comCidades(I, function () {
      exportar('Mapas ' + I.pes.cod + ' ' + I.pes.nome + '.xlsx', [{ nome: 'Mapas', cabecalho: ['DATA', 'MAPA', 'CIDADE', 'PLACA', 'FUNÇÃO', 'MOTORISTA', 'AJUDANTES', 'PROMAX', 'OBS'], linhas: mapasDaCidade(I).map(function (x) {
        return [R.dataBR(x.r.data), x.r.mapa, x.cidade || '', x.r.placa, IN.funcaoDe(x.slot), x.r.mot_nome, R.ajudantes(x.r).map(function (p) { return p.nome; }).join(', '), x.r.promax === 'OK' ? 'OK' : 'PENDENTE', x.r.obs || ''];
      }) }]);
    }); });
  }
  function pedidosDaPessoa(pes) {
    return ((S.chat && S.chat.itens) || []).filter(function (p) {
      var c = String(p.codigo || '').replace(/\D/g, ''), f = R.norm(p.funcao);
      if (c) return Number(c) === pes.cod && (!f || (f.indexOf('MOT') === 0) === (pes.funcao === 'MOTORISTA'));
      return R.norm(p.nome) === pes.nome;
    });
  }
  // só o Administrador vê (pedido do usuário): quantas vezes saiu com cada um no período
  function caixaParceiros(I) {
    if (perfil() !== 'ADMIN' || !I.mapas.length) return '';
    var g = IN.parceiros(I.mapas), mot = I.pes.funcao === 'MOTORISTA';
    function vezes(n) { return n + (n === 1 ? ' vez' : ' vezes'); }
    function grupo(tit, l, vazio) {
      return '<div><h4>' + tit + (l.length ? ' (' + l.length + ')' : '') + '</h4>' + (l.length ? l.map(function (p) {
        return '<details><summary><span>' + (p.cod != null ? '<small>' + esc(p.cod) + '</small> ' : '') + esc(p.nome || '(sem nome)') + (p.mot2 ? ' <small>motorista 2</small>' : '') + '</span><b>' + vezes(p.n) + '</b></summary>' +
          '<p>' + (p.dias < p.n ? 'Em ' + p.dias + (p.dias === 1 ? ' dia' : ' dias') + ': ' : '') + p.regs.map(function (r) { return '<button type="button" class="btn pequeno" data-abrir="' + esc(r.id) + '">' + R.dataBR(r.data).slice(0, 5) + ' · ' + esc(r.mapa || 'sem mapa') + '</button>'; }).join(' ') + '</p></details>';
      }).join('') : '<p>' + vazio + '</p>') + '</div>';
    }
    var ms = grupo(mot ? 'Quando outro motorista dirigiu' : 'Motoristas', g.mot, 'Nenhum motorista neste período.'), as = grupo(mot ? 'Ajudantes' : 'Outros ajudantes', g.aj, mot ? 'Nenhum ajudante neste período.' : 'Nenhum outro ajudante neste período.');
    return '<div class="bloco ind-parc"><h3>Com quem saiu e quantas vezes</h3><p class="conf-ajuda">Cada mapa conta 1 vez. Clique no nome para ver os dias e os mapas. Só o Administrador vê esta caixa.</p><div class="ind-parc-l">' + (mot ? as + (g.mot.length ? ms : '') : ms + as) + '</div></div>';
  }
  function corpoIndividual(I, fora) {
    var pes = I.pes, regs = (fora ? I.regs : S.dados.registros).filter(function (r) { return !r.excluido && r.data >= I.de && r.data <= I.ate; });
    var ms = I.mapas = IN.mapasDe(regs, pes), z = IN.resumo(ms, regs, pes), rot = pes.funcao === 'MOTORISTA' ? 'motoristas' : 'ajudantes';
    var peds = pedidosDaPessoa(pes), abertos = peds.filter(function (p) { return p.status === 'PENDENTE'; });
    var naLista = peds.filter(function (p) { return p.status === 'PENDENTE' || p.status === 'CORRIGIDO PELO AGENTE'; }), tratadas = peds.length - naLista.length; // o que já foi resolvido sai da lista
    if (I.tratadas) naLista = peds;
    var prob = ms.filter(function (x) { return temErroR(x.r); }), px = ms.filter(function (x) { return x.r.promax !== 'OK'; }).length;
    var xad = S.dados.xadrez.filter(function (x) { return x.mes === S.comp; }).filter(function (x) {
      return pes.funcao === 'MOTORISTA' ? x.mot_cod === pes.cod : [x.aj1_cod, x.aj2_cod, x.aj3_cod].indexOf(pes.cod) >= 0;
    });
    function n1(v) { return v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }); }
    function tops(l) { return l.length ? l.map(function (x) { return esc(x.nome) + ' (' + x.n + ')'; }).join('<br>') : '—'; }
    var ed = perfil() === 'ADMIN' || perfil() === 'GESTOR';
    var cids = IN.cidades(S.dados.xadrez, pes, I.de, I.ate);
    return '<div class="bloco ind-topo"><div><h3>' + esc(pes.nome) + '</h3><p>' + (pes.funcao === 'MOTORISTA' ? 'Motorista' : 'Ajudante') + ' · código <b>' + pes.cod + '</b> · ' + esc(pes.status || '') + (cids.length ? '<br>' + IN.rotCidade(cids) + ': <b>' + esc(cids.join(', ')) + '</b>' : '') + '<br>Mapas de <b>' + R.dataBR(I.de) + '</b> a <b>' + R.dataBR(I.ate) + '</b></p></div>' +
      '<div class="acoes"><button class="btn verde-claro" id="iImagem">' + icone('imagem') + 'Copiar imagem</button><button class="btn principal" id="iFolha">' + icone('doc') + 'Ver PDF para imprimir</button><button class="btn" id="iExcel">' + icone('baixar') + 'Exportar Excel</button></div></div>' +
      '<div class="cartoes"><div class="cartao"><span>Mapas</span><b>' + z.mapas + '</b></div><div class="cartao"><span>Dias trabalhados</span><b>' + z.dias + '</b></div>' +
      '<div class="cartao"><span>Dias com mais de 1 mapa</span><b>' + z.diasComMais + '</b></div><div class="cartao"><span>Média dos ' + rot + '</span><b>' + n1(z.media) + '</b></div>' +
      '<div class="cartao' + (prob.length ? ' erro' : ' ok') + '"><span>Mapas com pendência</span><b>' + prob.length + '</b></div><div class="cartao' + (abertos.length ? ' erro' : '') + '"><span>Solicitações pendentes</span><b>' + (S.chat ? abertos.length : '—') + '</b></div></div>' +
      (ms.length ? '<div class="bloco ind-cid" id="iCidades"><div class="ind-cid-topo"><h3>Cidades que atendeu</h3><label>Pesquisar cidade<input id="iCidBusca" list="dlCidInd" autocomplete="off" placeholder="Ex.: Naviraí" value="' + esc(I.cid || '') + '"></label><datalist id="dlCidInd"></datalist></div>' +
        '<div class="chips" id="iCidLista"></div><p id="iCidConta"></p></div>' : '') +
      caixaParceiros(I) + '<div class="duas-colunas"><div class="bloco"><h3>Desempenho</h3><table class="ind-tab"><tr><th>Mapas por dia trabalhado</th><td>' + n1(z.porDia) + '</td></tr>' +
      '<tr><th>Comparado com a média</th><td>' + (z.mapas && z.media ? (z.mapas >= z.media ? n1(z.mapas - z.media) + ' mapa(s) acima' : n1(z.media - z.mapas) + ' mapa(s) abaixo') : '—') + '</td></tr>' +
      '<tr><th>Quem mais trabalhou junto</th><td>' + tops(z.colegas) + '</td></tr><tr><th>Placas mais usadas</th><td>' + tops(z.placas) + '</td></tr>' +
      '<tr><th>Equipe no Xadrez</th><td>' + (xad.length ? xad.map(function (x) { return esc([x.placa, codPlaca(x.placa), x.cidade].filter(Boolean).join(' · ')) + '<br><small>' + esc([x.mot_nome, x.aj1_nome, x.aj2_nome, x.aj3_nome].filter(Boolean).join(', ')) + '</small>'; }).join('<br>') : 'Não está no Xadrez de ' + esc(R.nomeCompetencia(S.comp))) + '</td></tr></table></div>' +
      '<div class="bloco"><h3>Pendências</h3><p>PROMAX pendente em <b>' + px + '</b> de ' + z.mapas + ' mapas.</p>' + (prob.length ? '<ul class="alertas ind-pend">' + prob.map(function (x) {
        return '<li class="erro" data-abrir="' + esc(x.r.id) + '"><b>Mapa ' + esc(x.r.mapa) + ' · ' + R.dataBR(x.r.data) + '</b>' + esc(pendenciasDe(x.r)) +
          (podeEditar(x.r.data) ? '<div class="ind-acoes"><button type="button" class="btn pequeno principal" data-editar="' + esc(x.r.id) + '">Editar linha</button>' + (oculto(x.r) ? '' : ' <button type="button" class="btn pequeno" data-resolver="' + esc(x.r.id) + '">✓ Resolvido</button>') + '</div>' : '') + '</li>';
      }).join('') + '</ul>' : '<p>Nenhum mapa com problema.</p>') + '</div></div>' +
      '<div class="bloco" id="iPedidos" style="margin-top:16px"><h3>Solicitações no chat em aberto: ' + (S.chat ? peds.length - tratadas : 'sem conexão') + (tratadas ? ' <button type="button" class="btn pequeno" id="iTratadas">' + (I.tratadas ? 'Esconder' : 'Ver') + ' as ' + tratadas + ' já tratadas</button>' : '') + '</h3>' + (naLista.length ? naLista.map(function (p) { return cartaoPedido(p, ed, !!registroDoMapa(p.mapa, true)); }).join('') : '<p>Nenhuma solicitação em aberto.</p>') + '</div>' +
      '<div class="tabela-wrap" style="margin-top:16px"><table class="lista"><tr><th>Data</th><th>Mapa</th><th>Cidade</th><th>Placa</th><th>Função</th><th>Equipe</th><th>PROMAX</th><th>Situação</th><th></th></tr>' + (ms.map(function (x, i) {
        var e = IN.equipeTxt(x), st = statusDe(x.r);
        return '<tr class="clicavel" data-linha="' + i + '" data-abrir="' + esc(x.r.id) + '"><td>' + R.dataBR(x.r.data) + '</td><td><b>' + esc(x.r.mapa) + '</b></td><td data-cid>…</td><td>' + esc(x.r.placa) + seloPlaca(x.r.placa) + '</td><td>' + IN.funcaoDe(x.slot) + '</td><td>' + esc(e.mot.concat(e.aj).join(', ') || '—') + '</td><td>' + (x.r.promax === 'OK' ? 'OK' : 'Pendente') + '</td><td>' + (oculto(x.r) ? 'Oculto' : { OK: 'OK', PENDENTE: 'Falta o PROMAX', PROBLEMA: 'Problema' }[st]) + '</td><td>' + (podeEditar(x.r.data) ? '<button type="button" class="btn pequeno" data-editar="' + esc(x.r.id) + '">Editar linha</button>' : '') + '</td></tr>';
      }).join('') || '<tr><td colspan="9">Nenhum mapa neste período.</td></tr>') + '</table></div>';
  }
  // o que vai para o colaborador: sem mapas ocultos
  function dadosDaFolha(I) {
    var ver = mapasDaCidade(I), ms = ver.filter(function (x) { return !oculto(x.r); }), dias = {}, nOc = ver.length - ms.length, per = periodo();
    if (!ms.length) { aviso('Não há mapas para mostrar neste período.', 'erro'); return null; }
    if (nOc) aviso(nOc + ' mapa(s) oculto(s) ficaram de fora.', 'ok');
    ms.forEach(function (x) { dias[x.r.data] = 1; });
    return { titulo: C.NOME_SISTEMA, pes: I.pes, soCidade: I.cid ? ms.reduce(function (l, x) { return l.concat(IN.partesCidade(x.cidade)); }, []).filter(function (c, i, l) { return casaCidade(c, I.cid) && l.indexOf(c) === i; }).join(', ') : '', cidades: IN.cidades(S.dados.xadrez, I.pes, I.de, I.ate), de: I.de, ate: I.ate, mapas: ms, dias: Object.keys(dias).length, correcao: I.de === per.de && I.ate === per.ate ? R.prazoDaCompetencia(S.comp, cfg()) : '' };
  }
  function verFolha(d) {
    abrirModal((d.pes.funcao === 'PUXADOR' ? 'Viagens de ' : 'Mapas de ') + d.pes.nome, '<iframe class="folha" id="iQuadro" title="Folha para imprimir"></iframe>', '<button class="btn" data-fechar-modal>Fechar</button><button class="btn principal" id="iImprimir">Imprimir ou salvar em PDF</button>');
    $('#modal .modal-caixa').classList.add('larga');
    $('#iQuadro').srcdoc = IN.folha(d);
    $('#iImprimir').addEventListener('click', function () {
      var antes = document.title, w = $('#iQuadro').contentWindow;
      document.title = (d.pes.funcao === 'PUXADOR' ? 'Viagens ' : 'Mapas ') + d.pes.cod + ' ' + d.pes.nome; // nome sugerido para o PDF
      w.addEventListener('afterprint', function () { document.title = antes; }, { once: true });
      w.focus(); w.print();
    });
  }

  // =====================================================================
  // USUÁRIOS (só Administrador)
  // =====================================================================
  // =====================================================================
  // REMUNERAÇÃO (motoristas e ajudantes, por caixa): a tela e as contas ficam em remuneracao.js
  // =====================================================================
  function telaRemuneracao() {
    window.Remuneracao.tela({ $: $, $$: $$, S: S, esc: esc, num: num, moeda: moeda, aviso: aviso, falhou: falhou, icone: icone, abrirModal: abrirModal, fecharModal: fecharModal,
      periodo: periodo, podeEditar: podeEditar, exportar: exportar, carregarExcelJS: carregarExcelJS, ladoALado: ladoALado });
  }

  function telaUsuarios() {
    if (perfil() !== 'ADMIN') { irPara('rotina'); return; }
    var lista = S.dados.usuarios || [];
    $('#conteudo').innerHTML = '<div class="pagina"><div class="ferr-simples"><h2 style="margin:0;font-size:18px">Usuários com login</h2>' +
      '<div class="acoes"><button class="btn principal" id="uNovo">+ Usuário</button></div></div>' +
      '<p style="font-size:13px;color:#555">Não existe cadastro público: só o Administrador cria acessos. Colaboradores (motoristas e ajudantes) não precisam de login — eles usam a <a href="consulta.html" target="_blank">Consulta do colaborador</a>.</p>' +
      '<div class="tabela-wrap"><table class="lista"><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Situação</th></tr>' +
      lista.map(function (u, i) { return '<tr class="clicavel" data-u="' + i + '"><td>' + esc(u.nome) + '</td><td>' + esc(u.email) + '</td><td>' + esc(PERFIL_NOME[u.perfil] || u.perfil) + '</td><td>' + (u.ativo === false ? 'Inativo' : 'Ativo') + '</td></tr>'; }).join('') +
      '</table></div>' +
      '<div class="bloco" style="margin-top:14px;font-size:13px"><b>O que cada perfil pode fazer</b><ul>' +
      '<li><b>Administrador</b>: tudo, inclusive usuários e fechar/reabrir a competência (ela trava sozinha depois do dia ' + cfg().diaPrazo + ').</li>' +
      '<li><b>Gestor</b>: lança, importa, corrige linhas, marca PROMAX OK, mantém Xadrez e cadastro (competência aberta).</li>' +
      '<li><b>Visualizador</b>: só consulta e exporta.</li></ul></div></div>';
    $('#uNovo').addEventListener('click', function () { formUsuario(null); });
    $$('[data-u]').forEach(function (tr) { tr.addEventListener('click', function () { formUsuario(lista[+tr.dataset.u]); }); });
  }
  function formUsuario(u0) {
    var u = u0 ? copia(u0) : { nome: '', email: '', perfil: 'GESTOR', ativo: true };
    abrirModal(u0 ? 'Editar usuário' : 'Novo usuário',
      '<div id="errosForm"></div><div class="form-grade">' +
      '<div class="campo c3"><label>Nome *</label><input id="fuNome" value="' + esc(u.nome) + '"></div>' +
      '<div class="campo c3"><label>E-mail *</label><input id="fuEmail" type="email" value="' + esc(u.email) + '"' + (u0 ? ' disabled' : '') + '></div>' +
      '<div class="campo c3"><label>Perfil</label><select id="fuPerfil">' + Object.keys(PERFIL_NOME).map(function (p) { return '<option value="' + p + '"' + (u.perfil === p ? ' selected' : '') + '>' + PERFIL_NOME[p] + '</option>'; }).join('') + '</select></div>' +
      '<div class="campo c3"><label>Situação</label><select id="fuAtivo"><option value="1">Ativo</option><option value="0"' + (u.ativo === false ? ' selected' : '') + '>Inativo (bloqueia o login)</option></select></div>' +
      '<div class="campo c6"><label>' + (u0 ? 'Nova senha (deixe em branco para manter)' : 'Senha inicial') + '</label><input id="fuSenha" type="text" autocomplete="off"><small>' +
      (Api.modo === 'demo' ? 'No modo demonstração, se ficar em branco a senha será 1234.' : 'Se ficar em branco, o sistema envia uma senha temporária para o e-mail.') + '</small></div></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="fuSalvar">Salvar</button>');
    $('#fuSalvar').addEventListener('click', function () {
      var novo = { nome: $('#fuNome').value.trim(), email: $('#fuEmail').value.trim().toLowerCase(), perfil: $('#fuPerfil').value, ativo: $('#fuAtivo').value === '1', senha: $('#fuSenha').value };
      var erros = [];
      if (!novo.nome) erros.push('Informe o nome.');
      if (!/^[^@\s]+@[^@\s]+$/.test(novo.email)) erros.push('E-mail inválido.');
      if (!u0 && (S.dados.usuarios || []).some(function (x) { return x.email === novo.email; })) erros.push('Esse e-mail já tem acesso.');
      if (novo.senha && novo.senha.length < 6 && Api.modo !== 'demo') erros.push('A senha precisa ter pelo menos 6 caracteres.');
      if (u0 && u0.email === S.sessao.usuario.email && (novo.perfil !== 'ADMIN' || !novo.ativo)) erros.push('Você não pode tirar o seu próprio acesso de Administrador.');
      if (erros.length) { $('#errosForm').innerHTML = '<div class="erros-form">' + erros.map(esc).join('<br>') + '</div>'; return; }
      Api.salvarUsuario(novo).then(function () {
        var l = S.dados.usuarios = S.dados.usuarios || [];
        var i = l.indexOf(u0); var semS = copia(novo); delete semS.senha;
        if (i >= 0) l[i] = semS; else l.push(semS);
        S.recarregar = true; fecharModal(); telaUsuarios(); aviso('Usuário salvo.', 'ok');
      }).catch(falhou);
    });
  }

  // =====================================================================
  // MODAL / CONFIRMAÇÃO / ÍCONES
  // =====================================================================
  // botão "Fazer login com o Google" (Google Identity Services)
  function iniciarLoginGoogle() {
    if (!C.GOOGLE_CLIENT_ID || Api.modo !== 'planilha' || !Api.loginGoogle) return;
    var sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
    sc.onload = function () {
      try {
        google.accounts.id.initialize({
          client_id: C.GOOGLE_CLIENT_ID,
          callback: function (resp) {
            aviso('Entrando com o Google…');
            Api.loginGoogle(resp.credential).then(function () { entrar(); }).catch(falhou);
          },
          ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true
        });
        var caixa = $('#btnGoogle');
        google.accounts.id.renderButton(caixa, {
          type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular',
          logo_alignment: 'left', locale: 'pt-BR', width: Math.min(328, caixa.clientWidth || 328)
        });
        $('#loginGoogle').hidden = false;
      } catch (e) { console.warn('Login com Google indisponível', e); }
    };
    document.head.appendChild(sc);
  }

  // botão de "olho" nos campos de senha: mostra/esconde o que foi digitado
  var OLHO_ABERTO = '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var OLHO_FECHADO = '<svg viewBox="0 0 24 24"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  function olhosSenha(raiz) {
    $$('input[type="password"]', raiz).forEach(function (inp) {
      if (inp.parentNode.classList.contains('senha-wrap')) return;
      var w = document.createElement('span'); w.className = 'senha-wrap';
      inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'olho'; b.tabIndex = -1;
      b.setAttribute('aria-label', 'Mostrar senha'); b.title = 'Mostrar senha'; b.innerHTML = OLHO_ABERTO;
      b.addEventListener('click', function () {
        var ver = inp.type === 'password';
        inp.type = ver ? 'text' : 'password';
        b.innerHTML = ver ? OLHO_FECHADO : OLHO_ABERTO;
        b.title = ver ? 'Esconder senha' : 'Mostrar senha'; b.setAttribute('aria-label', b.title);
        inp.focus();
      });
      w.appendChild(b);
    });
  }

  function abrirModal(titulo, corpo, rodape) {
    $('#modal .modal-caixa').classList.remove('central-caixa', 'com-pedido');
    $('#modalTitulo').textContent = titulo;
    $('#modalCorpo').innerHTML = corpo;
    $('#modalRodape').innerHTML = rodape || '';
    $$('#modalRodape [data-fechar-modal]').forEach(function (b) { b.addEventListener('click', fecharModal); });
    $('#modal').hidden = false;
  }
  function fecharModal() { $('#modal').hidden = true; $('#modalCorpo').innerHTML = ''; $('#modal .modal-caixa').classList.remove('larga', 'vp-caixa', 'central-caixa', 'com-pedido'); }
  function confirmar(msg, rotulo) {
    return new Promise(function (ok) {
      abrirModal('Confirmar', '<p>' + esc(msg) + '</p>', '<button class="btn" id="cfNao">Cancelar</button><button class="btn principal" id="cfSim">' + esc(rotulo || 'OK') + '</button>');
      $('#cfNao').addEventListener('click', function () { fecharModal(); ok(false); });
      $('#cfSim').addEventListener('click', function () { fecharModal(); ok(true); });
    });
  }
  function pedirTexto(msg, rotulo, texto0) {
    return new Promise(function (ok) {
      abrirModal('Confirmar', '<p>' + esc(msg) + '</p><div class="campo c6"><input id="ptTexto" placeholder="Motivo" value="' + esc(texto0 || '') + '"></div>',
        '<button class="btn" id="ptNao">Cancelar</button><button class="btn perigo" id="ptSim">' + esc(rotulo || 'OK') + '</button>');
      $('#ptTexto').focus();
      $('#ptNao').addEventListener('click', function () { fecharModal(); ok(null); });
      $('#ptSim').addEventListener('click', function () { var v = $('#ptTexto').value; fecharModal(); ok(v); });
    });
  }
  function icone(nome) {
    var d = {
      lupa: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
      baixar: '<path d="M12 3v12m0 0-4-4m4 4 4-4M4 19h16"/>',
      subir: '<path d="M12 21V9m0 0-4 4m4-4 4 4M4 5h16"/>',
      nuvem: '<path d="M7 18a5 5 0 0 1-.6-9.96A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z"/><path d="M12 16v-5m0 0-2.2 2.2M12 11l2.2 2.2"/>',
      atualizar: '<path d="M20 11a8 8 0 0 0-14.7-4.3L4 8"/><path d="M4 3v5h5M4 13a8 8 0 0 0 14.7 4.3L20 16"/><path d="M20 21v-5h-5"/>',
      calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
      raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
      pessoas: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c3 .2 5.5 2.2 5.5 5.3"/>',
      grade: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
      doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/>',
      barras: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
      volante: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3.5 10.5h6M14.5 10.5h6M12 14.5V21"/>',
      caminhao: '<path d="M2 6h11v10H2zM13 9h4.5l3.5 3.5V16h-8z"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="16.5" cy="17.5" r="2"/>',
      check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
      relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      alerta: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5v.5"/>',
      funil: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
      lixeira: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
      lapis: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
      chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
      imagem: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m21 16-5-5-9 9"/>'
    }[nome];
    return '<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';
  }
})();
