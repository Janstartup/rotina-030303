/* =====================================================================
   MATRIZ POR IMAGEM — lê a foto/print da "Matriz de carregamento".
   A leitura roda no próprio navegador (Tesseract.js); a imagem não é
   enviada para nenhum serviço. O que sai daqui passa pela tela de
   conferência antes de importar.

   1. acha a faixa escura do cabeçalho e as linhas que separam as colunas
   2. lê só as colunas que o site usa, uma de cada vez
   3. corrige placa e motorista com o 03.11.20 e o cadastro, e marca as dúvidas
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras, CF = raiz.Conferencia;
  var CDN = 'https://cdn.jsdelivr.net/npm/';
  var TESS = { lib: CDN + 'tesseract.js@7.0.0/dist/tesseract.min.js', worker: CDN + 'tesseract.js@7.0.0/dist/worker.min.js',
    core: CDN + 'tesseract.js-core@7.0.0', lang: CDN + '@tesseract.js-data/por@1.0.0/4.0.0_best_int' };
  var CAB = ['ORDEM', 'MOTORISTA', 'DATA', 'MAPA', 'CARRO', 'CIDADE', 'FROTA'];
  var PEQUENA = 'A imagem está pequena ou borrada, e a leitura sairia errada. Envie o arquivo original (no WhatsApp, mande como documento ou em HD) ou use o CSV.';
  var NUMEROS = '0123456789', LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  function ehImagem(arq) { return /^image\//.test(arq.type || '') || /\.(jpe?g|png|webp|bmp)$/i.test(arq.name || ''); }

  // ---------- leitor (carregado só quando alguém escolhe uma imagem) ----------
  var pLib = null, pWorker = null;
  function carregarLib() {
    if (raiz.Tesseract) return Promise.resolve();
    if (!pLib) pLib = new Promise(function (ok, erro) {
      var s = document.createElement('script'); s.src = TESS.lib; s.onload = ok;
      s.onerror = function () { pLib = null; erro(new Error('Não consegui carregar o leitor de imagem. Confira a internet e tente de novo.')); };
      document.head.appendChild(s);
    });
    return pLib;
  }
  function leitor() {
    if (!pWorker) pWorker = carregarLib().then(function () {
      return raiz.Tesseract.createWorker('por', 1, { workerPath: TESS.worker, corePath: TESS.core, langPath: TESS.lang, gzip: true });
    }).catch(function (e) { pWorker = null; throw e instanceof Error ? e : new Error('Não consegui abrir o leitor de imagem.'); });
    return pWorker;
  }

  // ---------- imagem ----------
  function abrir(arq) {
    return new Promise(function (ok, erro) {
      var url = URL.createObjectURL(arq), im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); ok(im); };
      im.onerror = function () { URL.revokeObjectURL(url); erro(new Error('Não consegui abrir a imagem ' + arq.name + '.')); };
      im.src = url;
    });
  }
  function cinza(im) {
    var c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    var x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
    var d = x.getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height);
    for (var i = 0; i < g.length; i++) g[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000;
    return { c: c, g: g, w: c.width, h: c.height };
  }
  // faixa escura larga = cabeçalho; dentro dela, os riscos claros de cima a baixo separam as colunas
  function acharTabela(p) {
    var y, x, faixas = [], ini = -1;
    for (y = 0; y <= p.h; y++) {
      var esc = 0;
      if (y < p.h) for (x = 0; x < p.w; x += 2) if (p.g[y * p.w + x] < 90) esc++;
      var ok = esc > p.w / 2 * 0.6;
      if (ok && ini < 0) ini = y;
      if (!ok && ini >= 0) { if (y - ini >= 12) faixas.push([ini, y]); ini = -1; }
    }
    if (!faixas.length) return null;
    var t = faixas[0][0], b = faixas[0][1], claros = [], alt = b - t;
    for (x = 0; x < p.w; x++) {
      var n = 0, tot = 0;
      for (y = t + 2; y < b - 2; y++) { tot++; if (p.g[y * p.w + x] > 75) n++; }
      claros.push(n / tot > 0.9);
    }
    var cortes = [], i0 = -1;
    for (x = 0; x <= p.w; x++) {
      if (claros[x]) { if (i0 < 0) i0 = x; } else if (i0 >= 0) { cortes.push([i0, x]); i0 = -1; }
    }
    var cols = [], ant = claros[0] ? null : 0;
    cortes.forEach(function (c) { if (ant != null && c[0] - ant > alt * 0.8) cols.push([ant, c[0]]); ant = c[1]; });
    if (ant != null && p.w - ant > alt * 0.8) cols.push([ant, p.w]);
    return { topo: t, base: b, cols: cols, escala: Math.min(4, Math.max(1, 78 / alt)) };
  }
  // recorta, amplia e deixa só o texto (preto no branco)
  function recorte(p, x0, y0, x1, y1, escala, inverter) {
    var c = document.createElement('canvas'), m = 12;
    c.width = Math.round((x1 - x0) * escala) + m * 2; c.height = Math.round((y1 - y0) * escala) + m * 2;
    var x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = inverter ? '#000' : '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(p.c, x0, y0, x1 - x0, y1 - y0, m, m, c.width - m * 2, c.height - m * 2);
    var im = x.getImageData(0, 0, c.width, c.height), d = im.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
      if (inverter) v = 255 - v;
      v = Math.max(0, Math.min(255, (v - 50) * 255 / 110));
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c;
  }
  function lerRecorte(w, canvas, modo, letras) {
    return w.setParameters({ tessedit_pageseg_mode: modo, tessedit_char_whitelist: letras || '' })
      .then(function () { return w.recognize(canvas, {}, { text: true, blocks: true }); })
      .then(function (r) {
        var ls = [];
        (r.data.blocks || []).forEach(function (b) { b.paragraphs.forEach(function (q) { q.lines.forEach(function (l) {
          ls.push({ t: l.text.replace(/\s+/g, ' ').trim(), y: (l.bbox.y0 + l.bbox.y1) / 2, conf: l.confidence });
        }); }); });
        return { texto: r.data.text, linhas: ls.filter(function (l) { return l.t; }) };
      });
  }

  // ---------- correções (sem tela, sem imagem) ----------
  var P_NUM = { O: '0', Q: '0', D: '0', I: '1', L: '1', J: '3', Z: '2', S: '5', B: '8', A: '4', G: '6', T: '7' };
  var P_LET = { '0': 'O', '1': 'I', '2': 'Z', '4': 'A', '5': 'S', '6': 'G', '8': 'B', '3': 'J', '7': 'T' };
  function distancia(a, b) {
    var l = [], i, j; for (j = 0; j <= b.length; j++) l[j] = j;
    for (i = 1; i <= a.length; i++) { var ant = l[0]; l[0] = i; for (j = 1; j <= b.length; j++) { var t = l[j]; l[j] = Math.min(l[j] + 1, l[j - 1] + 1, ant + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = t; } }
    return l[b.length];
  }
  // → { placa, duv }: sem dúvida só quando a placa lida existe nas bases ou é a do mapa no 03.11.20
  function corrigirPlaca(lida, doMapa, conhecidas) {
    var s = R.norm(lida).replace(/[^A-Z0-9]/g, ''), o = s;
    if (!s) return { placa: doMapa || '', duv: 'Não consegui ler a placa' };
    if (s.length === 7) s = s.split('').map(function (c, i) { return i < 3 ? (P_LET[c] || c) : i === 4 ? c : (P_NUM[c] || c); }).join('');
    var k = conhecidas[o] ? o : conhecidas[s] ? s : '';
    if (doMapa) {
      if (k && k !== doMapa) return { placa: k, duv: 'Na 03.11.20 a placa deste mapa é ' + doMapa };
      if (distancia(s, doMapa) <= 3) return { placa: doMapa, duv: '' };
      return { placa: s, duv: 'Na 03.11.20 a placa deste mapa é ' + doMapa };
    }
    if (k) return { placa: k, duv: '' };
    var perto = Object.keys(conhecidas).map(function (x) { return [distancia(s, x), x]; }).sort(function (a, b) { return a[0] - b[0]; });
    if (perto.length && perto[0][0] <= 2 && (!perto[1] || perto[1][0] > perto[0][0])) return { placa: perto[0][1], duv: 'Li ' + o + ' e troquei pela placa conhecida mais parecida' };
    return { placa: s, duv: 'Não achei essa placa nas bases' };
  }
  function soLetras(s) { return R.norm(s).replace(/[^A-Z]/g, ''); }
  // o nome costuma vir cortado na imagem: completa pelo cadastro
  function corrigirNome(lido, nomes) {
    var s = soLetras(lido); if (s.length < 8) return { nome: R.norm(lido), certo: false };
    var c = nomes.map(function (n) { var k = soLetras(n).slice(0, s.length); return [distancia(s, k) / s.length, n]; }).sort(function (a, b) { return a[0] - b[0]; });
    if (c.length && c[0][0] <= 0.2 && (!c[1] || c[1][0] - c[0][0] > 0.05)) return { nome: c[0][1], certo: true };
    return { nome: R.norm(lido).replace(/[^A-Z0-9 .\/-]/g, '').replace(/\s+/g, ' ').trim(), certo: false };
  }
  function dataDoTitulo(txt) { var m = /(\d{2})\s*\/\s*(\d{2})\s*\/\s*(\d{4})/.exec(txt || ''); return m ? CF.dataISO(m[1] + '/' + m[2] + '/' + m[3]) : ''; }
  function dataDoNome(nome, hoje) {
    var m = /(\d{4})-(\d{2})-(\d{2})/.exec(nome); if (m) return m[0];
    m = /(\d{2})[.\-_](\d{2})[.\-_](\d{4})/.exec(nome); if (m) return m[3] + '-' + m[2] + '-' + m[1];
    m = /dia\s*(\d{1,2})(?!\d)/i.exec(nome); if (!m) return '';
    var d = new Date(hoje.getFullYear(), hoje.getMonth(), Number(m[1]));
    if (d - hoje > 7 * 864e5) d = new Date(hoje.getFullYear(), hoje.getMonth() - 1, Number(m[1])); // "dia 28" no começo do mês
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  // ctx: { mapas: {mapa: {data, placa, frota}}, dias: {data: 1}, placas: {placa: 1}, motoristas: [nomes] }
  function montar(col, passo, titulo, nomeArq, ctx, hoje) {
    var ys = [];
    ['MAPA', 'CARRO', 'MOTORISTA'].forEach(function (k) {
      (col[k] || []).forEach(function (l) { if (!ys.some(function (y) { return Math.abs(y - l.y) < passo * 0.45; })) ys.push(l.y); });
    });
    ys.sort(function (a, b) { return a - b; });
    function pega(k, y) { return (col[k] || []).filter(function (l) { return Math.abs(l.y - y) < passo * 0.45; }).map(function (l) { return l.t; }).join(' ').trim(); }
    var linhas = [];
    var data = dataDoTitulo(titulo), origem = data ? 'título' : '';
    if (!data) {
      var n = {}; (col.MAPA || []).forEach(function (l) { var b = ctx.mapas[l.t.replace(/\D/g, '')]; if (b && b.data) n[b.data] = (n[b.data] || 0) + 1; });
      data = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0] || ''; origem = data ? '03.11.20' : '';
    }
    if (!data) { data = dataDoNome(nomeArq, hoje); origem = data ? 'nome do arquivo' : ''; }
    var cobre = !!(data && ctx.dias[data]); // a 03.11.20 tem este dia?
    ys.forEach(function (y) {
      var o = { mapa: pega('MAPA', y).replace(/\D/g, ''), duv: {} }, carro = pega('CARRO', y), mot = pega('MOTORISTA', y);
      var b = ctx.mapas[o.mapa], pl = corrigirPlaca(carro, b && b.placa, ctx.placas), fr = soLetras(pega('FROTA', y));
      if (!o.mapa && !/[A-Z]{3}/.test(R.norm(carro))) return; // rodapé, linha vazia
      if (!o.mapa && /MOTORISTA PADRAO/.test(R.norm(mot))) return; // veículo sem mapa
      o.placa = pl.placa; o.cidade = R.norm(pega('CIDADE', y)); o.ordem = R.norm(pega('ORDEM', y));
      o.frota = /SP|OT$/.test(fr) ? 'SPOT' : /^F/.test(fr) ? 'FF' : b && b.frota ? (CF.foraDaRotina('', b.frota) ? 'SPOT' : 'FF') : '';
      var nm = corrigirNome(mot, o.frota === 'SPOT' ? [] : ctx.motoristas); // spot não está no cadastro
      o.motorista = nm.nome;
      if (o.mapa.length !== 6) o.duv.mapa = 'O mapa precisa ter 6 números';
      else if (!b && cobre) o.duv.mapa = 'Não está na 03.11.20';
      if (pl.duv && o.frota !== 'SPOT') o.duv.placa = pl.duv;
      if (!o.frota) o.duv.frota = 'Não consegui ler a frota';
      if (o.frota !== 'SPOT' && !nm.certo) o.duv.motorista = 'Não achei no cadastro de motoristas';
      linhas.push(o);
    });
    // os mapas do dia são quase seguidos: número longe dos outros é erro de leitura
    var ns = linhas.map(function (o) { return Number(o.mapa); }).filter(function (n) { return n > 99999 && n < 1e6; }).sort(function (a, b) { return a - b; }), meio = ns[Math.floor(ns.length / 2)];
    linhas.forEach(function (o) { if (!o.duv.mapa && Math.abs(Number(o.mapa) - meio) > 2000) o.duv.mapa = 'Número longe dos outros mapas do dia'; });
    var ruins = linhas.filter(function (o) { return !/^\d{6}$/.test(o.mapa) || Math.abs(Number(o.mapa) - meio) > 2000; }).length;
    var vistos = {}; linhas.forEach(function (o) { if (o.mapa) { if (vistos[o.mapa]) o.duv.mapa = 'Mapa repetido'; vistos[o.mapa] = 1; } });
    return { linhas: linhas, data: data, origemData: origem, cobre: cobre, ruins: ruins };
  }

  // arquivo → entrada no mesmo formato de Conferencia.prepararArquivo, com .imagem para conferir na tela
  function preparar(arq, ctx, andamento) {
    andamento = andamento || function () {};
    var p, t, w;
    function falha(msg) { return [{ arquivo: arq.name, tipo: '', cab: [], linhas: [], erro: msg }]; }
    return abrir(arq).then(function (im) {
      p = cinza(im); t = acharTabela(p);
      if (!t || t.cols.length < 5) return falha('Não achei a tabela da matriz nesta imagem. Envie o print inteiro, com o cabeçalho escuro (ORDEM, MOTORISTA, DATA, MAPA…).');
      andamento('Abrindo o leitor…');
      return leitor().then(function (x) {
        w = x; var nomes = [];
        // cabeçalho, uma célula por vez
        return t.cols.reduce(function (pr, c) {
          return pr.then(function () { return lerRecorte(w, recorte(p, c[0], t.topo + 1, c[1], t.base - 1, t.escala, true), '7'); })
            .then(function (r) { nomes.push(R.norm(r.texto).replace(/[^A-Z0-9]/g, '')); });
        }, Promise.resolve()).then(function () {
          var pos = {}; CAB.forEach(function (k) {
            var d = nomes.map(function (n, i) { return [distancia(n, k), i]; }).sort(function (a, b) { return a[0] - b[0]; })[0];
            if (d && d[0] <= 1) pos[k] = t.cols[d[1]];
          });
          if (!pos.MAPA || !pos.CARRO) return falha((t.base - t.topo) < 22 ? PEQUENA : 'Não achei as colunas MAPA e CARRO nesta imagem. Hoje o site lê imagem só da matriz de carregamento.');
          var col = {}, titulo = '', ks = CAB.filter(function (k) { return pos[k] && k !== 'DATA'; });
          var pt = t.topo > 20 ? lerRecorte(w, recorte(p, Math.round(p.w * 0.45), 0, p.w, t.topo - 2, t.escala, false), '6').then(function (r) { titulo = r.texto; }) : Promise.resolve();
          return ks.reduce(function (pr, k, i) {
            return pr.then(function () {
              andamento('Lendo ' + k.toLowerCase() + ' (' + (i + 1) + ' de ' + ks.length + ')…');
              var so = k === 'MAPA' ? NUMEROS : k === 'CARRO' ? LETRAS + NUMEROS : k === 'FROTA' ? 'FSPOT' : '';
              return lerRecorte(w, recorte(p, pos[k][0] + 2, t.base + 1, pos[k][1] - 2, p.h, t.escala, false), '6', so).then(function (r) { col[k] = r.linhas; });
            });
          }, pt).then(function () {
            // o rodapé (totais) fica fora: vale até o último mapa lido, com folga de uma linha
            var alt = (t.base - t.topo) * t.escala, ym = col.MAPA.filter(function (l) { return /\d{5,6}/.test(l.t); }).map(function (l) { return l.y; });
            if (!ym.length) return falha(PEQUENA);
            var d = ym.slice(1).map(function (y, i) { return y - ym[i]; }).sort(function (a, b) { return a - b; }), passo = d.length ? d[Math.floor(d.length / 2)] : alt;
            var fim = Math.max.apply(null, ym) + passo * 0.45;
            Object.keys(col).forEach(function (k) { col[k] = col[k].filter(function (l) { return l.y <= fim; }); });
            var r = montar(col, passo, titulo, arq.name, ctx, new Date());
            if (r.ruins > r.linhas.length * 0.25) return falha(PEQUENA);
            return [{ arquivo: arq.name, tipo: 'matriz', cab: CAB, linhas: [], imagem: r, de: r.data, ate: r.data }];
          });
        });
      });
    }).catch(function (e) { return falha(e.message || 'Não consegui ler a imagem.'); });
  }
  // linhas conferidas na tela → linhas do arquivo a importar
  function paraLinhas(im) {
    var d = im.data ? R.dataBR(im.data) : '';
    return im.linhas.map(function (o) { return [o.ordem, o.motorista, d, o.mapa, o.placa, o.cidade, o.frota]; });
  }
  // o que impede de importar
  function pendencia(im) {
    if (!im.data) return 'Informe a data da matriz.';
    if (!im.linhas.length) return 'Nenhum mapa na lista.';
    var v = {}, r = '';
    im.linhas.forEach(function (o) {
      if (r) return;
      if (!/^\d{6}$/.test(o.mapa)) r = 'Corrija o mapa "' + (o.mapa || 'vazio') + '": precisa ter 6 números.';
      else if (v[o.mapa]) r = 'O mapa ' + o.mapa + ' está repetido.';
      else if (!o.frota) r = 'Escolha a frota do mapa ' + o.mapa + '.';
      v[o.mapa] = 1;
    });
    return r;
  }

  raiz.MatrizImagem = { ehImagem: ehImagem, preparar: preparar, paraLinhas: paraLinhas, pendencia: pendencia, corrigirPlaca: corrigirPlaca, corrigirNome: corrigirNome, montar: montar, CAB: CAB };
})(typeof window !== 'undefined' ? window : globalThis);
