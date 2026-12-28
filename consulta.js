/* =====================================================================
   Consulta dos colaboradores — rotina completa, só leitura, sem login.
   ===================================================================== */
(function () {
  'use strict';
  var R = window.Regras, C = window.CONFIG, IN = window.Individual;
  var POR_VEZ = 60;
  function $(s) { return document.querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var S = { comp: '', linhas: [], data: '', busca: '', soVer: false, limite: POR_VEZ, eu: null };
  var cache = {};

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.js-titulo').forEach(function (e) { e.textContent = C.NOME_SISTEMA; });
    document.querySelectorAll('.js-subtitulo').forEach(function (e) { e.textContent = C.SUBTITULO; });
    var params = new URLSearchParams(location.search);
    if (params.get('q')) { S.busca = params.get('q'); $('#busca').value = S.busca; }
    $('#selComp').addEventListener('change', function () { carregar(this.value); });
    $('#selData').addEventListener('change', function () { S.data = this.value; S.limite = POR_VEZ; montarDatas(); desenhar(); });
    $('#btnHoje').addEventListener('click', function () {
      var hoje = R.hojeISO(), c = R.competencia(hoje, C.DIA_INICIO || 26);
      if (!S.comp) return; // ainda carregando
      S.data = hoje; S.limite = POR_VEZ;
      if (c !== S.comp) { $('#selComp').value = c; carregar(c, hoje); } else { montarDatas(); desenhar(); }
    });
    var ajuda = new URLSearchParams(); ajuda.set('assunto', 'divergencia');
    $('#ajudaTopo').href = C.CHAT_URL ? C.CHAT_URL + (C.CHAT_URL.indexOf('?') >= 0 ? '&' : '?') + ajuda.toString() : '#';
    var t;
    $('#busca').addEventListener('input', function () {
      var v = this.value; clearTimeout(t);
      t = setTimeout(function () { if (S.eu && v.trim()) sairDosMeus(); S.busca = v; S.limite = POR_VEZ; desenhar(); }, 200);
    });
    $('#chipVer').addEventListener('click', function () { S.soVer = !S.soVer; this.classList.toggle('ativo', S.soVer); S.limite = POR_VEZ; desenhar(); });
    $('#btnMeus').addEventListener('click', abrirMeus);
    comecar();
  });

  // o mês mais novo da lista é o que o Administrador deixou aparecer: não muda sozinho no dia 26
  function comecar() {
    $('#lista').innerHTML = '<p style="text-align:center;color:#5f6368">Carregando os mapas…</p>';
    Api.rotinaPublica('', '').then(function (res) {
      S.config = res.config || {};
      var ini = C.DIA_INICIO || 26, atual = S.config.mesConsulta || R.competencia(R.hojeISO(), ini);
      var comps = [atual], d = R.periodoDaCompetencia(atual, ini).de;
      for (var i = 0; i < 2; i++) {   // o mês liberado + 2 anteriores
        var dia = new Date(d + 'T12:00:00'); dia.setDate(dia.getDate() - 1);
        var c = R.competencia(dia.toISOString().slice(0, 10), ini); comps.push(c); d = R.periodoDaCompetencia(c, ini).de;
      }
      $('#selComp').innerHTML = comps.map(function (c) { return '<option value="' + c + '">' + R.rotuloMes(c, ini) + '</option>'; }).join('');
      $('#btnHoje').hidden = R.competencia(R.hojeISO(), ini) > atual; // o dia de hoje é de um mês que ainda não aparece
      cache[atual] = res.linhas || [];
      carregar(atual);
    }).catch(function (e) { $('#lista').innerHTML = '<p style="color:#e02424;text-align:center">' + esc(e.message) + '</p>'; });
  }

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
    if (S.eu) return { tipo: 'pes', v: S.eu.cod };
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
    if (f.tipo === 'pes') return R.mesmaPessoa({ slot: p.funcao === 'Motorista' ? 'mot' : 'aj', cod: p.cod, nome: p.nome }, slotDe(S.eu));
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

  // ---------- "ver só os mapas que eu fiz" ----------
  function slotDe(p) { return { slot: p.funcao === 'Motorista' ? 'mot' : 'aj', cod: p.cod, nome: p.nome }; }
  // vale a equipe da rotina: quem só aparece no formulário ainda está em verificação
  function daRotina(l) { return pessoasDa(l).filter(function (p) { return p.fonte === 'rotina'; }); }
  function fezOMapa(l) { return daRotina(l).some(function (p) { return R.mesmaPessoa(slotDe(p), slotDe(S.eu)); }); }
  function acharPessoas(termo) {
    var t = R.norm(termo), f = /^\d{1,4}$/.test(t) ? { tipo: 'cod', v: Number(t) } : { tipo: 'texto', v: t }, out = [];
    // motoristas primeiro: motorista que foi de ajudante em algum mapa aparece uma vez só, como motorista
    ['Motorista', 'Ajudante'].forEach(function (funcao) {
      S.linhas.forEach(function (l) {
        daRotina(l).forEach(function (p) {
          if (p.funcao !== funcao || !p.nome || !batePessoa(p, f)) return;
          var ja = out.filter(function (x) { return R.mesmaPessoa(slotDe(p), slotDe(x)); })[0];
          if (!ja) out.push({ cod: p.cod, nome: p.nome, funcao: funcao });
        });
      });
    });
    return out;
  }
  function verMeus(p) { S.eu = p; S.data = ''; S.limite = POR_VEZ; montarDatas(); desenhar(); }
  function abrirMeus() {
    var termo = R.norm(S.busca), l = termo ? acharPessoas(termo) : [];
    if (l.length === 1) { verMeus(l[0]); return; }
    $('#btnMeus').hidden = true; $('#meus').hidden = false;
    $('#meus').innerHTML = '<h3>Quem é você?</h3><form id="meusForm" autocomplete="off"><input id="meusTermo" aria-label="Seu código ou nome" placeholder="Digite o seu código ou nome" value="' + esc(l.length ? S.busca : '') + '"><button class="btn principal">Ver os meus mapas</button><button type="button" class="btn" id="meusFechar">Cancelar</button></form><div class="meus-acoes" id="meusAchados"></div>';
    function mostrar(lista, t) {
      $('#meusAchados').innerHTML = lista.length ? lista.slice(0, 20).map(function (p, i) { return '<button type="button" class="btn" data-eu="' + i + '"><b>' + esc(p.cod == null ? '' : p.cod) + '</b> ' + esc(p.nome) + ' · ' + p.funcao + '</button>'; }).join('') :
        t ? '<p>Não achei "' + esc(t) + '" nos mapas de ' + R.nomeCompetencia(S.comp) + '. Confira o código, ou troque o mês.</p>' : '';
      document.querySelectorAll('[data-eu]').forEach(function (b) { b.addEventListener('click', function () { verMeus(lista[+b.dataset.eu]); }); });
    }
    mostrar(l, '');
    $('#meusFechar').addEventListener('click', sairDosMeus);
    $('#meusForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var t = $('#meusTermo').value.trim(), achados = !t ? [] : /^\d+$/.test(t) || t.length >= 3 ? acharPessoas(t) : [];
      if (achados.length === 1) verMeus(achados[0]); else mostrar(achados, t);
    });
    $('#meusTermo').focus();
  }
  function sairDosMeus() { S.eu = null; $('#meus').hidden = true; $('#btnMeus').hidden = false; S.limite = POR_VEZ; desenhar(); }
  function meusMapas() {
    return IN.mapasDe(S.linhas.map(function (l) {
      var r = { data: l.data, mapa: l.mapa, placa: l.placa, verificar: l.verificar };
      function poe(k, p) { r[k + '_cod'] = p ? p.cod : null; r[k + '_nome'] = p ? p.nome : ''; }
      poe('mot', l.mot); poe('mot2', l.mot2); [0, 1, 2, 3].forEach(function (i) { poe('aj' + (i + 1), l.aj[i]); });
      return r;
    }), { cod: S.eu.cod, nome: S.eu.nome, funcao: S.eu.funcao.toUpperCase() });
  }
  function painelMeus() {
    if (!S.eu) return;
    var ms = meusMapas(), dias = {}, ver = ms.filter(function (x) { return x.r.verificar; }).length;
    ms.forEach(function (x) { dias[x.r.data] = 1; });
    var nd = Object.keys(dias).length;
    $('#btnMeus').hidden = true; $('#meus').hidden = false;
    $('#meus').innerHTML = '<h3>' + esc(S.eu.nome) + '</h3><p>' + S.eu.funcao + (S.eu.cod == null ? '' : ' · código <b>' + esc(S.eu.cod) + '</b>') + '<br><b>' + ms.length + '</b> mapa(s) em <b>' + nd + '</b> dia(s), ' + esc(R.rotuloMes(S.comp, C.DIA_INICIO || 26)) + (ver ? ' · ' + ver + ' em verificação' : '') + '</p>' +
      '<div class="meus-acoes">' + (ms.length ? '<button type="button" class="btn principal" id="meusVer">Visualizar</button><button type="button" class="btn principal" id="meusPdf">Salvar em PDF</button>' : '') + '<button type="button" class="btn" id="meusTodos">Ver todos os mapas</button></div>';
    $('#meusTodos').addEventListener('click', sairDosMeus);
    if (!ms.length) return;
    $('#meusVer').addEventListener('click', function () { verFolha(ms, nd); });
    $('#meusPdf').addEventListener('click', function () { botaoPdf(this, ms, nd); });
  }
  function botaoPdf(b, ms, nd) {
    b.disabled = true; b.textContent = 'Fazendo o PDF…';
    salvarPdf(ms, nd).catch(function (e) { window.alert('Não consegui fazer o PDF: ' + e.message); }).then(function () { b.disabled = false; b.textContent = 'Salvar em PDF'; });
  }
  // o conteúdo da folha: o mesmo para ver na tela e para o PDF
  function dadosFolha(ms, nd) {
    var eu = S.eu, comp = S.comp, per = R.periodoDaCompetencia(comp, C.DIA_INICIO || 26), prazo = R.prazoDaCompetencia(comp, S.config || { diaPrazo: C.DIA_PRAZO });
    return {
      nome: eu.nome, quem: eu.funcao + (eu.cod == null ? '' : ' · código ' + eu.cod),
      resumo: 'Mapas de ' + R.dataBR(per.de) + ' a ' + R.dataBR(per.ate) + ': ' + ms.length + ' mapa(s) em ' + nd + ' dia(s)',
      rodape: 'Gerado em ' + R.dataBR(R.hojeISO()) + '. Pedidos de correção destes mapas: até ' + R.dataBR(prazo) + ', pelo chat Central de Mapas.',
      arquivo: 'Mapas ' + (eu.cod == null ? '' : eu.cod + ' ') + eu.nome + ' ' + comp + '.pdf',
      cab: ['', 'Data', 'Mapa', 'Placa', 'Equipe'],
      linhas: ms.map(function (x, i) {
        var e = IN.equipeTxt(x), t = [];
        if (IN.funcaoDe(x.slot) !== eu.funcao) t.push('Como ' + IN.funcaoDe(x.slot).toLowerCase());
        if (e.mot.length) t.push('Motorista: ' + e.mot.join(', '));
        if (e.aj.length) t.push('Ajudante' + (e.aj.length > 1 ? 's' : '') + ': ' + e.aj.join(', '));
        if (x.r.verificar) t.push('(em verificação)');
        return [String(i + 1), R.dataBR(x.r.data), x.r.mapa || '-', x.r.placa || '-', t.join('\n').replace(/—/g, '-') || '-'];
      })
    };
  }
  // vê a folha na própria página: no celular o navegador não abre PDF dentro do site
  function verFolha(ms, nd) {
    var d = dadosFolha(ms, nd), v = document.createElement('dialog');
    v.className = 'ver-folha'; v.setAttribute('aria-label', 'Mapas de ' + d.nome);
    v.innerHTML = '<div class="vf-topo"><button type="button" class="btn principal" data-vf="pdf">Salvar em PDF</button><button type="button" class="btn" data-vf="fechar">Fechar</button></div>' +
      '<div class="vf-rola"><div class="vf-papel"><small>' + esc(C.NOME_SISTEMA) + '</small><h2>' + esc(d.nome) + '</h2><p>' + esc(d.quem) + '<br><b>' + esc(d.resumo) + '</b></p>' +
      '<table><thead><tr>' + d.cab.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>' +
      d.linhas.map(function (l) { return '<tr>' + l.map(function (c) { return '<td>' + esc(c).replace(/\n/g, '<br>') + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table><footer>' + esc(d.rodape) + '</footer></div></div>';
    document.body.appendChild(v);
    v.addEventListener('close', function () { v.remove(); });
    v.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-vf]');
      if (ev.target === v || (b && b.dataset.vf === 'fechar')) v.close(); else if (b) botaoPdf(b, ms, nd);
    });
    v.showModal();
  }
  // o PDF é um arquivo de verdade (baixa igual no celular e no computador); as bibliotecas só carregam quando alguém pede
  var PDF_LIBS = [['jspdf@4.2.1/dist/jspdf.umd.min.js', 'sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3'], ['jspdf-autotable@5.0.9/dist/jspdf.plugin.autotable.min.js', 'sha384-A77YsHWitrPuAj8E0AuB033EXzymUxIajnWKPzrrzqFoYYSCEpFennDUjMG2R1L3']], libsPdf = null;
  function carregarPdf() {
    function uma(x) {
      return new Promise(function (ok, erro) {
        var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/' + x[0]; s.integrity = x[1]; s.crossOrigin = 'anonymous';
        s.onload = ok; s.onerror = function () { erro(new Error('confira a internet e tente de novo.')); };
        document.head.appendChild(s);
      });
    }
    libsPdf = libsPdf || uma(PDF_LIBS[0]).then(function () { return uma(PDF_LIBS[1]); });
    libsPdf.catch(function () { libsPdf = null; });
    return libsPdf;
  }
  function salvarPdf(ms, nd) {
    var d = dadosFolha(ms, nd);
    return carregarPdf().then(function () {
      var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), larg = doc.internal.pageSize.getWidth(), alt = doc.internal.pageSize.getHeight();
      function txt(t, y, tam, negrito, cor) { doc.setFont('helvetica', negrito ? 'bold' : 'normal'); doc.setFontSize(tam); doc.setTextColor(cor || '#111111'); doc.text(t, 12, y); }
      txt(C.NOME_SISTEMA, 15, 10, true, '#0f6b31');
      txt(d.nome, 23, 16, true);
      txt(d.quem, 29, 11);
      txt(d.resumo, 35, 11, true);
      doc.setDrawColor('#0f6b31'); doc.setLineWidth(0.8); doc.line(12, 38, larg - 12, 38);
      doc.autoTable({
        startY: 42, margin: { left: 12, right: 12, bottom: 16 }, theme: 'grid', rowPageBreak: 'avoid',
        head: [d.cab],
        body: d.linhas,
        styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 1.6, textColor: '#111111', lineColor: '#b8c2cc', lineWidth: 0.2 },
        headStyles: { fillColor: '#e9f6ee', textColor: '#0f4f26', fontStyle: 'bold' },
        columnStyles: { 0: { cellWidth: 9, halign: 'right', textColor: '#555555' }, 1: { cellWidth: 24 }, 2: { cellWidth: 20, fontStyle: 'bold' }, 3: { cellWidth: 23 } }
      });
      for (var i = 1, n = doc.getNumberOfPages(); i <= n; i++) {
        doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor('#444444');
        doc.text(d.rodape, 12, alt - 8);
        doc.text(i + '/' + n, larg - 12, alt - 8, { align: 'right' });
      }
      doc.save(d.arquivo);
    });
  }

  function desenhar() {
    var f = filtro();
    painelMeus();
    var lista = S.linhas.filter(function (l) {
      return (!S.data || l.data === S.data) && (!S.soVer || l.verificar) && (S.eu ? fezOMapa(l) : bate(l, f));
    });
    var nVer = lista.filter(function (l) { return l.verificar; }).length;
    $('#resumo').innerHTML = '<span><b>' + lista.length + '</b> mapa(s)' + (S.data ? ' em ' + R.dataBR(S.data) : ' em ' + R.nomeCompetencia(S.comp)) +
      (nVer ? ' · <b style="color:#e02424">' + nVer + ' em verificação</b>' : '') + '</span>' +
      '<span style="color:#5f6368">Somente consulta — alterações só pelos gestores.</span>';
    if (!lista.length && S.eu) {
      $('#lista').innerHTML = '<div class="card"><p>Nenhum mapa seu ' + (S.data || S.soVer ? 'com este filtro' : 'em ' + R.nomeCompetencia(S.comp)) + '. Se você trabalhou e o seu nome não aparece, aponte no chat.</p>' + botaoChat(null, f) + '</div>';
      return;
    }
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
    function nome(p, funcao) {
      var n = esc(p.nome || '—');
      return batePessoa(f && f.tipo === 'pes' ? { cod: p.cod, nome: p.nome, funcao: funcao } : p, f) ? '<mark>' + n + '</mark>' : n;
    }
    function cod(p) { return p && p.cod != null ? '<span class="cod">' + esc(p.cod) + '</span>' : ''; }
    var st = l.verificar ? 'problema' : 'ok';
    var h = '<tr class="st-' + st + '"><td class="c-equipe">';
    h += l.mot ? '<div class="p mot"><span class="nome">' + nome(l.mot, 'Motorista') + '</span>' + cod(l.mot) + '</div>' : '<div class="p mot vazio">sem motorista</div>';
    if (l.mot2) h += '<div class="p mot2"><span class="rot">2º mot.</span><span class="nome">' + nome(l.mot2, 'Motorista') + '</span>' + cod(l.mot2) + '</div>';
    if (l.aj.length) l.aj.forEach(function (p) { h += '<div class="p aj"><span class="nome">' + nome(p, 'Ajudante') + '</span>' + cod(p) + '</div>'; });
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
      var p = f && (f.tipo === 'cod' || f.tipo === 'pes') ? pessoasDa(l).filter(function (x) { return batePessoa(x, f); })[0] : null;
      if (p) { q.set('funcao', p.funcao); q.set('codigo', p.cod); q.set('nome', p.nome); }
    } else if (f && f.v != null && (f.tipo === 'cod' || f.tipo === 'pes')) q.set('codigo', f.v);
    q.set('assunto', naoFiz ? 'naofiz' : 'divergencia');
    var url = C.CHAT_URL + (C.CHAT_URL.indexOf('?') >= 0 ? '&' : '?') + q.toString();
    if (naoFiz) return '<a class="btn btn-chat nao-fiz" href="' + esc(url) + '" target="_blank" rel="noopener" title="Pedir para tirar o seu nome deste mapa">Não fiz este mapa</a>';
    return '<a class="btn btn-chat" href="' + esc(url) + '" target="_blank" rel="noopener" title="Abrir o chat com este mapa">' + (l ? 'Erro neste mapa' : 'Falar no chat') + '</a>';
  }
})();
