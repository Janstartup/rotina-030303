/* =====================================================================
   CONSULTA INDIVIDUAL — contas, imagem (paisagem) e folha A4 (retrato)
   dos mapas de um só colaborador. Sem PROMAX e sem mapas ocultos na
   imagem e na folha, porque elas são entregues ao colaborador.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras;
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  // posição da pessoa na linha (mot, mot2, aj1…) ou ''; pes: { cod, nome, funcao }
  function posicao(r, pes) {
    var eu = { cod: pes.cod, nome: pes.nome, slot: pes.funcao === 'MOTORISTA' ? 'mot' : 'aj1' };
    var p = R.equipe(r).filter(function (x) { return R.mesmaPessoa(x, eu); })[0];
    return p ? p.slot : '';
  }
  function funcaoDe(slot) { return slot === 'pux' ? 'Puxador' : slot.indexOf('mot') === 0 ? 'Motorista' : 'Ajudante'; }
  function rotulo(pes) { return { MOTORISTA: 'Motorista', PUXADOR: 'Puxador' }[pes.funcao] || 'Ajudante'; }
  // puxador: a lista é de viagens, não de mapas trabalhados
  function itens(d, n) { return d.pes.funcao === 'PUXADOR' ? (n === 1 ? 'viagem' : 'viagens') : n === 1 ? 'mapa' : 'mapas'; }
  function diasTxt(d) { return d.pes.funcao === 'PUXADOR' ? (d.dias === 1 ? 'dia' : 'dias') : d.dias === 1 ? 'dia trabalhado' : 'dias trabalhados'; }
  function oQue(d) { return d.pes.funcao === 'PUXADOR' ? 'Viagens' : 'Mapas'; }
  function mapasDe(regs, pes) {
    return regs.filter(function (r) { return !r.excluido; }).map(function (r) { return { r: r, slot: posicao(r, pes) }; })
      .filter(function (x) { return x.slot; })
      .sort(function (a, b) { return a.r.data < b.r.data ? -1 : a.r.data > b.r.data ? 1 : String(a.r.mapa) < String(b.r.mapa) ? -1 : 1; });
  }
  function contar(lista, chave) {
    var c = {}; lista.forEach(function (x) { var k = chave(x); if (k) c[k] = (c[k] || 0) + 1; });
    return Object.keys(c).map(function (k) { return { nome: k, n: c[k] }; }).sort(function (a, b) { return b.n - a.n || (a.nome < b.nome ? -1 : 1); });
  }
  function resumo(mapas, regs, pes) {
    var dias = {}, gente = {}, total = 0, papel = pes.funcao === 'MOTORISTA' ? 'mot' : 'aj', colegas = [];
    mapas.forEach(function (x) {
      dias[x.r.data] = (dias[x.r.data] || 0) + 1;
      R.equipe(x.r).forEach(function (p) { if (p.slot !== x.slot && p.nome) colegas.push(p.nome); });
    });
    // média de mapas de quem trabalhou na mesma função no período
    regs.forEach(function (r) {
      if (r.excluido) return;
      R.equipe(r).forEach(function (p) { if (p.cod != null && p.slot.indexOf(papel) === 0) { gente[p.cod] = 1; total++; } });
    });
    var nd = Object.keys(dias).length, ng = Object.keys(gente).length;
    return { mapas: mapas.length, dias: nd, porDia: nd ? mapas.length / nd : 0, diasComMais: Object.keys(dias).filter(function (d) { return dias[d] > 1; }).length,
      media: ng ? total / ng : 0, colegas: contar(colegas, function (n) { return n; }).slice(0, 3), placas: contar(mapas, function (x) { return x.r.placa; }).slice(0, 3) };
  }
  // com quem a pessoa saiu e quantas vezes (1 vez = 1 mapa): { mot: quem dirigiu, aj: o resto da equipe }
  function parceiros(mapas) {
    var g = { mot: {}, aj: {} };
    mapas.forEach(function (x) {
      R.equipe(x.r).forEach(function (p) {
        if (p.slot === x.slot || (p.cod == null && !p.nome)) return;
        var onde = g[p.slot === 'mot' ? 'mot' : 'aj'], k = (p.slot.indexOf('mot') === 0 ? 'M' : 'A') + '|' + (p.cod != null ? p.cod : R.norm(p.nome));
        var o = onde[k] = onde[k] || { cod: p.cod, nome: '', mot2: p.slot === 'mot2', regs: [], dias: {} };
        o.nome = p.nome || o.nome; if (o.regs.indexOf(x.r) < 0) o.regs.push(x.r); o.dias[x.r.data] = 1;
      });
    });
    function lista(o) {
      return Object.keys(o).map(function (k) { var p = o[k]; p.n = p.regs.length; p.dias = Object.keys(p.dias).length; return p; })
        .sort(function (a, b) { return b.n - a.n || (a.nome < b.nome ? -1 : 1); });
    }
    return { mot: lista(g.mot), aj: lista(g.aj) };
  }
  // quem foi junto: motorista(s) primeiro, sem a própria pessoa
  function equipeTxt(x) {
    var m = [], a = [];
    R.equipe(x.r).forEach(function (p) {
      if (p.slot === x.slot) return;
      var t = (p.nome || '—') + (p.cod != null ? ' (' + p.cod + ')' : '');
      (p.slot.indexOf('mot') === 0 ? m : a).push(t);
    });
    return { mot: m, aj: a };
  }

  // cidade que a pessoa atende, pelo Xadrez dos meses do período; mês sem Xadrez dela usa o último anterior
  function cidades(xadrez, pes, de, ate) {
    var porMes = {}, out = [];
    (xadrez || []).forEach(function (x) {
      if (!x.cidade || x.mes > String(ate).slice(0, 7)) return;
      var linha = {}; ['mot', 'aj1', 'aj2', 'aj3'].forEach(function (k) { linha[k + '_cod'] = x[k + '_cod'] === '' ? null : x[k + '_cod']; linha[k + '_nome'] = x[k + '_nome']; });
      if (posicao(linha, pes)) (porMes[x.mes] = porMes[x.mes] || []).push(x.cidade);
    });
    var todos = Object.keys(porMes).sort(), ms = todos.filter(function (m) { return m >= String(de).slice(0, 7); });
    (ms.length ? ms : todos.slice(-1)).forEach(function (m) { porMes[m].forEach(function (c) { if (out.indexOf(c) < 0) out.push(c); }); });
    return out;
  }
  // "VICENTINA / VILAS" da matriz são duas cidades; DOURADOR é erro de digitação de DOURADOS na matriz
  function partesCidade(c) {
    return R.norm(c).split(/\s*[\/,]\s*/).map(function (x) { return x === 'DOURADOR' ? 'DOURADOS' : x; }).filter(function (x, i, l) { return /[A-Z]{3}/.test(x) && l.indexOf(x) === i; });
  }
  function rotCidade(l) { return l.length > 1 ? 'Cidades que atende' : 'Cidade que atende'; }

  // d: { titulo, pes, de, ate, mapas, correcao, cidades }
  function imagem(d) {
    var F = '"Segoe UI", Roboto, Arial, sans-serif', n = d.mapas.length, cols = n <= 12 ? 1 : n <= 44 ? 2 : Math.max(3, Math.ceil(n / 30));
    var pad = 24, larg = cols === 1 ? 1232 : 690, W = pad * 2 + larg * cols + 20 * (cols - 1), lin = Math.ceil(n / cols), alt = 46, cid = d.cidades || [], extra = cid.length ? 23 : 0, topo = 104 + extra, cab = 32;
    var H = Math.max(topo + cab + lin * alt + 50, Math.round(W * 0.5)); // sempre mais larga do que alta
    if (H > W * 0.9) W = Math.round(H / 0.9);
    var cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W * 2; cv.height = H * 2; g.scale(2, 2);
    function txt(t, x, y, fonte, cor, max) {
      g.font = fonte + ' ' + F; g.fillStyle = cor; t = String(t);
      if (max && g.measureText(t).width > max) { while (t.length > 3 && g.measureText(t + '…').width > max) t = t.slice(0, -1); t += '…'; }
      g.fillText(t, x, y);
    }
    var rt = rotulo(d.pes);
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#0f6b31'; g.fillRect(0, 0, W, topo);
    txt(d.pes.nome, pad, 42, '800 27px', '#fff', W - 330);
    txt(rt + ' · código ' + d.pes.cod, pad, 68, '600 16px', '#fff');
    if (extra) txt(rotCidade(cid) + ': ' + cid.join(', '), pad, 91, '800 16px', '#fff', W - 330);
    txt(oQue(d) + (d.soCidade ? ' em ' + d.soCidade : '') + ' de ' + R.dataBR(d.de) + ' a ' + R.dataBR(d.ate), pad, 91 + extra, '600 16px', '#fff');
    g.textAlign = 'right';
    txt(n + ' ' + itens(d, n), W - pad, 48, '800 30px', '#fff');
    txt(d.dias + ' ' + diasTxt(d), W - pad, 74, '600 16px', '#fff');
    g.textAlign = 'left';
    for (var c = 0; c < cols; c++) {
      var x0 = pad + c * (larg + 20);
      g.fillStyle = '#e9f6ee'; g.fillRect(x0, topo + 8, larg, cab - 8);
      [['DATA', 8], ['MAPA', 104], ['PLACA', 184], [d.pes.funcao === 'PUXADOR' ? 'MOTORISTA DA ENTREGA' : 'EQUIPE', 282]].forEach(function (t) { txt(t[0], x0 + t[1], topo + 25, '800 12px', '#0f6b31'); });
    }
    d.mapas.forEach(function (x, i) {
      var x0 = pad + Math.floor(i / lin) * (larg + 20), y = topo + cab + (i % lin) * alt, e = equipeTxt(x), max = larg - 290;
      if (i % 2) { g.fillStyle = '#f5f8fa'; g.fillRect(x0, y, larg, alt); }
      var cd = x.slot !== 'pux' && x.cidade, y1 = y + (cd ? 19 : 27); // cidade do mapa embaixo de data, mapa e placa
      txt(R.dataBR(x.r.data), x0 + 8, y1, '600 14px', '#111827'); txt(x.r.mapa || '—', x0 + 104, y1, '800 15px', '#111827'); txt(x.r.placa || '—', x0 + 184, y1, '600 14px', '#111827');
      if (cd) txt(cd, x0 + 8, y + 37, '600 12px', '#0f6b31', 266);
      var l1 = e.mot.length ? 'Mot.: ' + e.mot.join(', ') : e.aj.length ? 'Aj.: ' + e.aj.join(', ') : 'sozinho(a) no mapa', l2 = e.mot.length && e.aj.length ? 'Aj.: ' + e.aj.join(', ') : '';
      // com 2 ou mais ajudantes na mesma linha, encurta os nomes para caber
      if (e.mot.length && e.aj.length > 1) l2 = 'Aj.: ' + e.aj.map(function (t) { var c = / \(\d+\)$/.exec(t); return R.primeirosNomes(c ? t.slice(0, c.index) : t, 2) + (c ? c[0] : ''); }).join(', ');
      // na linha em que a pessoa é o motorista e tem 2 ajudantes, usa uma linha para cada
      if (!e.mot.length && e.aj.length > 1) { l1 = 'Aj.: ' + e.aj[0]; l2 = 'Aj.: ' + e.aj.slice(1).join(', '); }
      if (funcaoDe(x.slot) !== rt) l1 = 'Como ' + funcaoDe(x.slot).toLowerCase() + ' · ' + l1;
      if (x.slot === 'pux') { l1 = e.mot.join(', ') || '—'; l2 = x.cidade || ''; }
      txt(l1, x0 + 282, y + (l2 ? 19 : 27), '500 13px', '#1f2937', max); if (l2) txt(l2, x0 + 282, y + 37, '500 13px', '#4b5563', max);
    });
    txt(d.titulo + ' · gerado em ' + R.dataBR(R.hojeISO()) + (d.correcao ? ' · Correções até ' + R.dataBR(d.correcao) + ' no chat Central de Mapas.' : ''), pad, H - 18, '500 13px', '#4b5563');
    return cv;
  }

  // página HTML completa, em A4 retrato, para ver na tela, imprimir ou salvar em PDF
  function folha(d) {
    var rt = rotulo(d.pes);
    var linhas = d.mapas.map(function (x, i) {
      var e = equipeTxt(x), t = [];
      if (funcaoDe(x.slot) !== rt) t.push('<b>Como ' + funcaoDe(x.slot).toLowerCase() + '</b>');
      if (x.cidade) t.push('Cidade: ' + esc(x.cidade));
      if (e.mot.length) t.push('Motorista: ' + esc(e.mot.join(', ')));
      if (e.aj.length) t.push('Ajudante' + (e.aj.length > 1 ? 's' : '') + ': ' + esc(e.aj.join(', ')));
      return '<tr><td class="n">' + (i + 1) + '</td><td>' + R.dataBR(x.r.data) + '</td><td><b>' + esc(x.r.mapa || '—') + '</b></td><td>' + esc(x.r.placa || '—') + '</td><td class="eq">' + (t.join('<br>') || '—') + '</td></tr>';
    }).join('');
    return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>' + esc(oQue(d) + ' ' + d.pes.cod + ' ' + d.pes.nome) + '</title><style>' +
      '@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font:11pt "Segoe UI",Roboto,Arial,sans-serif;color:#111;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '@media screen{html{background:#d9dee5}body{width:210mm;min-height:297mm;margin:16px auto;padding:12mm;background:#fff}}' +
      'h1{font-size:17pt;margin:0 0 2pt}header{border-bottom:2.5pt solid #0f6b31;padding-bottom:8pt;margin-bottom:10pt}header p{margin:1pt 0}.sis{color:#0f6b31;font-weight:700;font-size:10pt}' +
      '.tot{margin:0 0 9pt}table{width:100%;border-collapse:collapse}thead{display:table-header-group}th{background:#e9f6ee;color:#0f4f26;text-align:left;font-size:9.5pt}' +
      'th,td{border:.6pt solid #b8c2cc;padding:4pt 6pt;vertical-align:top}td{white-space:nowrap}td.eq{white-space:normal;font-size:9.5pt;width:58%}td.n{color:#555;text-align:right}tr{break-inside:avoid}footer{margin-top:10pt;font-size:9.5pt;color:#444}' +
      '</style></head><body><header><p class="sis">' + esc(d.titulo) + '</p><h1>' + esc(d.pes.nome) + '</h1><p>' + rt + ' · código <b>' + esc(d.pes.cod) + '</b></p>' + (d.cidades && d.cidades.length ? '<p>' + rotCidade(d.cidades) + ': <b>' + esc(d.cidades.join(', ')) + '</b></p>' : '') + '<p>' + oQue(d) + (d.soCidade ? ' em <b>' + esc(d.soCidade) + '</b>' : '') + ' de <b>' + R.dataBR(d.de) + '</b> a <b>' + R.dataBR(d.ate) + '</b></p></header>' +
      '<p class="tot"><b>' + d.mapas.length + '</b> ' + itens(d, d.mapas.length) + ' em <b>' + d.dias + '</b> ' + diasTxt(d) + '</p>' +
      '<table><thead><tr><th></th><th>Data</th><th>Mapa</th><th>Placa</th><th>' + (d.pes.funcao === 'PUXADOR' ? 'Motorista da entrega' : 'Equipe') + '</th></tr></thead><tbody>' + linhas + '</tbody></table>' +
      '<footer>Gerado em ' + R.dataBR(R.hojeISO()) + '.' + (d.correcao ? ' Pedidos de correção destes mapas: até ' + R.dataBR(d.correcao) + ', pelo chat Central de Mapas.' : '') + '</footer></body></html>';
  }
  raiz.Individual = { partesCidade: partesCidade, cidades: cidades, rotCidade: rotCidade, parceiros: parceiros, mapasDe: mapasDe, resumo: resumo, equipeTxt: equipeTxt, funcaoDe: funcaoDe, imagem: imagem, folha: folha };
})(typeof window !== 'undefined' ? window : globalThis);
