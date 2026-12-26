/* =====================================================================
   Consulta dos colaboradores — rotina completa, só leitura, sem login.
   ===================================================================== */
(function () {
  'use strict';
  var R = window.Regras, C = window.CONFIG;
  var POR_VEZ = 60;
  function $(s) { return document.querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var S = { comp: '', linhas: [], data: '', busca: '', soVer: false, limite: POR_VEZ };
  var cache = {};

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.js-titulo').forEach(function (e) { e.textContent = C.NOME_SISTEMA; });
    document.querySelectorAll('.js-subtitulo').forEach(function (e) { e.textContent = C.SUBTITULO; });
    var ini = C.DIA_INICIO || 26;
    var atual = R.competencia(R.hojeISO(), ini);
    var comps = [atual], d = R.periodoDaCompetencia(atual, ini).de;
    for (var i = 0; i < 2; i++) {   // atual + 2 anteriores
      var dia = new Date(d + 'T12:00:00'); dia.setDate(dia.getDate() - 1);
      var iso = dia.toISOString().slice(0, 10);
      var c = R.competencia(iso, ini); comps.push(c); d = R.periodoDaCompetencia(c, ini).de;
    }
    $('#selComp').innerHTML = comps.map(function (c) { return '<option value="' + c + '">' + R.rotuloMes(c, ini) + '</option>'; }).join('');
    var params = new URLSearchParams(location.search);
    if (params.get('q')) { S.busca = params.get('q'); $('#busca').value = S.busca; }
    $('#selComp').addEventListener('change', function () { carregar(this.value); });
    $('#selData').addEventListener('change', function () { S.data = this.value; S.limite = POR_VEZ; montarDatas(); desenhar(); });
    $('#btnHoje').addEventListener('click', function () {
      var hoje = R.hojeISO(), c = R.competencia(hoje, C.DIA_INICIO || 26);
      S.data = hoje; S.limite = POR_VEZ;
      if (c !== S.comp) { $('#selComp').value = c; carregar(c, hoje); } else { montarDatas(); desenhar(); }
    });
    var ajuda = new URLSearchParams(); ajuda.set('assunto', 'divergencia');
    $('#ajudaTopo').href = C.CHAT_URL ? C.CHAT_URL + (C.CHAT_URL.indexOf('?') >= 0 ? '&' : '?') + ajuda.toString() : '#';
    var t;
    $('#busca').addEventListener('input', function () {
      var v = this.value; clearTimeout(t);
      t = setTimeout(function () { S.busca = v; S.limite = POR_VEZ; desenhar(); }, 200);
    });
    $('#chipVer').addEventListener('click', function () { S.soVer = !S.soVer; this.classList.toggle('ativo', S.soVer); S.limite = POR_VEZ; desenhar(); });
    carregar(atual);
  });

  function carregar(comp, dataInicial) {
    S.comp = comp; S.data = dataInicial || ''; S.limite = POR_VEZ;
    var ini = C.DIA_INICIO || 26, p = R.periodoDaCompetencia(comp, ini);
    var prazo = R.prazoDaCompetencia(comp, S.config || { diaPrazo: C.DIA_PRAZO });
    $('#prazo').innerHTML = 'Este mês começa em <b>' + R.dataBR(p.de) + '</b> e termina em <b>' + R.dataBR(p.ate) + '</b>. Pedidos de correção destes mapas: até <b>' + R.dataBR(prazo) + '</b>.';
    if (cache[comp]) { S.linhas = cache[comp]; montarDatas(); desenhar(); return; }
    $('#lista').innerHTML = '<p style="text-align:center;color:#5f6368">Carregando os mapas de ' + R.nomeCompetencia(comp) + '…</p>';
    $('#resumo').innerHTML = '';
    Api.rotinaPublica(p.de, p.ate).then(function (res) {
      cache[comp] = res.linhas || [];
      if (res.config && !S.config) { S.config = res.config; carregar(S.comp, S.data); return; } // o prazo pode ter sido mudado pelo Administrador
      if (S.comp !== comp) return;
      S.linhas = cache[comp]; montarDatas(); desenhar();
    }).catch(function (e) { $('#lista').innerHTML = '<p style="color:#e02424;text-align:center">' + esc(e.message) + '</p>'; });
  }

  function montarDatas() {
    var ds = {};
    S.linhas.forEach(function (l) { ds[l.data] = (ds[l.data] || 0) + 1; });
    if (S.data && !ds[S.data]) ds[S.data] = 0;
    var lista = Object.keys(ds).sort().reverse(), hoje = R.hojeISO();
    $('#selData').innerHTML = '<option value="">Todas as datas</option>' + lista.map(function (d) {
      return '<option value="' + d + '"' + (d === S.data ? ' selected' : '') + '>' + R.dataBR(d) + (d === hoje ? ' · hoje' : '') + ' (' + ds[d] + ')</option>';
    }).join('');
    $('#btnHoje').classList.toggle('ativo', S.data === hoje);
  }

  // termo da busca: código (só números de até 4 dígitos), mapa (6 dígitos), placa ou nome
  function filtro() {
    var t = R.norm(S.busca);
    if (!t) return null;
    if (/^\d{1,4}$/.test(t)) return { tipo: 'cod', v: Number(t) };
    return { tipo: 'texto', v: t };
  }
  function pessoasDa(l) {
    var v = [];
    function add(p, funcao, fonte) { if (p) v.push({ cod: p.cod, nome: p.nome, funcao: funcao, fonte: fonte }); }
    add(l.mot, 'Motorista', 'rotina'); add(l.mot2, 'Motorista', 'rotina');
    l.aj.forEach(function (p) { add(p, 'Ajudante', 'rotina'); });
    if (l.form) { add(l.form.mot, 'Motorista', 'form'); add(l.form.mot2, 'Motorista', 'form'); l.form.aj.forEach(function (p) { add(p, 'Ajudante', 'form'); }); }
    return v;
  }
  function batePessoa(p, f) {
    if (!f) return false;
    if (f.tipo === 'cod') return p.cod != null && Number(p.cod) === f.v;
    var nn = R.norm(p.nome);
    return f.v.length >= 3 && f.v.split(' ').every(function (x) { return nn.split(' ').some(function (y) { return y.indexOf(x) === 0; }); });
  }
  function bate(l, f) {
    if (!f) return true;
    if (pessoasDa(l).some(function (p) { return batePessoa(p, f); })) return true;
    if (f.tipo === 'texto') {
      var t = f.v.replace(/\s/g, '');
      return String(l.mapa || '').indexOf(t) >= 0 || R.normPlaca(l.placa || '').indexOf(R.normPlaca(t)) >= 0 ||
        (l.form && R.normPlaca(l.form.placa || '').indexOf(R.normPlaca(t)) >= 0);
    }
    return false;
  }

  function desenhar() {
    var f = filtro();
    var lista = S.linhas.filter(function (l) {
      return (!S.data || l.data === S.data) && (!S.soVer || l.verificar) && bate(l, f);
    });
    var nVer = lista.filter(function (l) { return l.verificar; }).length;
    $('#resumo').innerHTML = '<span><b>' + lista.length + '</b> mapa(s)' + (S.data ? ' em ' + R.dataBR(S.data) : ' em ' + R.nomeCompetencia(S.comp)) +
      (nVer ? ' · <b style="color:#e02424">' + nVer + ' em verificação</b>' : '') + '</span>' +
      '<span style="color:#5f6368">Somente consulta — alterações só pelos gestores.</span>';
    if (!lista.length) {
      $('#lista').innerHTML = '<div class="card"><p>Nenhum mapa encontrado' + (S.busca ? ' para "' + esc(S.busca) + '"' : '') + '. Se você trabalhou e o seu nome não aparece, aponte no chat.</p>' + botaoChat(null, f) + '</div>';
      return;
    }
    var h = '<div class="cartao-grade"><table class="lista-rotina publica"><thead><tr><th>EQUIPE</th><th>DATA</th><th>MAPA · PLACA</th><th>STATUS</th><th></th></tr></thead><tbody>' +
      lista.slice(0, S.limite).map(function (l) { return cartao(l, f); }).join('') + '</tbody></table></div>';
    if (lista.length > S.limite) h += '<button class="btn mais" id="mais">Mostrar mais (' + (lista.length - S.limite) + ')</button>';
    $('#lista').innerHTML = h;
    var m = $('#mais'); if (m) m.addEventListener('click', function () { S.limite += POR_VEZ; desenhar(); });
  }

  function cartao(l, f) {
    function nome(p) { var n = esc(p.nome || '—'); return batePessoa(p, f) ? '<mark>' + n + '</mark>' : n; }
    function cod(p) { return p && p.cod != null ? '<span class="cod">' + esc(p.cod) + '</span>' : ''; }
    var st = l.verificar ? 'problema' : 'ok';
    var h = '<tr class="st-' + st + '"><td class="c-equipe">';
    h += l.mot ? '<div class="p mot"><span class="nome">' + nome(l.mot) + '</span>' + cod(l.mot) + '</div>' : '<div class="p mot vazio">sem motorista</div>';
    if (l.mot2) h += '<div class="p mot2"><span class="rot">2º mot.</span><span class="nome">' + nome(l.mot2) + '</span>' + cod(l.mot2) + '</div>';
    if (l.aj.length) l.aj.forEach(function (p) { h += '<div class="p aj"><span class="nome">' + nome(p) + '</span>' + cod(p) + '</div>'; });
    else h += '<div class="p aj vazio">sem ajudante</div>';
    if (l.form) {
      var fm = l.form, gente = [fm.mot, fm.mot2].filter(Boolean).concat(fm.aj);
      h += '<div class="alt">formulário: ' + gente.map(function (p) { return nome(p) + (p.cod != null ? ' #' + esc(p.cod) : ''); }).join(', ') +
        (fm.placa && fm.placa !== l.placa ? ' · placa ' + esc(fm.placa) : '') + '</div>';
    }
    h += '</td><td class="c-data">' + R.dataBR(l.data) + '</td>';
    h += '<td class="c-operacao"><div class="op1"><span class="rot">Mapa</span> <b>' + esc(l.mapa || '—') + '</b> <span class="sep">·</span> <span class="placa">' + esc(l.placa || '—') + '</span></div></td>';
    h += '<td class="c-obs"><span class="status ' + st + '">' + { ok: '● OK', problema: '● Em verificação' }[st] + '</span>' +
      (l.verificar ? '<div class="motivo">Excel e formulário não batem</div>' : '') + '</td>';
    h += '<td class="c-acoes">' + botaoChat(l, f) + botaoChat(l, f, true) + '</td></tr>';
    return h;
  }

  // abre o chat com o mapa (e a pessoa, se a busca for de um código que está no mapa)
  function botaoChat(l, f, naoFiz) {
    if (!C.CHAT_URL) return '';
    var q = new URLSearchParams();
    if (l) {
      q.set('mapa', l.mapa); q.set('data', R.dataBR(l.data));
      var p = f && f.tipo === 'cod' ? pessoasDa(l).filter(function (x) { return batePessoa(x, f); })[0] : null;
      if (p) { q.set('funcao', p.funcao); q.set('codigo', p.cod); q.set('nome', p.nome); }
    } else if (f && f.tipo === 'cod') q.set('codigo', f.v);
    q.set('assunto', naoFiz ? 'naofiz' : 'divergencia');
    var url = C.CHAT_URL + (C.CHAT_URL.indexOf('?') >= 0 ? '&' : '?') + q.toString();
    if (naoFiz) return '<a class="btn btn-chat nao-fiz" href="' + esc(url) + '" target="_blank" rel="noopener" title="Pedir para tirar o seu nome deste mapa">Não fiz este mapa</a>';
    return '<a class="btn btn-chat" href="' + esc(url) + '" target="_blank" rel="noopener" title="Abrir o chat com este mapa">' + (l ? 'Erro neste mapa' : 'Falar no chat') + '</a>';
  }
})();
