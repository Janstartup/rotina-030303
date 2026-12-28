/* =====================================================================
   CONFERÊNCIA — compara a ROTINA (manual + online) com as bases do dia:
   matriz do dia, 03.11.20 (Promax) e rotas do BEES (router).
   As bases ficam na planilha do chat da Central de Mapas (abas MATRIZ,
   MAPAS, ROUTER e PLANIFICADOR), então o que é importado aqui também
   serve de base para o chat.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras;

  var TIPOS = {
    matriz: { nome: 'Matriz do dia', aba: 'MATRIZ', curto: 'Matriz', colData: 'DATA' },
    '031120': { nome: '03.11.20', aba: 'MAPAS', curto: '03.11.20', colData: 'EMISSAO' },
    '031129': { nome: '03.11.29 (rotina 030303 Promax)', aba: 'ROTINA_PROMAX', curto: '03.11.29', colData: 'DATA' },
    router: { nome: 'Rotas do BEES', aba: 'ROUTER', curto: 'BEES', colData: 'TOUR_DATE' },
    planificador: { nome: 'Planificador BEES', aba: 'PLANIFICADOR', curto: 'Planificador', colData: '' },
    veiculos: { nome: '01.20.07 (códigos dos veículos)', aba: 'VEICULOS', curto: '01.20.07', colData: '' }
  };
  var PROBLEMAS = {
    NAO_PROMAX: 'Não está na rotina 030303 Promax, verificar',
    EQUIPE_PROMAX: 'Equipe diferente no 030303 Promax',
    FALTA: 'Mapa sem lançamento na ROTINA',
    SEM_BASE: 'Mapa da ROTINA não está na base',
    PLACA: 'Placa diferente',
    MOTORISTA: 'Motorista diferente',
    DATA: 'Data diferente',
    NAO_GERA: 'Mapa "não gera carregamento"'
  };
  // fases do 03.11.20 que não contam como "mapa saiu"
  var FASES_SEM_SAIDA = ['NAO GERA CARREGAMENTO', 'EMITIDO', 'CANCELADO', 'CANCELADA'];

  // ---------- datas e chaves ----------
  function dataISO(v) {
    var s = String(v == null ? '' : v).trim(), m;
    if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s))) return m[1] + '-' + m[2] + '-' + m[3];
    if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s))) {
      var a = m[3].length === 2 ? '20' + m[3] : m[3];
      return a + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    }
    return '';
  }
  function chaveMapa(v) { var s = R.normMapa(v); return s ? String(Number(s)) : ''; }

  // ---------- leitura dos arquivos ----------
  function decodificar(buf) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch (e) { return new TextDecoder('windows-1252').decode(buf); }
  }
  function lerCsv(texto) {
    texto = String(texto).replace(/^﻿/, '');
    var prim = texto.split(/\r?\n/)[0] || '', cont = { ';': 0, ',': 0, '\t': 0 }, aspas = false;
    for (var k = 0; k < prim.length; k++) { var c = prim[k]; if (c === '"') aspas = !aspas; else if (!aspas && cont[c] != null) cont[c]++; }
    var sep = Object.keys(cont).sort(function (a, b) { return cont[b] - cont[a]; })[0];
    var linhas = [], linha = [], campo = '';
    aspas = false;
    for (var i = 0; i < texto.length; i++) {
      var ch = texto[i];
      if (aspas) {
        if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; }
        else campo += ch;
      } else if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && texto[i + 1] === '\n') i++;
        linha.push(campo); linhas.push(linha); linha = []; campo = '';
      } else campo += ch;
    }
    if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
    return linhas;
  }
  // devolve [{aba, linhas}] — células sempre como texto (datas em dd/mm/aaaa)
  // cru = números e datas do Excel como estão na célula (a data vem como número de dias)
  function lerPlanilhas(arquivo, cru) {
    return new Promise(function (ok, falha) {
      var leitor = new FileReader();
      leitor.onerror = function () { falha(new Error('Não consegui ler ' + arquivo.name)); };
      leitor.onload = function () {
        try {
          var ini = new Uint8Array(leitor.result, 0, Math.min(2, leitor.result.byteLength)), ehExcel = ini[0] === 0x50 && ini[1] === 0x4B; // o BEES baixa Excel com o nome .csv
          if (/\.(csv|txt)$/i.test(arquivo.name) && !ehExcel) { ok([{ aba: '', linhas: lerCsv(decodificar(leitor.result)) }]); return; }
          if (!raiz.XLSX) throw new Error('a biblioteca de Excel não carregou (sem internet?)');
          var wb = raiz.XLSX.read(new Uint8Array(leitor.result), { type: 'array', cellDates: !cru });
          ok(wb.SheetNames.map(function (n) {
            var fl = wb.Sheets[n]; // célula de data: sempre dd/mm/aaaa, mesmo quando o Excel guarda como mês/dia
            if (!cru) Object.keys(fl).forEach(function (k) { if (fl[k] && fl[k].t === 'd') { fl[k].z = 'dd/mm/yyyy'; delete fl[k].w; } });
            return { aba: n, linhas: raiz.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: !!cru, defval: '', dateNF: 'dd/mm/yyyy' }) };
          }));
        } catch (e) { falha(e); }
      };
      leitor.readAsArrayBuffer(arquivo);
    });
  }
  // descobre o tipo pela linha de cabeçalho (procura nas 15 primeiras linhas)
  function detectar(linhas, nomeArquivo) {
    for (var i = 0; i < Math.min(15, linhas.length); i++) {
      var h = (linhas[i] || []).map(R.norm);
      var tem = function () { for (var j = 0; j < arguments.length; j++) if (h.indexOf(arguments[j]) < 0) return false; return true; };
      if (tem('TOUR_DISPLAY_ID', 'DRIVER_NAME')) return { tipo: 'router', iCab: i };
      if (tem('COD', 'PLACA', 'TIPO_FROTA')) return { tipo: 'veiculos', iCab: i };
      if (tem('CHAVE_MAPA')) return { tipo: 'planificador', iCab: i };
      if (tem('DATA', 'MAPA', 'SUPERV. ROTA', 'MOTORISTA', 'AJUDANTE 1')) return { tipo: '031129', iCab: i };
      if (tem('MAPA', 'FASE') && (tem('EMISSAO') || tem('DTOPER'))) return { tipo: '031120', iCab: i };
      if (tem('MAPA', 'MOTORISTA') && (tem('CARRO') || tem('CX1/1') || tem('%OCUP.'))) return { tipo: 'matriz', iCab: i };
    }
    var n = R.norm(nomeArquivo);
    if (/ROUTES?-DATA|ROUTER/.test(n)) return { tipo: 'router', iCab: 0, palpite: true };
    if (/MATRIZ/.test(n)) return { tipo: 'matriz', iCab: 0, palpite: true };
    if (/03\.?11\.?29/.test(n)) return { tipo: '031129', iCab: 0, palpite: true };
    if (/03\.?11\.?20/.test(n)) return { tipo: '031120', iCab: 0, palpite: true };
    return null;
  }
  // arquivo → [{arquivo, aba, tipo, cab, linhas, de, ate, dias}] (uma entrada por aba reconhecida)
  function prepararArquivo(arquivo) {
    return lerPlanilhas(arquivo).then(function (abas) {
      var out = [];
      abas.forEach(function (a) {
        var d = detectar(a.linhas, arquivo.name);
        if (!d) return;
        var cab = (a.linhas[d.iCab] || []).map(function (x) { return String(x == null ? '' : x).trim(); });
        var linhas = a.linhas.slice(d.iCab + 1).map(function (l) {
          return cab.map(function (_, j) { var v = l[j]; return v == null ? '' : String(v).trim(); });
        }).filter(function (l) { return l.some(function (c) { return c !== ''; }); });
        if (d.tipo === 'veiculos') { // só o que identifica o veículo, sem a linha de total
          var ix = ['COD', 'PLACA', 'MARCA', 'TIPO', 'TIPO_FROTA'].map(function (k) { return cab.map(R.norm).indexOf(k); }).filter(function (k) { return k >= 0; });
          linhas = linhas.filter(function (l) { return Number(l[ix[0]]) > 0; }).map(function (l) { return ix.map(function (k) { return l[k]; }); });
          cab = ix.map(function (k) { return cab[k]; });
        }
        out.push(Object.assign({ arquivo: arquivo.name, aba: a.aba, tipo: d.tipo, palpite: !!d.palpite, cab: cab, linhas: linhas }, faixaDatas(d.tipo, cab, linhas)));
      });
      if (!out.length) out.push({ arquivo: arquivo.name, tipo: '', cab: [], linhas: [], erro: 'Não reconheci o arquivo (esperava matriz do dia, 03.11.20, 03.11.29, rotas do BEES, planificador ou 01.20.07).' });
      return out;
    });
  }
  function faixaDatas(tipo, cab, linhas) {
    var col = TIPOS[tipo] && TIPOS[tipo].colData, i = col ? cab.map(R.norm).indexOf(col) : -1, dias = {};
    if (i >= 0) linhas.forEach(function (l) { var k = dataISO(l[i]); if (k) dias[k] = 1; });
    var ds = Object.keys(dias).sort();
    return { de: ds[0] || '', ate: ds[ds.length - 1] || '', dias: ds.length };
  }

  // ---------- comparação de nomes ----------
  var LIGA = { DE: 1, DA: 1, DO: 1, DOS: 1, DAS: 1, E: 1 };
  function partes(n) { return R.norm(n).replace(/[^A-Z ]/g, ' ').split(' ').filter(function (p) { return p && !LIGA[p]; }); }
  function mesmaPessoa(a, b) {
    var x = partes(a), y = partes(b);
    if (!x.length || !y.length) return true; // sem nome para comparar
    if (x.join(' ') === y.join(' ')) return true;
    if (x[0] !== y[0]) return false;
    var curto = x.length <= y.length ? x : y, longo = curto === x ? y : x;
    if (curto.length === 1) return true; // só o primeiro nome
    return curto.slice(1).some(function (p) { return longo.indexOf(p) >= 0; });
  }
  function ehRecarga(s) { return /RECARGA/.test(R.norm(s)); }

  // ---------- spot e freteiro não entram na ROTINA ----------
  // frota do 03.11.20 que não é da casa (a da casa é "Padronizada"); a matriz manda quando informa a frota
  var FORA = { SPOT: 'SPOT', FIXO: 'FRETEIRO FIXO', ESPECIAL: 'FROTA ESPECIAL' };
  function foraDaRotina(frotaMatriz, frota031, supervisor) {
    if (frotaMatriz) return R.norm(frotaMatriz) === 'SPOT' ? 'SPOT' : '';
    if (frota031) return FORA[R.norm(frota031)] || '';
    return /SPOT/.test(R.norm(supervisor)) ? 'SPOT' : '';
  }

  // ---------- 03.11.29: o que foi digitado na rotina 030303 do Promax ----------
  // O relatório lista todos os mapas; o que ninguém digitou vem sem motorista
  // ou com o motorista fictício (141).
  function codN(v) { var n = Number(String(v == null ? '' : v).replace(/\D/g, '')); return n || null; }
  function indicePromax(base) {
    var ix = { mapas: {}, dias: {} };
    objetos(base).forEach(function (b) {
      if (!b.mapa) return;
      var mot = codN(b.motCod);
      ix.mapas[b.mapa] = { data: b.data, placa: R.normPlaca(b.placa), sup: R.norm(b.sup), motCod: mot === 141 ? null : mot, ajs: [codN(b.aj1), codN(b.aj2)].filter(Boolean) };
      if (b.data) ix.dias[b.data] = 1;
    });
    return ix;
  }
  // → null (o relatório não cobre o dia) ou { st: 'FALTA' | 'DIF' | 'OK', txt }
  function compararPromax(r, ix) {
    var p = ix.mapas[chaveMapa(r.mapa)];
    if (!p) return ix.dias[r.data] ? { st: 'FALTA', txt: 'mapa não aparece no relatório' } : null;
    if (!p.motCod) return { st: 'FALTA', txt: 'mapa sem motorista no Promax' };
    var dif = [], meus = ['aj1', 'aj2', 'aj3', 'aj4'].map(function (k) { return codN(r[k + '_cod']); }).filter(Boolean);
    if (p.motCod !== codN(r.mot_cod) && p.motCod !== codN(r.mot2_cod)) dif.push('motorista ' + p.motCod);
    // o Promax só guarda 2 ajudantes: com 3 ou 4 na linha, basta os 2 dele estarem nela
    var igual = p.ajs.every(function (a) { return meus.indexOf(a) >= 0; }) && p.ajs.length === Math.min(2, meus.length);
    if (!igual) dif.push(p.ajs.length ? 'ajudante ' + p.ajs.join(' e ') : 'sem ajudante');
    return dif.length ? { st: 'DIF', txt: dif.join(', ') } : { st: 'OK', txt: '' };
  }

  // ---------- a conferência ----------
  function objetos(base) {
    if (!base || !base.linhas) return [];
    return base.linhas.map(function (l) { var o = {}; base.cols.forEach(function (c, i) { o[c] = l[i]; }); return o; });
  }
  // regs: linhas da ROTINA no período; bases: resposta de basesConferencia; per: {de, ate}
  // opcoes.nomeDoCod(cod) → nome do cadastro; opcoes.conferido(r) → true se o gestor marcou OK
  function conferir(regs, bases, per, opcoes) {
    opcoes = opcoes || {};
    var nomeDoCod = opcoes.nomeDoCod || function () { return ''; };
    var porMapa = {}, itens = {}, cobertura = {};
    regs.forEach(function (r) { var k = chaveMapa(r.mapa); if (k) (porMapa[k] = porMapa[k] || []).push(r); });
    function noPeriodo(d) { return d && d >= per.de && d <= per.ate; }
    function regDe(k, data) { var l = porMapa[k] || []; return l.filter(function (r) { return r.data === data; })[0] || l[0]; }
    function txtRotina(r) {
      if (!r) return '';
      return [R.dataBR(r.data), r.placa || 'sem placa', [r.mot_cod, r.mot_nome].filter(Boolean).join(' ') || 'sem motorista'].join(' · ');
    }
    function add(tipo, r, k, data, fonte, valorBase, txtBase, sug) {
      var chave = tipo + '|' + (r ? r.id : k) + '|' + R.norm(valorBase);
      var it = itens[chave];
      if (!it) {
        it = itens[chave] = { tipo: tipo, nome: PROBLEMAS[tipo], mapa: r ? r.mapa : k, data: r ? r.data : data, regId: r ? r.id : null,
          rotina: txtRotina(r), base: [], fontes: [], conferido: !!(r && opcoes.conferido && opcoes.conferido(r)), valorBase: valorBase };
      }
      if (it.fontes.indexOf(fonte) < 0) { it.fontes.push(fonte); it.base.push(fonte + ': ' + txtBase); }
      if (!it.data && data) it.data = data;
      if (sug) { it.sug = it.sug || {}; Object.keys(sug).forEach(function (c) { if (sug[c] && !it.sug[c]) it.sug[c] = sug[c]; }); }
      return it;
    }
    function comparar(r, fonte, placa, motNome, motCod) {
      var irmas = porMapa[chaveMapa(r.mapa)] || [];
      if (R.mapaDuplo(irmas)) r = irmas.filter(function (x) { return motCod ? Number(x.mot_cod) === Number(motCod) : motNome && mesmaPessoa(x.mot_nome, motNome); })[0] || r; // duas equipes: compara com a que o arquivo mostra
      if (R.normPlaca(placa) && R.normPlaca(r.placa) && R.normPlaca(placa) !== R.normPlaca(r.placa)) add('PLACA', r, null, null, fonte, R.normPlaca(placa), 'placa ' + placa);
      if (motCod) {
        var c = Number(motCod);
        if (c && r.mot_cod != null && Number(r.mot_cod) !== c && Number(r.mot2_cod) !== c) {
          var nm = nomeDoCod(c);
          add('MOTORISTA', r, null, null, fonte, nm || String(c), 'cód. ' + c + (nm ? ' ' + nm : ''));
        }
      } else if (motNome && !ehRecarga(motNome) && (r.mot_nome || r.mot2_nome) && !mesmaPessoa(r.mot_nome, motNome) && !(r.mot2_nome && mesmaPessoa(r.mot2_nome, motNome))) {
        add('MOTORISTA', r, null, null, fonte, motNome, motNome);
      }
    }
    var temMapa = { matriz: {}, '031120': {}, router: {} };
    ['matriz', '031120', 'router'].forEach(function (t) { cobertura[t] = {}; });

    // mapas de spot/freteiro: não contam como "sem lançamento na ROTINA"
    var frotas = {}, px = indicePromax(bases.m031129);
    objetos(bases.m031120).forEach(function (b) { if (b.frota) (frotas[b.mapa] = frotas[b.mapa] || {}).p = b.frota; });
    objetos(bases.matriz).forEach(function (b) { if (b.frota) (frotas[b.mapa] = frotas[b.mapa] || {}).z = b.frota; });
    function fora(k) { var f = frotas[k] || {}; return foraDaRotina(f.z, f.p, (px.mapas[k] || {}).sup); }

    // matriz do dia
    objetos(bases.matriz).forEach(function (b) {
      if (!b.mapa) return;
      temMapa.matriz[b.mapa] = 1;
      if (noPeriodo(b.data)) cobertura.matriz[b.data] = 1;
      var r = regDe(b.mapa, b.data);
      if (!r) { if (noPeriodo(b.data) && !fora(b.mapa)) add('FALTA', null, b.mapa, b.data, 'Matriz', '', [b.mot || 'sem motorista', b.placa, b.cidade].filter(Boolean).join(' · '), { placa: R.normPlaca(b.placa), mot_nome: ehRecarga(b.mot) ? '' : R.norm(b.mot) }); return; }
      if (r.data !== b.data) add('DATA', r, null, null, 'Matriz', b.data, 'dia ' + R.dataBR(b.data));
      comparar(r, 'Matriz', b.placa, b.mot, null);
    });

    // 03.11.20 (pode ter mais de uma linha por mapa: uma por fase)
    var porMapa031 = {};
    objetos(bases.m031120).forEach(function (b) {
      if (!b.mapa) return;
      var g = porMapa031[b.mapa] = porMapa031[b.mapa] || { mapa: b.mapa, data: '', fases: [], placa: '', motCod: '' };
      if (!g.data || (b.data && b.data < g.data)) g.data = b.data;
      var f = R.norm(b.fase);
      if (f && g.fases.indexOf(f) < 0) g.fases.push(f);
      if (!g.placa && b.placa) g.placa = b.placa;
      if (!g.motCod && f !== 'NAO GERA CARREGAMENTO' && Number(b.motCod)) g.motCod = b.motCod;
    });
    Object.keys(porMapa031).forEach(function (k) {
      var g = porMapa031[k];
      temMapa['031120'][k] = 1;
      if (noPeriodo(g.data)) cobertura['031120'][g.data] = 1;
      var naoGera = g.fases.length && g.fases.every(function (f) { return f === 'NAO GERA CARREGAMENTO'; });
      var saiu = g.fases.some(function (f) { return FASES_SEM_SAIDA.indexOf(f) < 0; });
      var r = regDe(k, g.data);
      if (!r) {
        if (saiu && noPeriodo(g.data) && !fora(k)) {
          var nm = g.motCod ? nomeDoCod(Number(g.motCod)) : '';
          add('FALTA', null, k, g.data, '03.11.20', '', ['fase ' + g.fases.join('/'), g.placa, g.motCod ? 'mot. ' + Number(g.motCod) + (nm ? ' ' + nm : '') : ''].filter(Boolean).join(' · '), { placa: R.normPlaca(g.placa), mot_cod: Number(g.motCod) || null, mot_nome: nm });
        }
        return;
      }
      if (naoGera) add('NAO_GERA', r, null, null, '03.11.20', 'NAO GERA', 'fase "Não gera carregamento"');
      if (g.data && r.data !== g.data) add('DATA', r, null, null, '03.11.20', g.data, 'emissão ' + R.dataBR(g.data));
      comparar(r, '03.11.20', g.placa, null, g.motCod);
    });

    // 03.11.29 (rotina 030303 do Promax)
    cobertura['031129'] = {};
    Object.keys(px.dias).forEach(function (d) { if (noPeriodo(d)) cobertura['031129'][d] = 1; });
    regs.forEach(function (r) {
      if (!chaveMapa(r.mapa)) return;
      var c = compararPromax(r, px), irmas = porMapa[chaveMapa(r.mapa)] || [];
      // o Promax só guarda uma equipe por mapa: basta uma das duas bater
      if (R.mapaDuplo(irmas) && (R.segundaEquipe(r) || irmas.some(function (x) { return (compararPromax(x, px) || {}).st === 'OK'; }))) return;
      if (c && c.st !== 'OK') add(c.st === 'FALTA' ? 'NAO_PROMAX' : 'EQUIPE_PROMAX', r, null, null, '03.11.29', c.st, c.txt + (c.st === 'DIF' ? ' (na ROTINA: ajudante ' + (['aj1', 'aj2', 'aj3', 'aj4'].map(function (q) { return codN(r[q + '_cod']); }).filter(Boolean).join(', ') || 'nenhum') + ')' : ''));
    });
    Object.keys(px.mapas).forEach(function (k) {
      var p = px.mapas[k];
      if (!p.motCod || !noPeriodo(p.data) || fora(k) || p.sup === 'PUXADA' || regDe(k, p.data)) return;
      var nm = nomeDoCod(p.motCod);
      add('FALTA', null, k, p.data, '03.11.29', '', ['mot. ' + p.motCod + (nm ? ' ' + nm : ''), p.placa].filter(Boolean).join(' · '), { placa: p.placa, mot_cod: p.motCod, mot_nome: nm });
    });

    // rotas do BEES
    objetos(bases.router).forEach(function (b) {
      if (!b.mapa) return;
      temMapa.router[b.mapa] = 1;
      if (noPeriodo(b.data)) cobertura.router[b.data] = 1;
      var r = regDe(b.mapa, b.data);
      if (!r) { if (noPeriodo(b.data) && !fora(b.mapa)) add('FALTA', null, b.mapa, b.data, 'BEES', '', [b.mot, b.placa].filter(Boolean).join(' · '), { placa: R.normPlaca(b.placa), mot_nome: R.norm(b.mot) }); return; }
      comparar(r, 'BEES', b.placa, b.mot, null);
    });

    // linhas da ROTINA que não aparecem numa base que tem dados daquele dia
    regs.forEach(function (r) {
      var k = chaveMapa(r.mapa);
      if (!k || ehRecarga(r.obs)) return;
      [['matriz', 'Matriz'], ['031120', '03.11.20'], ['router', 'BEES']].forEach(function (b) {
        if (cobertura[b[0]][r.data] && !temMapa[b[0]][k]) add('SEM_BASE', r, null, null, b[1], 'X', 'mapa não encontrado');
      });
    });

    var lista = Object.keys(itens).map(function (c) { return itens[c]; });
    var ORDEM = ['NAO_PROMAX', 'EQUIPE_PROMAX', 'FALTA', 'NAO_GERA', 'MOTORISTA', 'PLACA', 'DATA', 'SEM_BASE'];
    lista.sort(function (a, b) {
      if (a.data !== b.data) return a.data < b.data ? 1 : -1;
      var x = ORDEM.indexOf(a.tipo), y = ORDEM.indexOf(b.tipo);
      if (x !== y) return x - y;
      return String(a.mapa) < String(b.mapa) ? -1 : 1;
    });
    var porRegistro = {}, contagem = {};
    lista.forEach(function (it) {
      if (it.regId) (porRegistro[it.regId] = porRegistro[it.regId] || []).push(it);
      if (!it.conferido) contagem[it.tipo] = (contagem[it.tipo] || 0) + 1;
    });
    var cob = {};
    Object.keys(cobertura).forEach(function (t) { cob[t] = Object.keys(cobertura[t]).sort(); });
    return { itens: lista, porRegistro: porRegistro, contagem: contagem, cobertura: cob };
  }

  // ---------- modo demonstração: guarda as bases no navegador ----------
  function mesclarTabela(atual, tipo, cab, linhas) {
    var chave = { matriz: 'DATA', '031129': 'DATA', '031120': 'MAPA', router: 'TOUR_DISPLAY_ID' }[tipo];
    if (!atual || !atual.cab || tipo === 'planificador' || tipo === 'veiculos') return { cab: cab.slice(), linhas: linhas.slice() };
    var pos = {}; atual.cab.forEach(function (h, i) { pos[R.norm(h)] = i; });
    var c2 = atual.cab.slice();
    var map = cab.map(function (h) { var k = R.norm(h); if (pos[k] == null) { pos[k] = c2.length; c2.push(h); } return pos[k]; });
    var novas = linhas.map(function (l) { var o = c2.map(function () { return ''; }); map.forEach(function (c, j) { o[c] = l[j]; }); return o; });
    var ic = pos[chave], norm = tipo === 'matriz' || tipo === '031129' ? dataISO : chaveMapa, trocar = {};
    novas.forEach(function (l) { trocar[norm(l[ic])] = 1; });
    var velhas = atual.linhas.filter(function (l) { return !trocar[norm(l[ic])]; });
    return { cab: c2, linhas: velhas.concat(novas) };
  }
  function extrairDeTabelas(tab, de, ate) {
    function col(t, nome) { return t ? t.cab.map(R.norm).indexOf(nome) : -1; }
    function lin(t, nomes, fn) {
      if (!t) return [];
      var ix = nomes.map(function (n) { return col(t, n); });
      return t.linhas.map(function (l) { return fn(ix.map(function (i) { return i < 0 ? '' : l[i]; })); }).filter(Boolean);
    }
    var ini = somaDias(de, -3), fim = somaDias(ate, 1);
    function dentro(k) { return k && k >= ini && k <= fim; }
    var visto = {};
    return {
      matriz: { cols: ['data', 'mapa', 'placa', 'mot', 'ordem', 'cidade', 'frota'], linhas: lin(tab.matriz, ['DATA', 'MAPA', 'CARRO', 'MOTORISTA', 'ORDEM', 'CIDADE', 'FROTA'], function (v) {
        var k = dataISO(v[0]); return dentro(k) ? [k, chaveMapa(v[1]), v[2], v[3], v[4], v[5], v[6]] : null; }) },
      m031120: { cols: ['data', 'mapa', 'placa', 'motCod', 'fase', 'tipo', 'frota'], linhas: lin(tab['031120'], ['EMISSAO', 'MAPA', 'PLACA', 'MOTORISTA', 'FASE', 'TIPO MAPA', 'FROTA CADASTRO'], function (v) {
        var k = dataISO(v[0]); return dentro(k) ? [k, chaveMapa(v[1]), v[2], v[3], v[4], v[5], v[6]] : null; }) },
      m031129: { cols: ['data', 'mapa', 'placa', 'sup', 'motCod', 'aj1', 'aj2'], linhas: lin(tab['031129'], ['DATA', 'MAPA', 'PLACA', 'NOME SUPERV. ROTA', 'MOTORISTA', 'AJUDANTE 1', 'AJUDANTE 2'], function (v) {
        var k = dataISO(v[0]); return dentro(k) ? [k, chaveMapa(v[1]), v[2], v[3], v[4], v[5], v[6]] : null; }) },
      router: { cols: ['data', 'mapa', 'placa', 'mot'], linhas: lin(tab.router, ['TOUR_DATE', 'TOUR_DISPLAY_ID', 'TRUCK_LICENSE_PLATE', 'DRIVER_NAME'], function (v) {
        var k = dataISO(v[0]), m = chaveMapa(v[1]); if (!dentro(k) || !m || visto[m + k]) return null; visto[m + k] = 1; return [k, m, v[2], v[3]]; }) }
    };
  }
  function somaDias(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

  raiz.Conferencia = {
    TIPOS: TIPOS, PROBLEMAS: PROBLEMAS, dataISO: dataISO, chaveMapa: chaveMapa, lerCsv: lerCsv, lerPlanilhas: lerPlanilhas, detectar: detectar,
    prepararArquivo: prepararArquivo, mesmaPessoa: mesmaPessoa, foraDaRotina: foraDaRotina, indicePromax: indicePromax, compararPromax: compararPromax, conferir: conferir,
    mesclarTabela: mesclarTabela, extrairDeTabelas: extrairDeTabelas
  };
})(typeof window !== 'undefined' ? window : globalThis);
