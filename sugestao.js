/* =====================================================================
   SUGESTÃO — números errados que vêm do formulário do Google (sem tela).
   Mapa que não existe em nenhuma base: procura o mais parecido, pelos
   números, motorista, ajudantes, placa e dia.
   Código que não está no cadastro: procura na 03.11.29, no Xadrez e no
   cadastro. Só sugere: quem decide é o gestor.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras, CF = raiz.Conferencia, LC = raiz.Lancamento;
  var SLOTS = ['mot', 'mot2', 'aj1', 'aj2', 'aj3', 'aj4'];

  // quantos erros de digitação separam um número do outro (trocar dois vizinhos de lugar conta 1)
  function distancia(a, b) {
    a = String(a); b = String(b);
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? 0 : j; }
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function mesmosNumeros(a, b) { return String(a).split('').sort().join('') === String(b).split('').sort().join(''); }
  function dias(a, b) { return Math.round((new Date(a + 'T12:00:00Z') - new Date(b + 'T12:00:00Z')) / 864e5); }

  // o que as bases importadas têm, arrumado para a procura
  function preparar(bases, ix) {
    var p = { ix: ix, mapas: [], tem: {}, cob: {}, maior: 0 };
    LC.objetos(bases.router).forEach(function (b) { if (b.mapa) p.tem[b.mapa] = 1; });
    LC.objetos(bases.matriz).concat(LC.objetos(bases.m031120)).forEach(function (b) { if (b.data) p.cob[b.data] = 1; });
    Object.keys(ix).forEach(function (k) {
      if (k === 'promax') return;
      p.tem[k] = 1;
      var b = LC.buscar(ix, k);
      if (!b || b.fora || b.naoGera || !/^\d{6}$/.test(k)) return;
      p.mapas.push(b); p.maior = Math.max(p.maior, Number(k));
    });
    return p;
  }
  // o mapa da linha não está em nenhuma base, e as bases já têm aquele dia
  function mapaSuspeito(r, p) {
    var k = CF.chaveMapa(r.mapa);
    if (!r.data || r.promax === 'OK' || p.tem[k]) return false;
    return !R.mapaValido(r.mapa) || !!p.cob[r.data] || (p.maior && Number(k) > p.maior + 1000);
  }
  function rotAj(l) { return l.length > 1 ? 'os ' + l.length + ' ajudantes' : 'o ajudante'; }
  // regs: linhas da planilha; cad: cadastro → { mapa, certo: bool, l: [{mapa, data, placa, cidade, porque, linha}] } ou null
  function deMapa(r, p, regs, cad) {
    if (!mapaSuspeito(r, p)) return null;
    var meu = R.normMapa(r.mapa), ajs = R.ajudantes(r).map(function (a) { return Number(a.cod); }).filter(Boolean), porMapa = {};
    (regs || []).forEach(function (x) { if (!x.excluido && x.id !== r.id && x.mapa) (porMapa[CF.chaveMapa(x.mapa)] = porMapa[CF.chaveMapa(x.mapa)] || []).push(x); });
    var l = [];
    p.mapas.forEach(function (b) {
      var d = b.data ? dias(r.data, b.data) : 99;
      if (d > 5 || d < -1) return;
      var n = 0, pq = [], dist = meu ? distancia(meu, b.mapa) : 9, igual = meu && mesmosNumeros(meu, b.mapa);
      if (dist === 1) { n += 4; pq.push('só um número diferente'); }
      else if (igual) { n += 4; pq.push('os mesmos números em outra ordem'); }
      else if (dist === 2) { n += 1.5; pq.push('dois números diferentes'); }
      var linhas = porMapa[b.mapa] || [], dele = linhas.filter(function (x) {
        if (r.mot_cod != null) return Number(x.mot_cod) === Number(r.mot_cod);
        return ajs.length && R.ajudantes(x).filter(function (y) { return ajs.indexOf(Number(y.cod)) >= 0; }).length === ajs.length; // linha sem motorista: pelos ajudantes
      })[0];
      var bm = b.pxMot || (b.motNome ? 0 : b.motCod), bate = r.mot_cod != null && (bm ? Number(bm) === Number(r.mot_cod) : !!b.motNome && R.nomesConferem(b.motNome, r.mot_nome));
      if (bate || (dele && r.mot_cod != null)) { n += 4; pq.push('mesmo motorista'); } else if (r.mot_cod != null && (bm || b.motNome)) n -= 3;
      var aj = (dele ? R.ajudantes(dele).map(function (a) { return Number(a.cod); }) : b.pxAjs).filter(function (c) { return ajs.indexOf(Number(c)) >= 0; });
      if (aj.length) { n += aj.length * 1.5; pq.push('tem ' + rotAj(aj)); }
      if (b.placa && r.placa && (b.placa === r.placa || b.placa031 === r.placa)) { n += 2; pq.push('mesma placa'); }
      if (d >= 0 && d <= 1) n += 1;
      if (!linhas.length && dist > 2 && n >= 4) n += 0.5; // ainda sem linha na planilha
      if (linhas.length && !dele) n -= 5; // já é de outra equipe
      if (n >= 4.5) l.push({ mapa: b.mapa, data: b.data, placa: b.placa, cidade: b.cidade, porque: pq, n: n, linha: dele || null });
    });
    l.sort(function (a, b) { return b.n - a.n || (a.mapa < b.mapa ? -1 : 1); });
    return { mapa: r.mapa, certo: !!l.length && l[0].n >= 7 && (!l[1] || l[0].n - l[1].n >= 2), l: l.slice(0, 3) };
  }

  // código da linha que não está no cadastro → [{ slot, cod, nome, l: [{cod, nome, porque}] }]
  function deCodigos(r, p, cad, xadrez) {
    var eq = R.equipe(r), b = p && LC.buscar(p.ix, r.mapa), x = r.mot_cod != null ? LC.equipe(xadrez, r.mot_cod, r.data) : null, out = [];
    SLOTS.forEach(function (k) {
      var c = r[k + '_cod'], mot = k.indexOf('mot') === 0, v = {};
      if (c == null || c === '' || r.promax === 'OK') return;
      var q0 = R.porCodigo(cad, Number(c), mot ? 'MOT' : 'AJ'), px = ((b && b.pxAjs) || []).map(Number), troca = !!q0;
      // código que existe, mas de outra pessoa: só quando a 03.11.29 mostra um parecido que não está na linha
      if (q0 && (r.origem !== 'ONLINE' || mot || !px.length || px.indexOf(Number(c)) >= 0)) return;
      function por(cod, porque, n) {
        cod = Number(cod); var q = cod && R.porCodigo(cad, cod, mot ? 'MOT' : 'AJ');
        if (!q || /^INATIV/.test(R.norm(q.status)) || eq.some(function (e) { return e.slot !== k && (e.slot.indexOf('mot') === 0) === mot && Number(e.cod) === cod; })) return;
        v[cod] = v[cod] || { cod: cod, nome: q.nome, n: 0, porque: [] }; v[cod].n += n; v[cod].porque.push(porque);
      }
      if (mot) { if (b && k === 'mot') por(b.pxMot || b.motCod, b.pxMot ? 'motorista do mapa na 03.11.29' : 'motorista do mapa na 03.11.20', b.pxMot ? 4 : 2.5); }
      else {
        ((b && b.pxAjs) || []).forEach(function (a) { por(a, 'está neste mapa na 03.11.29', 4); });
        if (x && !troca) ['aj1', 'aj2', 'aj3'].forEach(function (s) { por(x[s + '_cod'], 'é da equipe deste motorista no Xadrez', 3); });
      }
      cad.lista.forEach(function (q) {
        if (q.cod == null || q.funcao !== (mot ? 'MOTORISTA' : 'AJUDANTE')) return;
        var d = distancia(c, q.cod);
        if (!troca && r[k + '_nome'] && R.nomesConferem(q.nome, r[k + '_nome'])) por(q.cod, 'mesmo nome', 4);
        if (troca && px.indexOf(Number(q.cod)) < 0) return;
        if (d === 1) por(q.cod, 'só um número diferente', 1.5);
        else if (String(c).length > 1 && mesmosNumeros(c, q.cod)) por(q.cod, 'os mesmos números em outra ordem', 1.5);
      });
      // dois códigos digitados juntos no mesmo campo: 339236 = 339 e 236
      var t = String(c), dois = null, i, e1, e2;
      if (!mot && !troca && t.length >= 4) for (i = 1; i < t.length; i++) {
        e1 = R.porCodigo(cad, Number(t.slice(0, i)), 'AJ'); e2 = t[i] !== '0' && R.porCodigo(cad, Number(t.slice(i)), 'AJ');
        if (!e1 || !e2 || e1.cod === e2.cod || e1.funcao !== 'AJUDANTE' || e2.funcao !== 'AJUDANTE' || /^INATIV/.test(R.norm(e1.status)) || /^INATIV/.test(R.norm(e2.status))) continue;
        var np = [e1, e2].filter(function (q) { return px.indexOf(Number(q.cod)) >= 0; }).length;
        if (!dois || np > dois.np) dois = { np: np, l: [{ cod: Number(e1.cod), nome: e1.nome }, { cod: Number(e2.cod), nome: e2.nome }] };
      }
      if (dois && !R.ajudantes(r).some(function (y) { return y.slot !== k; })) {
        out.push({ slot: k, cod: c, nome: '', troca: false, certo: true, dois: dois.l, l: [{ cod: dois.l[0].cod, nome: dois.l[0].nome, porque: ['dois códigos digitados juntos'].concat(dois.np === 2 ? 'os dois estão neste mapa na 03.11.29' : []) }] });
        return;
      }
      var l = Object.keys(v).map(function (z) { return v[z]; }).sort(function (a, z) { return z.n - a.n || a.cod - z.cod; });
      if (troca) l = l.filter(function (q) { return q.n >= 5; }); // está na 03.11.29 e é parecido
      if (troca && !l.length) return;
      if (l.length && l[0].n >= 3) l = l.filter(function (q) { return q.n >= 3; }); // com base ou Xadrez, o só parecido não entra
      out.push({ slot: k, cod: c, nome: r[k + '_nome'] || '', troca: troca, certo: !!l.length && l[0].n >= 3 && (!l[1] || l[0].n - l[1].n >= 1.5), l: l.slice(0, 3) });
    });
    return out;
  }
  raiz.Sugestao = { distancia: distancia, preparar: preparar, mapaSuspeito: mapaSuspeito, deMapa: deMapa, deCodigos: deCodigos };
})(typeof window !== 'undefined' ? window : globalThis);
