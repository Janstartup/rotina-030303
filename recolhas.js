/* =====================================================================
   RECOLHAS (aba da Remuneração) — só Administrador e Gestor.
   - A recolha é digitada ou vem da conversa exportada do WhatsApp.
   - Da conversa só fica o que é da recolha: o texto, os telefones e quem
     escreveu não são gravados. A chave só serve para não repetir.
   - Sem equipe escrita, vale a equipe do mapa na ROTINA.
   - Só entra no pagamento a recolha com quantidade e equipe.
   A leitura (lerConversa) e as contas (preparar) não dependem da tela.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras;
  var SLOTS = ['mot', 'aj1', 'aj2', 'aj3'], ROT = { mot: 'Motorista', aj1: 'Ajudante 1', aj2: 'Ajudante 2', aj3: 'Ajudante 3' };
  function chaveMapa(m) { var s = String(m == null ? '' : m).replace(/\D/g, ''); return s ? String(Number(s)) : ''; }
  function qt(v) { return v === '' || v == null ? 0 : Number(v) || 0; }

  // =====================================================================
  // CONTAS: junta a equipe e diz o que falta em cada recolha
  // =====================================================================
  // mapas: { numero: [linhas da ROTINA] }; equipeDe(linha) devolve [{ f, c, n }]
  function preparar(lista, mapas, equipeDe, cad) {
    var visto = {};
    return lista.map(function (x) {
      var o = Object.assign({}, x), regs = x.mapa ? mapas[x.mapa] || [] : [], falta = [], confira = [];
      o.rgb = qt(x.rgb); o.freezer = qt(x.freezer); o.daRotina = false; o.eq = [];
      if (x.equipe) o.eq = x.equipe.split(',').map(function (t) { var p = t.split('|'), c = cad[t]; if (!c) falta.push('cadastro de ' + p[0].toLowerCase() + ' ' + p[1]); return { f: p[0], c: Number(p[1]), n: c ? c.nome : '' }; });
      else if (regs.length === 1) { o.eq = equipeDe(regs[0]); o.daRotina = true; }
      if (!o.rgb && !o.freezer) falta.push('quantidade');
      if (!o.eq.length) falta.push(regs.length > 1 ? 'qual equipe (o mapa tem 2)' : 'equipe');
      if (!x.mapa) falta.push('mapa'); else if (!regs.length) falta.push('mapa ' + x.mapa + ' na ROTINA');
      if (!x.cliente) falta.push('cliente ou local');
      var k = [x.data, x.mapa, R.norm(x.cliente), o.rgb, o.freezer].join('|');
      if (x.mapa && visto[k]) confira.push('parece repetida'); visto[k] = 1;
      o.falta = falta; o.confira = confira; o.paga = !!((o.rgb || o.freezer) && o.eq.length);
      return o;
    });
  }

  // =====================================================================
  // LEITURA DA CONVERSA
  // =====================================================================
  function hash(s) { var a = 5381, b = 52711; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; } return a.toString(36) + b.toString(36); }
  // Android: "24/12/2026 08:15 - Nome: texto". iPhone: "[24/12/2026, 08:15:10] Nome: texto". A mensagem pode ter várias linhas.
  function mensagens(texto) {
    var out = [], m, a;
    String(texto || '').replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '').replace(/[\u202f\u00a0]/g, ' ').split(/\r?\n/).forEach(function (l) {
      if ((m = /^\[?(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s+(\d{1,2}:\d{2})(?::\d{2})?(?:\s?[ap]\.?m\.?)?\]?\s*(?:-\s*)?(.*)$/i.exec(l))) {
        a = /^([^:]{1,60}):\s?(.*)$/.exec(m[5]);
        out.push({ data: (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2), hora: m[4], autor: a ? a[1] : '', texto: a ? a[2] : '' });
      } else if (out.length) out[out.length - 1].texto += '\n' + l;
    });
    return out.filter(function (x) { return x.autor && x.texto.trim(); }); // sem autor é aviso do próprio WhatsApp
  }
  var UNID = '(?:CXS?|CAIXAS?|RGB|VASILHAMES?|GARRAFEIRAS?|ENGRADADOS?)', FRZ = '(?:FREEZERS?|FREEZES?|FREZERS?|FRIZERS?|FRIZES?|GELADEIRAS?|REFRIGERADOR(?:ES)?)', NUM = { UM: 1, UMA: 1, DOIS: 2, DUAS: 2, TRES: 3, QUATRO: 4, CINCO: 5 };
  function semTelefone(t) { return t.replace(/(?:\+?55\s?)?\(?\b\d{2}\)?[\s-]?9?\s?\d{4}[\s-]?\d{4}\b/g, ' ').replace(/\d{9,}/g, ' '); }
  function lerRgb(t) {
    var m = new RegExp('TOTAL\\s*[:=-]?\\s*(\\d{1,4})\\s*' + UNID).exec(t) || new RegExp('TOTAL\\s*(?:DE\\s*)?' + UNID + '\\s*[:=-]?\\s*(\\d{1,4})\\b').exec(t); if (m) return Number(m[1]);
    var re = new RegExp('(?:^|[^\\d.,/])(\\d{1,4})\\s*(?:X\\s*)?' + UNID + '\\b', 'g'), s = 0, achou = false;
    while ((m = re.exec(t))) { s += Number(m[1]); achou = true; }
    if (achou) return s;
    m = new RegExp('\\b' + UNID + '\\s*[:=-]?\\s*(\\d{1,4})\\b').exec(t); return m ? Number(m[1]) : '';
  }
  function lerFreezer(t) {
    if (new RegExp('\\b(?:SEM|NENHUM|NAO TEM)\\s+' + FRZ).test(t)) return 0;
    var m = new RegExp('(?:^|[^\\d.,/])(\\d{1,2})\\s*(?:X\\s*)?' + FRZ + '\\b').exec(t) || new RegExp('\\b(UM|UMA|DOIS|DUAS|TRES|QUATRO|CINCO)\\s+' + FRZ + '\\b').exec(t) || new RegExp('\\b' + FRZ + '\\s*[:=]\\s*(\\d{1,2})\\b').exec(t);
    if (m) return NUM[m[1]] || Number(m[1]);
    return new RegExp('\\b' + FRZ + '\\b').test(t) ? 1 : '';
  }
  // c: { cad: {"FUNCAO|cod": pessoa}, mapas: { numero: [linhas] } }
  function acharPessoas(txt, f, c) {
    return txt.split(/[,;/+]| E /i).map(function (p) {
      var x = R.lerCampoPessoas ? R.lerCampoPessoas(p)[0] : null; if (!x) return '';
      var k = f + '|' + x.cod; if (x.cod && c.cad[k] && (!x.texto || R.nomesConferem(c.cad[k].nome, x.texto))) return k;
      if (!x.texto) return '';
      var l = Object.keys(c.cad).filter(function (q) { return q.indexOf(f + '|') === 0 && R.nomesConferem(c.cad[q].nome, x.texto); });
      return l.length === 1 ? l[0] : '';
    }).filter(Boolean);
  }
  function mapasDoTexto(t, c) {
    var out = [], m, re = /\bMAPAS?\s*(?:N[º°O.]*\s*)?[:=-]?\s*(\d{2,3}\.?\d{3})\b/g;
    function por(v) { v = chaveMapa(v); if (out.indexOf(v) < 0) out.push(v); }
    while ((m = re.exec(t))) por(m[1]);
    (t.match(/\b\d{3}\.?\d{3}\b/g) || []).forEach(function (v) { if (c.mapas[chaveMapa(v)]) por(v); });
    return out;
  }
  function lerConversa(texto, c, de, ate) {
    var ms = mensagens(texto), r = { mensagens: ms.length, fora: 0, itens: [] };
    ms.forEach(function (x) {
      var t = R.norm(semTelefone(x.texto));
      if (!new RegExp('RECOLH|\\bRGB\\b|VASILHAME|GARRAFEIRA|ENGRADADO|\\b' + FRZ + '\\b').test(t)) return;
      // uma mensagem com vários mapas vira uma recolha para cada mapa
      var ls = semTelefone(x.texto).split('\n').map(function (l) { return l.trim(); }).filter(Boolean), blocos = [[]];
      if (mapasDoTexto(ls.map(R.norm).join(' \n '), c).length > 1) ls.forEach(function (l) { if (mapasDoTexto(R.norm(l), c).length && mapasDoTexto(blocos[blocos.length - 1].map(R.norm).join(' '), c).length) blocos.push([]); blocos[blocos.length - 1].push(l); });
      else blocos = [ls];
      blocos.forEach(function (b, i) {
        var bt = b.map(R.norm).join(' ; '), o = { data: x.data, hora: x.hora, mapa: mapasDoTexto(bt, c)[0] || '', cliente: '', equipe: '', obs: '', origem: 'WHATSAPP', chave: hash([x.data, x.hora, R.norm(x.autor), R.norm(x.texto), i].join('|')), trecho: b.join(' ') };
        var semMapa = bt.replace(/\bMAPAS?\s*(?:N[º°O.]*\s*)?[:=-]?\s*\d{2,3}\.?\d{3}\b/g, ' ').replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, ' ');
        o.rgb = lerRgb(semMapa); o.freezer = lerFreezer(semMapa);
        var dt = /\b(?:DIA|DATA)\s*[:=-]?\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(bt); // data escrita na mensagem vale mais que a do envio
        if (dt && Number(dt[2]) >= 1 && Number(dt[2]) <= 12 && Number(dt[1]) >= 1 && Number(dt[1]) <= 31) {
          var mm = ('0' + dt[2]).slice(-2), y = dt[3] ? (dt[3].length === 2 ? '20' + dt[3] : dt[3]) : mm > x.data.slice(5, 7) ? Number(x.data.slice(0, 4)) - 1 : x.data.slice(0, 4);
          o.data = y + '-' + mm + '-' + ('0' + dt[1]).slice(-2);
        }
        var eq = [];
        b.forEach(function (l) {
          var q;
          if (!o.cliente && (q = /^\W*(?:nome do |c[óo]d(?:igo)? do )?(?:cliente|pdv|nb|local|evento|estabelecimento)\b\s*[:=-]?\s*(.+)$/i.exec(l))) o.cliente = q[1].replace(/\s+/g, ' ').trim().slice(0, 80);
          if ((q = /^\W*(?:motorista|mot)\b\.?\s*[:=-]?\s*(.+)$/i.exec(l))) eq = eq.concat(acharPessoas(q[1].split(/\bajud/i)[0], 'MOTORISTA', c).slice(0, 1));
          if ((q = /\b(?:ajudantes?|ajud|auxiliar(?:es)?|aj)\b\.?\s*\d?\s*[:=-]\s*(.+)$/i.exec(l))) eq = eq.concat(acharPessoas(q[1], 'AJUDANTE', c));
        });
        if (!o.mapa) { // sem mapa escrito: se quem mandou tem um só mapa no dia, é esse
          var eu = Object.keys(c.cad).filter(function (k) { return R.nomesConferem(c.cad[k].nome, x.autor) && R.norm(x.autor).indexOf(' ') > 0; }), dele = [];
          if (eu.length === 1) Object.keys(c.mapas).forEach(function (n) { if (c.mapas[n].some(function (g) { return g.data === o.data && ['mot', 'mot2', 'aj1', 'aj2', 'aj3', 'aj4'].some(function (s) { return Number(g[s + '_cod']) === Number(eu[0].split('|')[1]) && R.nomesConferem(g[s + '_nome'], x.autor); }); })) dele.push(n); });
          if (dele.length === 1) { o.mapa = dele[0]; o.obs = 'Mapa achado por quem enviou, confira'; }
        }
        if (!o.mapa || (c.mapas[o.mapa] || []).length !== 1) o.equipe = eq.filter(function (k, j) { return eq.indexOf(k) === j; }).join(',');
        if (o.data < de || o.data > ate) { r.fora++; return; }
        o.boa = !!(o.rgb || o.freezer) && !!(o.mapa || o.equipe || o.cliente || /RECOLH/.test(bt)) && !/\?\s*$/.test(b.join(' ')); // pergunta ou conversa solta fica desmarcada
        r.itens.push(o);
      });
    });
    return r;
  }
  function lerArquivo(arquivo) { // .txt, ou o .zip que o WhatsApp exporta (usa só o texto, as fotos são ignoradas)
    return arquivo.arrayBuffer().then(function (b) {
      var u = new Uint8Array(b), dec = new TextDecoder('utf-8');
      if (!(u[0] === 0x50 && u[1] === 0x4B)) return dec.decode(u);
      var z = raiz.XLSX.CFB.read(u, { type: 'array' }), i = z.FullPaths.map(function (p, j) { return /\.txt$/i.test(p) ? j : -1; }).filter(function (j) { return j >= 0; })[0];
      if (i == null) throw new Error('Não achei a conversa (.txt) dentro de ' + arquivo.name + '.');
      return dec.decode(new Uint8Array(z.FileIndex[i].content));
    });
  }

  // =====================================================================
  // TELA (dentro da Remuneração). f: ferramentas do app.js + { recarregar, baixar }
  // =====================================================================
  var V = { so: '' };
  function pessoaTxt(p) { return p ? p.c + (p.n ? ' - ' + p.n : '') : ''; }
  function equipeTxt(o) { return o.eq.map(function (p) { return (p.f === 'MOTORISTA' ? 'Mot. ' : 'Aj. ') + pessoaTxt(p); }); }
  function corpo(el, d, X, bate) {
    var esc = X.esc, todas = d.recolhas, falta = todas.filter(function (o) { return o.falta.length || o.confira.length; });
    function soma(k) { return todas.reduce(function (a, o) { return a + o[k]; }, 0); }
    var l = todas.filter(function (o) { return (!V.so || (V.so === 'FALTA' ? o.falta.length || o.confira.length : !o.paga)) && bate([o.mapa, o.cliente, o.obs].concat(equipeTxt(o)).join(' ')); });
    el.innerHTML = '<div class="acoes" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px"><button class="btn azul" id="rcZap">' + X.icone('subir') + 'Importar conversa do WhatsApp</button><button class="btn" id="rcNova">+ Recolha</button><button class="btn" id="rcExp"' + (todas.length ? '' : ' disabled') + '>' + X.icone('baixar') + 'Exportar para os gestores</button></div>' +
      '<div class="cartoes rm-kpis">' + [[X.num(todas.length), 'Recolhas'], [X.num(soma('rgb')), 'Caixas de RGB'], [X.num(soma('freezer')), 'Freezers'], [X.moeda(d.pessoas.reduce(function (a, p) { return a + p.recolha; }, 0)), 'A pagar'], [falta.length, 'Para conferir'], [todas.filter(function (o) { return !o.paga; }).length, 'Fora do pagamento']].map(function (k, i) { return '<div class="cartao' + (i > 3 && k[0] ? ' erro' : '') + '"><span>' + k[1] + '</span><b>' + k[0] + '</b></div>'; }).join('') + '</div>' +
      '<p class="conf-ajuda" style="margin-top:0">Cada pessoa da equipe ganha a recolha inteira, pelo valor do nível dela. Só entra no pagamento a recolha com quantidade e equipe.</p>' +
      '<div class="chips" style="padding:0 0 10px">' + [['', 'Todas'], ['FALTA', 'Para conferir'], ['NAOPAGA', 'Fora do pagamento']].map(function (s) { return '<button class="chip' + (V.so === s[0] ? ' ativo' : '') + '" data-rc-so="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      '<div class="tabela-wrap"><table class="lista"><tr><th>Data</th><th>Mapa</th><th>Cliente ou local</th><th class="px-r">RGB (caixas)</th><th class="px-r">Freezer</th><th>Equipe</th><th class="px-r">Valor da equipe</th><th>Situação</th><th></th></tr>' + l.map(function (o) {
        return '<tr><td>' + R.dataBR(o.data) + '</td><td><b>' + (esc(o.mapa) || '-') + '</b></td><td>' + (esc(o.cliente) || '-') + (o.obs ? '<br><small>' + esc(o.obs) + '</small>' : '') + '</td><td class="px-r">' + X.num(o.rgb) + '</td><td class="px-r">' + X.num(o.freezer) + '</td><td>' + (equipeTxt(o).map(esc).join('<br>') || '-') + '</td><td class="px-r">' + X.moeda(o.valor) + '</td>' +
          '<td>' + (o.falta.length || o.confira.length ? (o.falta.length ? '<span class="px-st dif">Falta</span> ' + esc(o.falta.join(', ')) : '') + (o.confira.length ? '<br><span class="px-st pend">Confira</span> ' + esc(o.confira.join(', ')) : '') : '<span class="px-st ok">Completa</span>') + '</td>' +
          '<td style="white-space:nowrap">' + (X.podeEditar(o.data) ? '<button class="btn pequeno" data-rc-ed="' + esc(o.id) + '">' + (o.falta.length ? 'Completar' : 'Editar') + '</button>' : '') + '</td></tr>';
      }).join('') + (l.length ? '' : '<tr><td colspan="9">' + (todas.length ? 'Nenhuma recolha neste filtro.' : 'Nenhuma recolha neste mês. Importe a conversa do WhatsApp ou use + Recolha.') + '</td></tr>') + '</table></div>';
    X.$$('[data-rc-so]').forEach(function (b) { b.addEventListener('click', function () { V.so = b.dataset.rcSo; corpo(el, d, X, bate); }); });
    X.$$('[data-rc-ed]').forEach(function (b) { b.addEventListener('click', function () { form(todas.filter(function (o) { return o.id === b.dataset.rcEd; })[0], d, X); }); });
    X.$('#rcNova').addEventListener('click', function () { form(null, d, X); });
    X.$('#rcZap').addEventListener('click', function () { formConversa(d, X); });
    X.$('#rcExp').addEventListener('click', function () {
      X.aviso('Gerando o Excel…');
      X.carregarExcelJS().then(function (E) { return X.baixar(gerarWorkbook(E, d), 'Recolhas - ' + R.nomeCompetencia(d.comp).replace('/', '-') + '.xlsx'); }).catch(X.falhou);
    });
  }

  function form(o, d, X) {
    var esc = X.esc, eq = {}, aj = 0; (o && o.equipe ? o.eq : []).forEach(function (p) { eq[p.f === 'MOTORISTA' && !eq.mot ? 'mot' : 'aj' + (++aj)] = p.c; });
    X.abrirModal(o ? 'Recolha de ' + R.dataBR(o.data) : 'Nova recolha',
      '<div class="form-grade"><div class="campo c3"><label for="rcData">Data</label><input id="rcData" type="date" min="' + d.de + '" max="' + d.ate + '" value="' + (o ? o.data : d.ate < R.hojeISO() ? d.ate : R.hojeISO()) + '"></div><div class="campo c3"><label for="rcMapa">Mapa</label><input id="rcMapa" inputmode="numeric" value="' + esc(o ? o.mapa : '') + '"></div></div>' +
      '<div class="campo"><label for="rcCli">Cliente ou local</label><input id="rcCli" maxlength="80" value="' + esc(o ? o.cliente : '') + '"></div>' +
      '<div class="form-grade"><div class="campo c3"><label for="rcRgb">RGB (caixas)</label><input id="rcRgb" inputmode="numeric" value="' + (o && o.rgb ? o.rgb : '') + '"></div><div class="campo c3"><label for="rcFrz">Freezers</label><input id="rcFrz" inputmode="numeric" value="' + (o && o.freezer ? o.freezer : '') + '"></div></div>' +
      '<h3 class="px-sub">Equipe</h3><p class="conf-ajuda" id="rcEq"></p><div class="form-grade">' + SLOTS.map(function (s) { return '<div class="campo c3"><label for="rc_' + s + '">' + ROT[s] + ' (código)</label><input id="rc_' + s + '" inputmode="numeric" value="' + (eq[s] || '') + '"><small id="rcN_' + s + '"></small></div>'; }).join('') + '</div>' +
      '<div class="campo"><label for="rcObs">Observação</label><input id="rcObs" maxlength="200" value="' + esc(o ? o.obs : '') + '"></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button>' + (o ? '<button class="btn" id="rcDel">Excluir</button>' : '') + '<button class="btn principal" id="rcOk">Salvar</button>');
    function k(s) { var n = Number(X.$('#rc_' + s).value.replace(/\D/g, '')); return n ? (s === 'mot' ? 'MOTORISTA|' : 'AJUDANTE|') + n : ''; }
    function dizer() {
      var m = chaveMapa(X.$('#rcMapa').value), regs = d.porMapa[m] || [];
      X.$('#rcEq').textContent = !m ? 'Sem o mapa, digite os códigos da equipe.' : regs.length === 1 ? 'Deixe vazio para usar a equipe do mapa: ' + (d.equipeDe(regs[0]).map(pessoaTxt).join(', ') || 'ninguém com código') + '.' : regs.length ? 'O mapa ' + m + ' tem 2 equipes. Digite os códigos de quem fez a recolha.' : 'O mapa ' + m + ' não está na ROTINA. Digite os códigos da equipe.';
      SLOTS.forEach(function (s) { var c = k(s); X.$('#rcN_' + s).textContent = !c ? '' : d.cad[c] ? d.cad[c].nome : 'Código fora do cadastro'; });
    }
    ['rcMapa'].concat(SLOTS.map(function (s) { return 'rc_' + s; })).forEach(function (id) { X.$('#' + id).addEventListener('input', dizer); }); dizer();
    X.$('#rcOk').addEventListener('click', function () {
      var b = this, data = X.$('#rcData').value, rgb = X.$('#rcRgb').value.replace(/[.\s]/g, ''), frz = X.$('#rcFrz').value.trim(), ruim = SLOTS.filter(function (s) { return k(s) && !d.cad[k(s)]; })[0];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < d.de || data > d.ate) { X.aviso('A data precisa estar no mês aberto, de ' + R.dataBR(d.de) + ' a ' + R.dataBR(d.ate) + '.', 'erro'); return; }
      if ((rgb && !/^\d{1,4}$/.test(rgb)) || (frz && !/^\d{1,2}$/.test(frz))) { X.aviso('Digite a quantidade só com números.', 'erro'); return; }
      if (ruim) { X.aviso('O código do ' + ROT[ruim] + ' não está no cadastro.', 'erro'); return; }
      b.disabled = true;
      raiz.Api.remSalvarRecolhas([{ id: o ? o.id : '', data: data, mapa: chaveMapa(X.$('#rcMapa').value), cliente: X.$('#rcCli').value.trim(), rgb: rgb, freezer: frz, equipe: SLOTS.map(k).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(','), obs: X.$('#rcObs').value.trim(), origem: o ? o.origem : 'DIGITADA' }])
        .then(function () { X.fecharModal(); X.aviso('Recolha salva.', 'ok'); X.recarregar(); }).catch(function (e) { b.disabled = false; X.falhou(e); });
    });
    if (o) X.$('#rcDel').addEventListener('click', function () {
      if (!this.dataset.sim) { this.dataset.sim = 1; this.textContent = 'Clique de novo para excluir'; return; }
      this.disabled = true; var b = this;
      raiz.Api.remExcluirRecolha(o.id).then(function () { X.fecharModal(); X.aviso('Recolha excluída.', 'ok'); X.recarregar(); }).catch(function (e) { b.disabled = false; X.falhou(e); });
    });
  }

  function formConversa(d, X) {
    var esc = X.esc, r = null, ja = {}; d.recolhas.forEach(function (o) { if (o.chave) ja[o.chave] = 1; });
    X.abrirModal('Importar conversa do WhatsApp',
      '<ul class="conf-regras"><li>No WhatsApp, abra a conversa e use <b>Exportar conversa</b>, sem mídia. Pode escolher aqui o arquivo .txt ou o .zip.</li><li>Entram as mensagens de recolha de <b>' + R.dataBR(d.de) + ' a ' + R.dataBR(d.ate) + '</b>. A mesma mensagem não entra duas vezes.</li><li>O site guarda só os dados da recolha. O texto da conversa e os telefones não são gravados.</li></ul>' +
      '<label class="conf-zona"><input type="file" id="rcArq" accept=".txt,.zip"><span>' + X.icone('subir') + '<b>Clique para escolher</b> a conversa</span></label><div class="campo" style="margin-top:10px"><label for="rcTxt">Ou cole a conversa aqui</label><textarea id="rcTxt" rows="4"></textarea></div><div id="rcPrevia"></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="rcEnviar" disabled>Importar</button>');
    X.$('#modal .modal-caixa').classList.add('larga');
    function marcados() { return X.$$('[data-rc-m]').filter(function (c) { return c.checked; }).map(function (c) { return r.itens[+c.dataset.rcM]; }); }
    function botao() { var n = r ? marcados().length : 0; X.$('#rcEnviar').disabled = !n; X.$('#rcEnviar').textContent = n ? 'Importar ' + n : 'Importar'; }
    function ler(texto) {
      r = lerConversa(texto, { cad: d.cad, mapas: d.porMapa }, d.de, d.ate);
      var rep = r.itens.filter(function (o) { return ja[o.chave]; }).length; r.itens = r.itens.filter(function (o) { return !ja[o.chave]; });
      var ps = preparar(r.itens, d.porMapa, d.equipeDe, d.cad);
      X.$('#rcPrevia').innerHTML = !r.mensagens ? '<p class="conf-erro-txt">Não reconheci mensagens. A conversa precisa ter a data e a hora no começo de cada uma, como o WhatsApp exporta.</p>' :
        '<p class="conf-ajuda">' + X.num(r.mensagens) + ' mensagens lidas, ' + ps.length + ' falam de recolha neste mês' + (rep ? ', ' + rep + ' já estavam no site' : '') + '.' + (r.fora ? ' De outro mês: ' + r.fora + ' (para importar, troque o mês no alto da página).' : '') + ' As desmarcadas parecem só conversa. O que faltar você completa depois, na lista.</p>' +
        (ps.length ? '<div class="tabela-wrap"><table class="lista conf-previa"><tr><th></th><th>Data</th><th>Mapa</th><th>Cliente ou local</th><th class="px-r">RGB</th><th class="px-r">Freezer</th><th>Equipe</th><th>Falta</th><th>Mensagem</th></tr>' + ps.map(function (o, i) {
          return '<tr><td><input type="checkbox" data-rc-m="' + i + '" aria-label="Importar esta"' + (o.boa ? ' checked' : '') + '></td><td>' + R.dataBR(o.data) + '</td><td>' + (esc(o.mapa) || '-') + '</td><td>' + (esc(o.cliente) || '-') + '</td><td class="px-r">' + o.rgb + '</td><td class="px-r">' + o.freezer + '</td><td>' + (equipeTxt(o).map(esc).join('<br>') || '-') + '</td><td>' + (esc(o.falta.join(', ')) || '<span class="px-st ok">Nada</span>') + '</td><td><small>' + esc(o.trecho.slice(0, 160)) + '</small></td></tr>';
        }).join('') + '</table></div>' : '');
      X.$$('[data-rc-m]').forEach(function (c) { c.addEventListener('change', botao); }); botao();
    }
    X.$('#rcArq').addEventListener('change', function () { if (this.files[0]) lerArquivo(this.files[0]).then(ler).catch(X.falhou); });
    X.$('#rcTxt').addEventListener('input', function () { if (this.value.trim()) ler(this.value); });
    X.$('#rcEnviar').addEventListener('click', function () {
      var b = this; b.disabled = true;
      raiz.Api.remSalvarRecolhas(marcados().map(function (o) { return { id: '', data: o.data, mapa: o.mapa, cliente: o.cliente, rgb: o.rgb, freezer: o.freezer, equipe: o.equipe, obs: o.obs, origem: o.origem, chave: o.chave }; }))
        .then(function (x) { X.fecharModal(); X.aviso(x.gravadas + ' recolhas importadas.' + (x.repetidas ? ' ' + x.repetidas + ' já tinham entrado antes.' : ''), 'ok'); X.recarregar(); }).catch(function (e) { b.disabled = false; X.falhou(e); });
    });
  }

  // planilha para os gestores: tudo, o que falta e o total de cada pessoa
  function gerarWorkbook(ExcelJS, d) {
    var wb = new ExcelJS.Workbook(), RS = '"R$" #,##0.00'; wb.creator = 'ROTINA 03.03.03';
    function folha(nome, cab, linhas, larg, moedas) {
      var ws = wb.addWorksheet(nome, { views: [{ state: 'frozen', ySplit: 1 }] });
      ws.addRow(cab).eachCell(function (c) { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF44546A' } }; c.alignment = { vertical: 'middle', wrapText: true }; });
      linhas.forEach(function (l) {
        var row = ws.addRow(l.v); row.alignment = { vertical: 'top', wrapText: true };
        if (l.cor) row.eachCell({ includeEmpty: true }, function (c) { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: l.cor } }; });
      });
      larg.forEach(function (w, i) { ws.getColumn(i + 1).width = w; }); (moedas || []).forEach(function (i) { ws.getColumn(i).numFmt = RS; });
      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cab.length } };
      return ws;
    }
    var CAB = ['DATA', 'MAPA', 'CLIENTE OU LOCAL', 'RGB (CAIXAS)', 'FREEZER', 'MOTORISTA', 'AJUDANTES', 'VALOR DA EQUIPE', 'SITUAÇÃO', 'O QUE FALTA', 'OBSERVAÇÃO', 'ORIGEM'], LARG = [12, 10, 34, 13, 10, 34, 44, 16, 14, 40, 34, 13];
    function linha(o) {
      function de(f) { return o.eq.filter(function (p) { return p.f === f; }).map(pessoaTxt).join('\n'); }
      return { cor: !o.paga ? 'FFFFC7CE' : o.falta.length || o.confira.length ? 'FFFFF2CC' : '', v: [R.dataBR(o.data), o.mapa ? Number(o.mapa) : '', o.cliente, o.rgb, o.freezer, de('MOTORISTA'), de('AJUDANTE'), o.valor, !o.paga ? 'NÃO PAGA' : o.falta.length || o.confira.length ? 'CONFERIR' : 'COMPLETA', o.falta.concat(o.confira).join(', '), o.obs, o.origem] };
    }
    folha('RECOLHAS', CAB, d.recolhas.map(linha), LARG, [8]);
    folha('FALTA INFORMAÇÃO', CAB, d.recolhas.filter(function (o) { return o.falta.length || o.confira.length; }).map(linha), LARG, [8]);
    folha('POR PESSOA', ['FUNÇÃO', 'CÓDIGO', 'NOME', 'RECOLHAS', 'RGB (CAIXAS)', 'VALOR POR CAIXA', 'FREEZERS', 'VALOR POR FREEZER', 'TOTAL'], d.pessoas.filter(function (p) { return p.recolhas.length; }).map(function (p) {
      return { v: [p.funcao, p.cod, p.nome, p.recolhas.length, p.rgb, p.recRgb, p.freezers, p.recFreezer, p.recolha] };
    }), [13, 10, 40, 11, 13, 16, 11, 18, 14], [6, 8, 9]);
    return wb;
  }

  raiz.Recolhas = { preparar: preparar, lerConversa: lerConversa, lerArquivo: lerArquivo, corpo: corpo, gerarWorkbook: gerarWorkbook };
})(typeof window !== 'undefined' ? window : globalThis);
