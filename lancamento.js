/* =====================================================================
   LANÇAMENTO RÁPIDO — regras (sem tela).
   Digita só o mapa; o resto vem das bases:
     equipe    → 03.11.29 (motorista e até 2 ajudantes, que é o que o Promax guarda)
     data      → 03.11.20, coluna EMISSAO (se não tiver, matriz do dia)
     placa     → matriz do dia, coluna CARRO (se não tiver, 03.11.20)
     recarga   → matriz ORDEM = RECARGA, ou 03.11.20 TIPO MAPA = "Recarga…"
     spot/frete→ matriz FROTA = SPOT; sem matriz, 03.11.20 FROTA CADASTRO
     mapa fora da 03.11.29: digita o motorista e os ajudantes vêm do Xadrez
     PROMAX/OBS→ 03.11.29 (o que foi digitado na rotina 030303 do Promax)
   A 03.11.29 também completa data, placa e spot quando as outras não têm o mapa.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras, CF = raiz.Conferencia;
  var CAB = ['MOTORISTA', 'CÓD', 'MOTORISTA 2', 'CÓD 2', 'DATA', 'MAPA', 'PLACA', 'AJUDANTE 1', 'CÓD. 1', 'AJUDANTE 2', 'CÓD. 2', 'AJUDANTE 3', 'CÓD. 3', 'PROMAX', 'OBS'];

  function objetos(b) {
    if (!b || !b.linhas) return [];
    return b.linhas.map(function (l) { var o = {}; b.cols.forEach(function (c, i) { o[c] = l[i] == null ? '' : String(l[i]).trim(); }); return o; });
  }
  function indice(bases) {
    var ix = {};
    function de(k) { return (ix[k] = ix[k] || { mapa: k, fases: [] }); }
    objetos(bases && bases.matriz).forEach(function (b) {
      if (!b.mapa) return;
      var g = de(b.mapa);
      g.matriz = { data: b.data, placa: R.normPlaca(b.placa), mot: /RECARGA/.test(R.norm(b.mot)) ? '' : R.norm(b.mot), cidade: b.cidade,
        recarga: /RECARGA/.test(R.norm(b.ordem) + ' ' + R.norm(b.mot)), frota: R.norm(b.frota) };
    });
    // o 03.11.20 tem uma linha por fase; a emissão certa é a mais antiga
    // ("Não gera carregamento" vem com a data do cancelamento)
    objetos(bases && bases.m031120).forEach(function (b) {
      if (!b.mapa) return;
      var g = de(b.mapa), m = g.m031 = g.m031 || { data: '', placa: '', motCod: null, frota: '', recarga: false };
      if (b.data && (!m.data || b.data < m.data)) m.data = b.data;
      if (b.placa) m.placa = R.normPlaca(b.placa);
      if (b.frota) m.frota = R.norm(b.frota);
      if (/RECARGA/.test(R.norm(b.tipo))) m.recarga = true;
      var f = R.norm(b.fase);
      if (f && g.fases.indexOf(f) < 0) g.fases.push(f);
      if (Number(b.motCod) && f !== 'NAO GERA CARREGAMENTO') m.motCod = Number(b.motCod);
    });
    var px = CF.indicePromax(bases && bases.m031129);
    Object.keys(px.mapas).forEach(function (k) { de(k).px = px.mapas[k]; });
    ix.promax = px;
    return ix;
  }
  function buscar(ix, mapa) {
    var g = ix[CF.chaveMapa(mapa)];
    if (!g) return null;
    var z = g.matriz || {}, p = g.m031 || {}, x = g.px || {};
    var fora = CF.foraDaRotina(z.frota, p.frota, x.sup);
    return { mapa: g.mapa, emissao: p.data || '', data: p.data || z.data || x.data || '', placa: z.placa || p.placa || x.placa || '', cidade: z.cidade || '',
      motNome: z.mot || '', motCod: p.motCod || x.motCod || null, recarga: !!(z.recarga || p.recarga), fora: fora,
      naoGera: g.fases.indexOf('NAO GERA CARREGAMENTO') >= 0, temMatriz: !!g.matriz, tem031: !!g.m031,
      pxMot: x.motCod || null, pxAjs: x.ajs || [], dataMatriz: z.data || '', placa031: p.placa || '' };
  }
  // equipe do motorista no Xadrez do mês da data; sem esse mês, usa o mais recente
  function equipe(xadrez, motCod, data) {
    var dele = (xadrez || []).filter(function (x) { return x.mot_cod != null && Number(x.mot_cod) === Number(motCod); });
    if (!dele.length) return null;
    var mes = String(data || '').slice(0, 7);
    return dele.filter(function (x) { return x.mes === mes; })[0] ||
      dele.sort(function (a, b) { return a.mes < b.mes ? 1 : -1; })[0];
  }
  function faltando(r) {
    var f = [];
    if (!r.data) f.push('data');
    if (!r.placa) f.push('placa');
    if (r.mot_cod == null || !r.mot_nome) f.push('motorista');
    if (r.aj1_cod == null && r.aj2_cod == null && r.aj3_cod == null && !R.terceirizado(r)) f.push('ajudante');
    return f;
  }
  function ordenar(l) {
    return l.slice().sort(function (a, b) {
      if (a.data !== b.data) return (a.data || '9') < (b.data || '9') ? -1 : 1;
      var x = R.norm(a.mot_nome), y = R.norm(b.mot_nome);
      return x < y ? -1 : x > y ? 1 : String(a.mapa) < String(b.mapa) ? -1 : 1;
    });
  }
  var OBS_PROMAX = 'NÃO ESTÁ NA ROTINA 030303 PROMAX - VERIFICAR';
  // linha como vai para a planilha: PROMAX = OK só quando a equipe bate com a 03.11.29
  function saida(r, ix) {
    var c = ix && ix.promax ? CF.compararPromax(r, ix.promax) : null;
    return Object.assign({}, r, { promax: c && c.st === 'OK' ? 'OK' : '',
      obs: c && c.st === 'FALTA' ? [r.obs, OBS_PROMAX].filter(Boolean).join(' - ') : r.obs });
  }
  // texto para colar direto na planilha: colunas A a O, sem cabeçalho
  function paraColar(l) {
    function t(v) { return v == null ? '' : String(v).replace(/[\t\r\n]+/g, ' '); }
    return ordenar(l).map(function (r) {
      return [r.mot_nome, r.mot_cod, r.mot2_nome, r.mot2_cod, r.data ? R.dataBR(r.data) : '', r.mapa, r.placa, r.aj1_nome, r.aj1_cod,
        r.aj2_nome, r.aj2_cod, r.aj3_nome, r.aj3_cod, r.promax, r.obs].map(t).join('\t');
    }).join('\r\n');
  }
  raiz.Lancamento = { CAB: CAB, objetos: objetos, indice: indice, buscar: buscar, equipe: equipe, faltando: faltando, ordenar: ordenar, saida: saida, paraColar: paraColar };
})(typeof window !== 'undefined' ? window : globalThis);
