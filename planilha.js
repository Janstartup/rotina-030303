/* =====================================================================
   REMUNERAÇÃO: arquivos do mês (metas, NPS, avaliações) e a tela no formato da planilha.
   NPS de cada um = NPS das cidades onde atendeu, com peso pelas avaliações dele em cada cidade
   (a mesma conta do ranking). As cidades e os PDVs vêm do Planificador Rating.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras, MESES = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
  function tem(v) { return v !== '' && v != null && !isNaN(Number(v)); }
  function cidadeK(c) { return R.norm(c).slice(0, 20).replace(/Y/g, 'I').trim(); } // o NPS corta em 20 letras e escreve BATAIPORA; a outra base, BATAYPORA
  function partes(s) { return R.norm(s).replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(function (t) { return t && ['DE', 'DA', 'DO', 'DAS', 'DOS', 'E'].indexOf(t) < 0; }); }
  // nome do cadastro x nome abreviado do Power BI ("Adolfo  Silva", "Marco P.", "Nelson Filh")
  function bateNome(cad, curto) {
    var a = partes(cad), b = partes(curto);
    if (!a.length || !b.length || !R.nomesConferem(a[0], b[0])) return false;
    return b.slice(1).every(function (t) { return a.slice(1).some(function (x) { return x.indexOf(t) === 0 || (t.length > 3 && R.nomesConferem(x, t)); }); });
  }
  function maisVezes(o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0] || ''; }

  // ---------- leitura: { tipo: METAS | NPS | AVAL | PLACAS } ou null ----------
  function ler(abas, cabecalho, numero, diaDe) {
    var out = null;
    Object.keys(abas).forEach(function (n) {
      var l = abas[n], h, ps = {}; if (out && out.tipo !== 'METAS') return;
      function metas(campo, col) {
        out = out || { tipo: 'METAS', metas: {} };
        l.slice(h.i + 1).forEach(function (x) { var m = MESES.indexOf(R.norm(x[h.ix.MES])) + 1, v = x[h.ix[col]], q = typeof v === 'number' ? v : numero(String(v == null ? '' : v).replace('%', '')); if (!m || q == null) return; if (campo === 'dev' && typeof v === 'number' && q < 0.5) q = Math.round(q * 1e4) / 100; (out.metas[m] || (out.metas[m] = {}))[campo] = q; });
      }
      if ((h = cabecalho(l, ['MES', 'DEVOLUCAO_PDV']))) metas('dev', 'DEVOLUCAO_PDV');
      if ((h = cabecalho(l, ['MES', 'RATING']))) metas('rat', 'RATING');
      if ((h = cabecalho(l, ['PROBABILIDADE_DE_RECOMENDAR', 'CIDADE']))) {
        out = { tipo: 'NPS', cidades: {}, respostas: 0 };
        l.slice(h.i + 1).forEach(function (x) {
          var k = cidadeK(x[h.ix.CIDADE]), p = R.norm(x[h.ix.PROBABILIDADE_DE_RECOMENDAR]), c; if (!k || !/^(PROMOTOR|NEUTRO|DETRATOR)/.test(p)) return;
          c = out.cidades[k] || (out.cidades[k] = { p: 0, d: 0, r: 0 }); c.r++; out.respostas++; if (p[0] === 'P') c.p++; if (p[0] === 'D') c.d++;
          var per = /^(20\d{2})(\d{2})$/.exec(String(x[h.ix.PERIODO] || '')); if (per) ps[per[1] + '-' + per[2]] = (ps[per[1] + '-' + per[2]] || 0) + 1;
        });
        out.mes = maisVezes(ps);
      } else if ((h = cabecalho(l, ['AVALIACAO', 'CODIGO', 'CIDADE', 'AJUDANTE_1']))) {
        out = { tipo: 'AVAL', linhas: [] };
        l.slice(h.i + 1).forEach(function (x) {
          function v(c) { return h.ix[c] == null ? '' : x[h.ix[c]]; }
          var cid = R.norm(v('CIDADE')), cod = Number(v('CODIGO')) || 0, d = diaDe(v('DATA_AVALIACAO')); if (!cid) return;
          if (d) ps[d.slice(0, 7)] = (ps[d.slice(0, 7)] || 0) + 1;
          out.linhas.push({ sup: Number(v('SUPERVISOR_ROTA')) || 0, cod: cod, nome: v('MOTORISTA'), ajs: [v('AJUDANTE_1'), v('AJUDANTE_2')].filter(function (t) { return R.norm(t); }), cid: cid, pdv: String(v('COD_PDV') || ''), nota: numero(v('AVALIACAO')), mapa: String(v('MAPA') || '').replace(/\D/g, '') });
        });
        out.mes = maisVezes(ps);
      } else if (!out && (h = cabecalho(l, ['PLACA'])) && h.ix.MAPA == null) out = { tipo: 'PLACAS' };
    });
    return out;
  }

  // ---------- NPS e avaliações → indicadores por pessoa ----------
  function npsPorPessoa(aval, nps, colaboradores, regs) {
    var cad = {}, ajs = [], mapas = {}, andou = {}, ps = {}, semPar = {};
    colaboradores.forEach(function (c) { var f = R.norm(c.funcao); cad[f + '|' + Number(c.cod)] = c; if (f === 'AJUDANTE') ajs.push(c); });
    regs.forEach(function (r) { if (r.excluido) return; mapas[String(Number(r.mapa))] = r; ['aj1', 'aj2', 'aj3', 'aj4'].forEach(function (s) { if (r[s + '_cod']) andou[r.mot_cod + '|' + Number(r[s + '_cod'])] = 1; }); });
    function soma(k, x) {
      var p = ps[k] || (ps[k] = {}), c = p[cidadeK(x.cid)] || (p[cidadeK(x.cid)] = { n: 0 });
      c.n++;
    }
    aval.linhas.forEach(function (x) {
      var m = cad['MOTORISTA|' + x.cod]; if (m && bateNome(m.nome, x.nome)) soma('MOTORISTA|' + x.cod, x);
      var r = x.mapa ? mapas[String(Number(x.mapa))] : null;
      x.ajs.forEach(function (n) {
        var l = r ? ['aj1', 'aj2', 'aj3', 'aj4'].map(function (s) { return cad['AJUDANTE|' + Number(r[s + '_cod'])]; }).filter(function (c) { return c && bateNome(c.nome, n); }) : [];
        if (l.length !== 1) l = ajs.filter(function (c) { return bateNome(c.nome, n); });
        if (l.length > 1) { var l1 = l.filter(function (c) { return partes(c.nome)[0] === partes(n)[0]; }); if (l1.length) l = l1; }
        if (l.length > 1) { var l2 = l.filter(function (c) { return andou[x.cod + '|' + Number(c.cod)]; }); if (l2.length) l = l2; }
        if (l.length > 1) { var l3 = l.filter(function (c) { return !/INATIV/.test(R.norm(c.status)); }); if (l3.length) l = l3; }
        if (l.length === 1) soma('AJUDANTE|' + Number(l[0].cod), x); else semPar[R.norm(n)] = (semPar[R.norm(n)] || 0) + 1;
      });
    });
    var lista = Object.keys(ps).map(function (k) {
      var s = 0, t = 0, f = k.split('|'); Object.keys(ps[k]).forEach(function (c) {
        var a = ps[k][c], q = nps.cidades[c], v = q ? (q.p - q.d) / q.r : null; if (q) { s += v * a.n; t += a.n; }
      });
      return { funcao: f[0], cod: Number(f[1]), nome: cad[k].nome, nps: t ? Math.max(0, Math.round(s / t * 1e6) / 1e6) : null };
    });
    return { lista: lista, semPar: semPar };
  }
  // os arquivos escolhidos juntos: junta NPS + avaliações e põe todos no mês certo
  function cruzar(l, comp, colaboradores, regs) {
    function um(t) { return l.filter(function (a) { return a.tipo === t; }).pop(); }
    var n = um('NPS'), a = um('AVAL'), mes = (n && n.mes) || (a && a.mes) || '';
    l.forEach(function (x) { if (x.tipo === 'PLACAS' && !x.info) x.info = 'Não precisa importar: a remuneração não usa as placas.'; });
    if (n && a && n.mes && a.mes && n.mes !== a.mes) n.erro = a.erro = 'O NPS é de ' + R.nomeCompetencia(n.mes) + ' e o Planificador Rating é de ' + R.nomeCompetencia(a.mes) + '. Escolha os dois do mesmo mês.';
    else if (n && a) {
      var r = npsPorPessoa(a, n, colaboradores, regs), sp = Object.keys(r.semPar);
      a.tipo = 'INDICADORES'; a.pessoas = []; a.indicadores = r.lista;
      a.nota = 'NPS de cada um pelas cidades onde atendeu: ' + a.linhas.length + ' avaliações e ' + n.respostas + ' respostas do NPS.' + (sp.length ? ' Ficaram sem dono ' + sp.reduce(function (t, k) { return t + r.semPar[k]; }, 0) + ' avaliações de ajudante, porque o arquivo só traz o nome e ele não está no cadastro ou se repete: ' + sp.join(', ') + '.' : '');
      n.info = 'Usado junto com o Planificador Rating para o NPS de cada um: ' + n.respostas + ' respostas de ' + Object.keys(n.cidades).length + ' cidades.';
    } else if (n) n.erro = 'Escolha junto o Planificador Rating: é ele que diz em quais cidades cada um atendeu.';
    else if (a) a.erro = 'Escolha junto o NPS.xlsx, com as respostas dos clientes de cada cidade.';
    l.forEach(function (x) { if (x.tipo === 'INDICADORES' && !x.mes) x.mes = mes || comp; });
    // o relatório de Dispersão KM só traz valores positivos: quem trabalhou no mês e não está nele fica com 0%, como no ranking
    // trabalhou = tem avaliação no mês; sem os arquivos de rating, quem fez mapa. Freteiro (supervisor 3) não entra
    var aval = {}, fret = {}; if (a && !a.erro) a.linhas.forEach(function (x) { if (x.cod) { aval[x.cod] = 1; if (x.sup === 3) fret[x.cod] = 1; } });
    l.forEach(function (x) { if (x.tipo === 'INDICADORES') (x.indicadores || []).forEach(function (p) { if (p.funcao === 'MOTORISTA' && p.rat > 0) aval[p.cod] = 1; }); });
    l.forEach(function (x) {
      var i = x.tipo === 'INDICADORES' && x.indicadores; if (!i || !i.length || !i.every(function (p) { return p.dis > 0; })) return;
      var tem = {}, novos = {}, pe = R.periodoDaCompetencia(x.mes), cad = {}; colaboradores.forEach(function (c) { if (R.norm(c.funcao) === 'MOTORISTA' && Number(String(c.supervisor || '').replace(/\D/g, '')) !== 3) cad[Number(c.cod)] = c; });
      if (!Object.keys(aval).length) regs.forEach(function (r) { if (!r.excluido && r.data >= pe.de && r.data <= pe.ate) aval[Number(r.mot_cod)] = 1; });
      i.forEach(function (p) { // o Power BI às vezes soma o código (10 vira 20): aí vale o nome
        if (cad[p.cod] && (!p.nome || bateNome(cad[p.cod].nome, p.nome))) tem[p.cod] = 1;
        else Object.keys(cad).forEach(function (c) { if (p.nome && bateNome(cad[c].nome, p.nome)) tem[c] = 1; });
      });
      Object.keys(aval).forEach(function (c) { if (cad[c] && !tem[c] && !fret[c]) novos[c] = cad[c].nome; });
      var ks = Object.keys(novos); if (!ks.length) return;
      ks.forEach(function (c) { i.push({ funcao: 'MOTORISTA', cod: Number(c), nome: novos[c], dis: 0 }); });
      x.nota = ks.length + ' motoristas trabalharam no mês e não estão no arquivo, que só traz valores positivos. Entram com 0%, como no ranking: ' + ks.map(function (c) { return c + ' ' + novos[c].split(' ')[0]; }).join(', ') + '.';
    });
    return mes;
  }

  // =====================================================================
  // TELA NO FORMATO DA PLANILHA
  // =====================================================================
  var G = { f: 'MOTORISTA', ed: {}, comp: '' };
  function br(v, c) { return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c }); }
  function pc(v) { return tem(v) ? br(v * 100, 2) + '%' : ''; }
  function rs(v) { return 'R$ ' + br(v, 2); }
  // [chave, título, cor, texto ou valor, campo que edita]
  function colunas(f) {
    var M = f === 'MOTORISTA', e = 'e'; // e: editável
    return (M ? [] : [['mt', 'MOT', 'az', function (p) { return p.mot || ''; }]]).concat([['cod', 'COD', 'az', function (p) { return p.cod; }], ['nome', 'NOME', 'az', function (p) { return p.nome; }], ['cid', 'CIDADE ATENDIMENTO', 'az', function (p) { return p.cidade; }, e]],
      M ? [['clu', 'CLUSTER DE ATENDIMENTO', 'az', function (p) { return R.norm(p.cluster); }, e]] : [],
      [['fix', 'VALOR POR CX', 'az', function (p) { return br(p.valor, 2); }, e], ['via', 'N° Viagens', 'az', function (p) { return Math.ceil(p.caixas / 320); }], ['cx', 'CxEntreg', 'az', function (p) { return br(p.caixas, 0); }], ['gan', 'Ganho Produtividade', 'az', function (p) { return rs(p.ganho); }],
        ['dev', '% Dev PDV TT', 'am', function (p) { return pc(p.premios.dev); }, M ? e : ''], ['pDev', M ? 'Pontos Atingidos' : 'Incentivo', 'am', function (p) { return br(p.premios.pDev, 2); }],
        ['rat', 'Rating', 'am', function (p) { return tem(p.premios.rat) ? br(p.premios.rat, 2) : ''; }, e], ['pRat', M ? 'Pontos Atingidos' : 'Incentivo', 'am', function (p) { return br(p.premios.pRat, 2); }]],
      M ? [['dis', '% Dispersão', 'am', function (p) { return pc(p.premios.dis); }, e], ['pDis', 'Pontos Atingidos', 'am', function (p) { return br(p.premios.pDis, 2); }]] : [],
      [['nps', '% NPS', 'am', function (p) { return pc(p.premios.nps); }, e], ['pNps', M ? 'Pontos Atingidos' : 'Incentivo', 'am', function (p) { return br(p.premios.pNps, 2); }]],
      M ? [['comb', 'Combustível', 'vd', function (p) { return p.comb ? br(p.comb, 2) : ''; }, e]] : [],
      [['rec', 'Recolhas', 'vd', function (p) { return p.recolha ? rs(p.recolha) : ''; }], ['tot', 'Total Incentivo + Produtividade', 'vd', function (p) { return rs(p.total); }],
        ['ajuste', 'Acréscimo ou desconto', 'vm', function (p) { return p.ajuste ? br(p.ajuste, 2) : ''; }, e], ['justificativa', 'JUSTIFICATIVA', 'vm', function (p) { return p.justificativa; }, e]]);
  }
  var PCT = ['dev', 'dis', 'nps'];
  // põe as edições ainda não salvas em cima dos dados, para a conta sair na hora
  function aplicar(dados) {
    if (!Object.keys(G.ed).length) return dados;
    var d = Object.assign({}, dados);
    ['indicadores', 'pessoas', 'fichas'].forEach(function (n) { d[n] = (dados[n] || []).map(function (x) { return Object.assign({}, x); }); });
    Object.keys(G.ed).forEach(function (k) {
      var e = G.ed[k], f = k.split('|');
      function em(n) { var x = d[n].filter(function (y) { return y.funcao + '|' + y.cod === k; })[0]; if (!x) { x = { funcao: f[0], cod: Number(f[1]) }; d[n].push(x); } return x; }
      Object.keys(e.v).forEach(function (c) { if (c === 'cid') em('fichas').cidade = e.v[c]; else if (c === 'clu') em('pessoas').cluster = e.v[c]; else if (c === 'fix') em('pessoas').fixo = e.v[c]; else em('indicadores')[c] = e.v[c]; });
    });
    return d;
  }
  function lerCampo(c, t) { // devolve o valor, '' para apagar ou null se estiver errado
    t = String(t).trim();
    if (c === 'cid') return t.toUpperCase().slice(0, 60); if (c === 'clu') return t; if (c === 'justificativa') return t.slice(0, 200);
    t = t.replace(/[R$%\s]/g, ''); if (!t) return ''; if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    var v = Number(t); if (isNaN(v)) return null;
    if (c === 'fix') return v > 0 && v <= 5 ? v : null; if (c === 'rat') return v >= 0 && v <= 5 ? v : null; if (c === 'comb') return v >= 0 && v <= 5000 ? v : null; if (c === 'ajuste') return Math.abs(v) <= 5000 ? v : null;
    return v >= (c === 'dis' ? -1000 : 0) && v <= (c === 'dis' ? 1000 : 100) ? Math.round(v * 1e4) / 1e6 : null;
  }
  // t: { d (contas), X (ferramentas), calcular(), bate(texto), recarregar() }
  function grade(el, t) {
    var X = t.X, esc = X.esc, d = t.d, cols = colunas(G.f), m = d.metas[G.f], M = G.f === 'MOTORISTA', n = Object.keys(G.ed).length;
    function lista(d) { return (M ? d.motoristas : d.ajudantes).filter(function (p) { return t.bate(p.cod + ' ' + p.nome + ' ' + p.cidade); }); }
    function txt(c, p) { return String(c[3](p) == null ? '' : c[3](p)); }
    function somas(d) { var l = lista(d); return { cx: br(l.reduce(function (a, p) { return a + p.caixas; }, 0), 0), gan: rs(l.reduce(function (a, p) { return a + p.ganho; }, 0)), rec: rs(l.reduce(function (a, p) { return a + p.recolha; }, 0)), tot: rs(l.reduce(function (a, p) { return a + p.total; }, 0)) }; }
    var BL = { dev: ['DEVOLUÇÃO PDV TT', m.devPremio, br(m.devMeta, 2) + '%'], rat: ['RATING MY DELIVER', m.ratPremio, br(m.ratMeta, 2)], dis: ['DISPERSÃO DE KM', m.disPremio, 'DDOS 10% / INTE 20%'], nps: ['NPS', m.npsPremio, br(m.npsMeta, 0) + '%'] }, topo = '', pula = 0;
    cols.forEach(function (c) { if (pula) { pula = 0; return; } if (BL[c[0]]) { topo += '<th colspan="2" class="pl-bl">' + BL[c[0]][0] + '<small>' + rs(BL[c[0]][1]) + ' · meta ' + BL[c[0]][2] + '</small></th>'; pula = 1; } else topo += '<th></th>'; });
    var s = somas(d);
    el.innerHTML = '<div class="rm-barra pl-topo"><div class="chips"><button class="chip' + (M ? ' ativo' : '') + '" data-pl-f="MOTORISTA">PAINEL DO MOTORISTA</button><button class="chip' + (M ? '' : ' ativo') + '" data-pl-f="AJUDANTE">PAINEL DO AJUDANTE</button></div>' +
      '<div class="acoes"><span id="plN" class="conf-ajuda"></span><button class="btn" id="plDesf">Desfazer</button><button class="btn principal" id="plOk">Salvar alterações</button></div></div>' +
      '<p class="conf-ajuda" style="margin-top:0">Os campos brancos podem ser editados, e a conta muda na hora. As caixas mudam em Caixas por mapa, e as recolhas, na aba Recolhas.' + (M ? '' : ' A devolução do ajudante é a do motorista com quem mais andou.') + '</p>' +
      '<div class="tabela-wrap pl-wrap"><table class="pl"><thead><tr>' + topo + '</tr><tr>' + cols.map(function (c) { return '<th class="pl-' + c[2] + '">' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      lista(d).map(function (p) {
        return '<tr>' + cols.map(function (c) {
          var id = p.chave + '~' + c[0], v = txt(c, p), a = ' data-pl="' + id + '" aria-label="' + esc(c[1] + ' de ' + p.nome) + '"';
          if (!c[4]) return '<td class="pl-c-' + c[0] + '" data-pc="' + id + '">' + esc(v) + '</td>';
          if (c[0] === 'clu') return '<td><select' + a + '>' + ['', 'DOURADOS', 'INTERIOR'].map(function (o) { return '<option' + (v === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></td>';
          return '<td><input' + a + ' class="pl-i-' + c[0] + '" value="' + esc(v) + '"></td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody><tfoot><tr>' + cols.map(function (c) { return '<td data-ps="' + c[0] + '">' + (c[0] === 'nome' ? 'TOTAL' : s[c[0]] || '') + '</td>'; }).join('') + '</tr></tfoot></table></div>';
    function conta() { n = Object.keys(G.ed).length; X.$('#plN').textContent = n ? n + (n === 1 ? ' pessoa com alteração não salva' : ' pessoas com alteração não salva') : ''; X.$('#plOk').disabled = X.$('#plDesf').disabled = !n; }
    conta();
    X.$$('[data-pl-f]').forEach(function (b) { b.addEventListener('click', function () { G.f = b.dataset.plF; t.d = t.calcular(); grade(el, t); }); });
    X.$$('[data-pl]').forEach(function (i) {
      i.addEventListener('change', function () {
        var k = i.dataset.pl.split('~'), v = lerCampo(k[1], i.value), p = d.pessoas.filter(function (x) { return x.chave === k[0]; })[0];
        if (v === null) { i.classList.add('ruim'); X.aviso('Confira este valor: ' + i.value, 'erro'); i.value = txt(cols.filter(function (c) { return c[0] === k[1]; })[0], p); return; }
        i.classList.remove('ruim'); var e = G.ed[k[0]] || (G.ed[k[0]] = { nome: p.nome, v: {} }); e.v[k[1]] = v; i.classList.add('mudou');
        d = t.d = t.calcular(); s = somas(d); conta();
        lista(d).forEach(function (p) { cols.forEach(function (c) { var id = p.chave + '~' + c[0], x = el.querySelector((c[4] ? '[data-pl="' : '[data-pc="') + id + '"]'); if (x) { if (c[4]) x.value = txt(c, p); else x.textContent = txt(c, p); } }); });
        Object.keys(s).forEach(function (c) { el.querySelector('[data-ps="' + c + '"]').textContent = s[c]; });
      });
    });
    X.$('#plDesf').addEventListener('click', function () { G.ed = {}; t.d = t.calcular(); grade(el, t); });
    X.$('#plOk').addEventListener('click', function () {
      var b = this, itens = Object.keys(G.ed).map(function (k) {
        var e = G.ed[k], f = k.split('|'), o = { funcao: f[0], cod: Number(f[1]), nome: e.nome }, ind = {};
        Object.keys(e.v).forEach(function (c) { if (c === 'cid') o.cidade = e.v[c]; else if (c === 'clu') o.cluster = e.v[c]; else if (c === 'fix') o.fixo = e.v[c]; else ind[c] = e.v[c]; });
        if (Object.keys(ind).length) o.indicadores = ind; return o;
      });
      b.disabled = true; b.textContent = 'Salvando…';
      raiz.Api.remSalvarPlanilha(d.comp, itens).then(function () { G.ed = {}; X.aviso('Planilha salva.', 'ok'); t.recarregar(); }).catch(function (e) { b.disabled = false; b.textContent = 'Salvar alterações'; X.falhou(e); });
    });
  }
  function dados(x, comp) { if (G.comp !== comp) { G.comp = comp; G.ed = {}; } return aplicar(x); }
  raiz.RemPlanilha = { ler: ler, cruzar: cruzar, bateNome: bateNome, grade: grade, dados: dados, cidadeK: cidadeK, npsPorPessoa: npsPorPessoa };
})(typeof window !== 'undefined' ? window : globalThis);
