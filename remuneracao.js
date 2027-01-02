/* =====================================================================
   REMUNERAÇÃO POR CAIXAS (motoristas e ajudantes) — só Administrador e Gestor.
   Conta: mapas da ROTINA x caixas de cada mapa x valor por caixa da pessoa.
   - As caixas vêm do xadrez com caixas (CSV), do planificador do BEES ou são
     digitadas; sem nada disso, "Cx Carregadas" da 03.11.20 (provisório).
   - Cada pessoa da equipe ganha a quantidade inteira de caixas do mapa.
   - Motorista que saiu como ajudante (Motorista 2, ou código de motorista no
     campo do ajudante) ganha como motorista.
   As contas (calcular) não dependem da tela, para poderem ser testadas.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras, CF = raiz.Conferencia, PL = raiz.RemPlanilha;
  // Metas, adicionais e níveis de cada função. Este é o padrão: os da planilha de novembro (escolha do usuário, 24/12), com as metas que os painéis dela usam na conta.
  // O que o gestor mudar no site fica guardado no banco e vale no lugar. niveis: até 365, até 730, até 1825 dias de casa e acima.
  var LIMITES = [365, 730, 1825, Infinity], NOMES_NIVEL = ['Nível 01 (Novo)', 'Nível 02 (Intermédio)', 'Nível 03 (Sênior)', 'Nível 04 (Veterano)'], ATE_NIVEL = ['Até 365 dias', 'Até 730 dias', 'Até 1.825 dias', 'Acima de 1.825 dias'];
  var METAS_PADRAO = {
    MOTORISTA: { niveis: [0.22, 0.24, 0.26, 0.29], devMeta: 2.56, devPremio: 160, ratMeta: 4.92, ratPremio: 160, disPremio: 160, npsMeta: 75, npsPremio: 320 },
    AJUDANTE: { niveis: [0.22, 0.24, 0.26, 0.29], devMeta: 2.56, devPremio: 100, ratMeta: 4.92, ratPremio: 100, npsMeta: 75, npsPremio: 160 }
  };
  // cidades com 0,29 na planilha de novembro, até chegar a lista do usuário
  var CIDADES_PADRAO = ['BATAGUASSU', 'IGUATEMI', 'IVINHEMA', 'MUNDO NOVO', 'NOVA ANDRADINA'].map(function (c) { return { cidade: c, valor: 0.29 }; });
  // recolha: ganho por caixa de RGB e por freezer em cada nível (aba METAS da planilha de novembro)
  var RECOLHA_PADRAO = { rgb: [0.33, 0.36, 0.39, 0.44], freezer: [9.9, 10.8, 11.7, 13.05] };
  var FONTES = { ARQUIVO: 'Arquivo', BEES: 'BEES', MANUAL: 'Digitada', '031120': '03.11.20 (provisória)' };

  function chave(m) { var s = String(m == null ? '' : m).replace(/\.0+$/, '').replace(/\D/g, ''); return s ? String(Number(s)) : ''; }
  function cent(v) { return Math.round((v + 1e-9) * 100) / 100; }
  function nivelDe(dias) { for (var i = 0; i < 3; i++) if (dias <= LIMITES[i]) return i; return 3; }
  function lerMetas(guardadas, comp) { // padrão + o que está guardado; devolução e rating têm meta de cada mês
    var out = {};
    Object.keys(METAS_PADRAO).forEach(function (f) { var g = (guardadas || {})[f] || {}; out[f] = Object.assign({}, METAS_PADRAO[f], g); if (!Array.isArray(out[f].niveis) || out[f].niveis.length !== 4) out[f].niveis = METAS_PADRAO[f].niveis; });
    out.base = {}; var mes = ((guardadas || {}).meses || {})[comp] || {};
    Object.keys(METAS_PADRAO).forEach(function (f) { out.base[f] = { devMeta: out[f].devMeta, ratMeta: out[f].ratMeta }; Object.assign(out[f], mes[f] || {}); });
    out.cidades = Array.isArray((guardadas || {}).cidades) ? guardadas.cidades : CIDADES_PADRAO;
    out.recolha = (guardadas || {}).recolha || RECOLHA_PADRAO;
    return out;
  }
  function valorDaCidade(metas, cidade) { var n = R.norm(cidade), x = n ? metas.cidades.filter(function (c) { return R.norm(c.cidade) === n; })[0] : null; return x ? Number(x.valor) || 0 : 0; }
  function diasEntre(a, b) { return Math.floor((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
  function numero(v) { // célula do Excel ou texto brasileiro
    if (typeof v === 'number') return v;
    var t = String(v == null ? '' : v).replace(/[R$\s]/g, ''); if (!t) return null;
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    return isNaN(Number(t)) ? null : Number(t);
  }

  function tem(v) { return v !== '' && v != null && !isNaN(Number(v)); }
  // adicionais do mês, como nos painéis da planilha: indicador vazio não paga. A devolução do ajudante é a do motorista com quem ele mais andou; o NPS é o das cidades que ele atendeu e, sem isso, o do motorista.
  function premiosDe(p, ind, metas) {
    var m = metas[p.funcao], eu = ind[p.chave] || {}, mt = p.funcao === 'AJUDANTE' ? ind['MOTORISTA|' + comQuemMais(p)] || {} : eu, lim = R.norm(p.cluster) === 'DOURADOS' ? 0.1 : R.norm(p.cluster) === 'INTERIOR' ? 0.2 : null;
    var out = { dev: mt.dev, rat: eu.rat, nps: tem(eu.nps) ? eu.nps : mt.nps, dis: p.funcao === 'MOTORISTA' ? eu.dis : '' };
    out.npsProprio = tem(eu.nps);
    out.pDev = tem(out.dev) && Number(out.dev) <= m.devMeta / 100 + 1e-9 ? m.devPremio : 0;
    out.pRat = tem(out.rat) && Number(out.rat) >= m.ratMeta - 1e-9 ? m.ratPremio : 0;
    out.pNps = tem(out.nps) && Number(out.nps) >= m.npsMeta / 100 - 1e-9 ? m.npsPremio : 0;
    out.pDis = tem(out.dis) && lim != null && Number(out.dis) <= lim + 1e-9 ? m.disPremio : 0;
    out.total = cent(out.pDev + out.pRat + out.pNps + out.pDis);
    out.falta = [['dev', 'devolução'], ['rat', 'rating'], ['nps', 'NPS']].concat(p.funcao === 'MOTORISTA' ? [['dis', 'dispersão']] : []).filter(function (x) { return !tem(out[x[0]]); }).map(function (x) { return x[1]; });
    return out;
  }

  // =====================================================================
  // CONTAS
  // =====================================================================
  function calcular(regs, dados, colaboradores, de, ate) {
    var cad = {}, cfg = {}, fichas = {}, pessoas = {}, avisos = [], mapas = [], visto = {}, temXadrez = false, metas = lerMetas(dados.metas, ate.slice(0, 7)), hoje = R.hojeISO(), fim = ate < hoje ? ate : hoje;
    colaboradores.forEach(function (c) { cad[R.norm(c.funcao) + '|' + Number(c.cod)] = c; });
    dados.pessoas.forEach(function (p) { cfg[p.funcao + '|' + p.cod] = p; });
    var ind = {}; (dados.indicadores || []).forEach(function (x) { ind[x.funcao + '|' + x.cod] = x; });
    var temInd = (dados.indicadores || []).some(function (x) { return tem(x.dev) || tem(x.rat) || tem(x.nps) || tem(x.dis); });
    dados.fichas.forEach(function (f) { fichas[f.funcao + '|' + f.cod] = f; });
    function av(tipo, mapa, data, txt) { avisos.push({ tipo: tipo, mapa: mapa, data: data, txt: txt }); }
    // motorista digitado no campo de ajudante: o nome é o do cadastro de motorista e não é o do ajudante com esse código
    function funcaoDe(slot, cod, nome) {
      if (slot.indexOf('mot') === 0) return 'MOTORISTA';
      var a = cad['AJUDANTE|' + cod], m = cad['MOTORISTA|' + cod];
      return m && nome && R.nomesConferem(m.nome, nome) && !(a && R.nomesConferem(a.nome, nome)) ? 'MOTORISTA' : 'AJUDANTE';
    }
    function pessoa(f, cod, nome) {
      var k = f + '|' + cod;
      return pessoas[k] || (pessoas[k] = { chave: k, funcao: f, cod: cod, nome: cad[k] ? cad[k].nome : R.norm(nome), semCadastro: !cad[k], mapas: [], caixas: 0, caixasXadrez: 0, com: {}, recolhas: [], rgb: 0, freezers: 0 });
    }
    function equipeDe(r, semCod) { // pessoas da linha da ROTINA, sem repetir
      var eq = [];
      ['mot', 'mot2', 'aj1', 'aj2', 'aj3', 'aj4'].forEach(function (s) {
        var c = Number(r[s + '_cod']) || 0, n = r[s + '_nome'] || '';
        if (!c) { if (n && semCod) semCod(n); return; }
        var f = funcaoDe(s, c, n);
        if (eq.some(function (x) { return x.f === f && x.c === c; })) return;
        eq.push({ f: f, c: c, n: n, s: s });
      });
      return eq;
    }
    regs.filter(function (r) { return !r.excluido && r.data >= de && r.data <= ate; }).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : Number(a.mapa) - Number(b.mapa); }).forEach(function (r) {
      var k = chave(r.mapa), cx = dados.caixas[k] || null, q = cx ? cx.caixas : 0, dv = cx && tem(cx.devolucao) ? Number(cx.devolucao) : '', eq;
      if (!k) { av('SEM_CAIXA', '', r.data, 'Linha sem número de mapa: ' + (r.mot_nome || '')); return; }
      eq = equipeDe(r, function (n) { av('SEM_CODIGO', k, r.data, n + ' está sem código, não recebe as caixas deste mapa'); });
      if (!eq.some(function (x) { return x.s === 'mot'; })) av('SEM_CODIGO', k, r.data, 'Mapa sem motorista');
      eq.forEach(function (x) {
        var p = pessoa(x.f, x.c, x.n);
        if (visto[p.chave + '|' + k]) return; // o mesmo mapa em 2 linhas conta 1 vez para a pessoa
        visto[p.chave + '|' + k] = 1;
        p.mapas.push({ mapa: k, data: r.data, placa: r.placa, caixas: q, dev: dv, fonte: cx ? cx.fonte : '', como: x.s === 'mot' ? 'Motorista' : x.f === 'MOTORISTA' ? 'Foi de ajudante' : 'Ajudante' });
        p.caixas += q; if (cx && cx.equipe) { p.caixasXadrez += q; temXadrez = true; }
      });
      if (!q && !dv && !(cx && cx.fonte === 'MANUAL')) av('SEM_CAIXA', k, r.data, (r.mot_nome || 'sem motorista') + (cx ? ': veio com 0 caixas no arquivo' : ': não está em nenhum arquivo com caixas'));
      if (/^(VERIFICAR|OCULTO)\b/.test(R.norm(r.obs))) av('VERIFICAR', k, r.data, (r.mot_nome || '') + ': está como ' + R.norm(r.obs).split(' ')[0] + ' na ROTINA e já entrou na conta');
      if (cx && cx.equipe) { // equipe que veio no arquivo: "motorista;aj,aj,aj"
        var pt = String(cx.equipe).split(';'), aM = Number(pt[0]) || 0, aA = (pt[1] || '').split(',').map(Number).filter(Boolean).sort().join(', ');
        var rA = eq.filter(function (x) { return x.s.indexOf('aj') === 0; }).map(function (x) { return x.c; }), rM = Number(r.mot_cod) || 0;
        var rA2 = rA.concat(eq.filter(function (x) { return x.s === 'mot2'; }).map(function (x) { return x.c; })), dif = [];
        if (aM !== rM) dif.push('motorista ' + (rM || 'nenhum') + ' na ROTINA e ' + (aM || 'nenhum') + ' no arquivo');
        if (rA.slice().sort().join(', ') !== aA && rA2.slice().sort().join(', ') !== aA) dif.push('ajudantes ' + (rA.join(', ') || 'nenhum') + ' na ROTINA e ' + (aA || 'nenhum') + ' no arquivo');
        if (dif.length) av('EQUIPE', k, r.data, dif.join('; '));
      }
      if (!mapas.some(function (m) { return m.mapa === k; })) mapas.push({ mapa: k, data: r.data, placa: r.placa, caixas: q, dev: dv, fonte: cx ? cx.fonte : '', reg: r, equipe: eq });
      eq.forEach(function (x) { if (x.f === 'AJUDANTE' && r.mot_cod) { var p = pessoas['AJUDANTE|' + x.c]; p.com[r.mot_cod] = (p.com[r.mot_cod] || 0) + 1; } });
    });
    dados.fora.forEach(function (x) { av('FORA', x.mapa, x.data, 'Está no arquivo com ' + x.caixas + ' caixas e não está na ROTINA'); });

    // recolhas do mês: cada pessoa da equipe ganha a recolha inteira
    var porMapa = {}; regs.forEach(function (r) { var k = chave(r.mapa); if (k && !r.excluido) (porMapa[k] || (porMapa[k] = [])).push(r); });
    var recolhas = raiz.Recolhas ? raiz.Recolhas.preparar(dados.recolhas || [], porMapa, equipeDe, cad) : [];
    recolhas.forEach(function (o) {
      o.eq.forEach(function (x) { var p = pessoa(x.f, x.c, x.n); x.n = p.nome; if (o.paga) { p.recolhas.push(o); p.rgb += o.rgb; p.freezers += o.freezer; } });
      if (o.falta.length || o.confira.length) av('RECOLHA', o.mapa, o.data, (o.cliente || 'Recolha') + ': ' + (o.falta.length ? 'falta ' + o.falta.join(', ') : '') + (o.falta.length && o.confira.length ? '; ' : '') + o.confira.join(', ') + (o.paga ? '' : '. Fora do pagamento'));
    });

    var comp = ate.slice(0, 7);
    // quem está no arquivo do mês e não tem mapa na ROTINA também aparece
    dados.pessoas.forEach(function (c) { if (c.comp_arquivo === comp && Number(c.total_arquivo) > 0) pessoa(c.funcao, Number(c.cod), c.nome); });
    Object.keys(ind).forEach(function (k) { if (Number(ind[k].comb) || Number(ind[k].ajuste)) pessoa(ind[k].funcao, Number(ind[k].cod), ''); });
    var lista = Object.keys(pessoas).map(function (k) {
      var p = pessoas[k], c = cfg[k] || {}, f = fichas[k] || {}, ad = /^\d{4}-\d{2}-\d{2}/.test(f.admissao || '') ? f.admissao.slice(0, 10) : CF ? CF.dataISO(f.admissao) : '';
      p.regiao = regiaoDe(f.supervisor); p.semCidade = !f.cidade; p.cidade = f.cidade || (p.regiao === 'DOURADOS' ? 'DOURADOS' : ''); p.cluster = c.cluster || p.regiao; p.cpf = f.cpf || '';
      p.admissao = ad; p.valorArquivo = Number(c.valor) || 0; p.fixo = Number(c.fixo) || 0;
      // o valor sai da admissão do cadastro; sem ela, vale o que veio no arquivo de bônus
      p.antiguidade = ad ? Math.max(0, diasEntre(ad, fim)) : Number(c.antiguidade) ? Number(c.antiguidade) + (c.ref ? Math.max(0, diasEntre(c.ref, fim)) : 0) : 0;
      p.nivel = ad || Number(c.antiguidade) ? nivelDe(p.antiguidade) : -1;
      p.valorNivel = p.nivel >= 0 ? metas[p.funcao].niveis[p.nivel] : p.valorArquivo;
      p.valorCidade = valorDaCidade(metas, p.cidade); // cidade longe de Dourados tem valor próprio, no lugar do tempo de casa
      p.valor = p.fixo || p.valorCidade || p.valorNivel; p.valorDe = p.fixo ? 'fixo' : p.valorCidade ? 'cidade' : ad ? 'admissao' : p.valor ? 'arquivo' : '';
      p.ganho = cent(p.caixas * p.valor); p.premios = premiosDe(p, ind, metas); p.premio = p.premios.total;
      // o nível da recolha acompanha o valor por caixa: quem ganha 0,29 pela cidade recebe a recolha do nível 4, como em novembro
      var nr = metas[p.funcao].niveis.reduce(function (a, v, i) { return Math.abs(v - p.valor) < 0.0001 ? i : a; }, -1); if (nr < 0) nr = Math.max(0, p.nivel);
      p.recRgb = metas.recolha.rgb[nr]; p.recFreezer = metas.recolha.freezer[nr]; p.recolha = cent(p.rgb * p.recRgb + p.freezers * p.recFreezer); 
      var i0 = ind[k] || {}; p.comb = p.funcao === 'MOTORISTA' ? Number(i0.comb) || 0 : 0; p.ajuste = Number(i0.ajuste) || 0; p.justificativa = i0.justificativa || ''; p.mot = comQuemMais(p);
      try { p.det = JSON.parse(i0.det || '{}'); } catch (e) { p.det = {}; }
      p.total = cent(p.ganho + p.premio + p.recolha + p.comb + p.ajuste);
      if (temInd && p.premios.falta.length) av('INDICADOR', '', '', nomeDe(p) + ' está sem ' + p.premios.falta.join(', ') + ' neste mês, não recebe esse adicional');
      p.totalArquivo = c.comp_arquivo === comp && c.total_arquivo !== '' && c.total_arquivo != null ? Number(c.total_arquivo) : null;
      // o arquivo de bônus só soma os mapas do xadrez com caixas: a comparação é com esses mapas, não com o mês todo
      p.caixasComparar = temXadrez ? p.caixasXadrez : p.caixas;
      if (!p.valor) av('SEM_VALOR', '', '', nomeDe(p) + ' está sem valor por caixa' + (p.semCadastro ? ' e fora do cadastro de Colaboradores' : ''));
      else if (p.semCadastro) av('SEM_VALOR', '', '', nomeDe(p) + ' não está no cadastro de Colaboradores');
      if (p.semCidade && p.regiao === 'INTERIOR' && !p.fixo) av('SEM_CIDADE', '', '', nomeDe(p) + ' é do interior (supervisor 2) e está sem cidade no cadastro');
      if (p.valorDe === 'arquivo') av('SEM_ADMISSAO', '', '', nomeDe(p) + ' está sem admissão no cadastro. Usei ' + valorTxt(p.valor) + ', do arquivo');
      else if (p.valorDe === 'admissao' && p.valorArquivo && Math.abs(p.valorNivel - p.valorArquivo) > 0.0001) av('NIVEL', '', '', nomeDe(p) + ': pela admissão de ' + R.dataBR(ad) + ' (' + p.antiguidade + ' dias) o valor é ' + valorTxt(p.valorNivel) + '; no arquivo está ' + valorTxt(p.valorArquivo));
      return p;
    }).sort(function (a, b) { return a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0; });
    recolhas.forEach(function (o) { o.valor = o.paga ? cent(o.eq.reduce(function (a, x) { var p = pessoas[x.f + '|' + x.c]; return a + o.rgb * p.recRgb + o.freezer * p.recFreezer; }, 0)) : 0; });
    mapas.forEach(function (m) { m.equipe.forEach(function (x) { x.n = pessoas[x.f + '|' + x.c].nome; }); });
    return { de: de, ate: ate, comp: comp, metas: metas, temIndicadores: temInd, pessoas: lista, mapas: mapas, avisos: avisos, recolhas: recolhas, porMapa: porMapa, equipeDe: equipeDe, cad: cad,
      motoristas: lista.filter(function (p) { return p.funcao === 'MOTORISTA'; }), ajudantes: lista.filter(function (p) { return p.funcao === 'AJUDANTE'; }) };
  }
  function nomeDe(p) { return p.cod + ' - ' + p.nome + ' (' + p.funcao.toLowerCase() + ')'; }
  function valorTxt(v) { return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  // supervisor 1 = Dourados, supervisor 2 = interior (regra do usuário); outros números não dizem a região
  function regiaoDe(sup) { var n = Number((/^\s*0*(\d+)/.exec(String(sup || '')) || [])[1]); return n === 1 ? 'DOURADOS' : n === 2 ? 'INTERIOR' : ''; }
  function valorCurto(v) { return Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 }); }
  function comQuemMais(p) { return Object.keys(p.com).sort(function (a, b) { return p.com[b] - p.com[a] || Number(a) - Number(b); })[0] || ''; }

  // =====================================================================
  // LEITURA DOS ARQUIVOS
  // =====================================================================
  function cabecalho(linhas, quer) { // acha a linha do cabeçalho; devolve { i, ix: {COLUNA: posição} }
    for (var i = 0; i < Math.min(15, linhas.length); i++) {
      var h = (linhas[i] || []).map(function (x) { return R.norm(x).replace(/\s+/g, '_'); }), ix = {};
      h.forEach(function (c, j) { if (c && ix[c] == null) ix[c] = j; });
      if (quer.every(function (q) { return ix[q] != null; })) return { i: i, ix: ix };
    }
    return null;
  }
  function lerXadrezCaixas(linhas, h) {
    return linhas.slice(h.i + 1).map(function (l) {
      function v(c) { return h.ix[c] == null ? '' : l[h.ix[c]]; }
      var q = numero(v('CAIXAS_TOTAL')), ajs = ['1', '2', '3', '4'].map(function (n) { return Number(v('COD_AJUDANTE_' + n)) || 0; }).filter(Boolean);
      return { mapa: chave(v('MAPA')), data: diaDe(v('DATA')), caixas: q == null ? 0 : Math.round(q), devolucao: numero(v('DEVOLUCAO')), equipe: (Number(v('COD_MOTORISTA')) || 0) + ';' + ajs.join(',') };
    }).filter(function (x) { return x.mapa; });
  }
  function lerBonus(linhas, h, funcao) {
    return linhas.slice(h.i + 1).map(function (l) {
      function v(c) { return h.ix[c] == null ? '' : l[h.ix[c]]; }
      var cpf = String(v('CPF') || '').replace(/\D/g, '');
      return { funcao: funcao, cod: Number(v('COD')) || 0, nome: String(v('NOME') || '').trim(), antiguidade: numero(v('ANTIGUIDADE')) || 0, total: numero(v('TOTAL_CAIXAS')) || 0, valor: numero(v('VALOR_POR_CX')) || 0,
        cpf: cpf ? ('00000000000' + cpf).slice(-11) : '' };
    }).filter(function (x) { return x.cod; });
  }
  // exportação da revenda no BEES (uma linha por cliente): soma Vol_caixas de cada mapa; as linhas com Status "Devolução" vão para a devolução, não para as caixas
  function lerBees(linhas, h) {
    var ms = {}, iM = h.ix.TOUR_DISPLAY_ID_ORIGINAL, iM2 = h.ix.TOUR_DISPLAY_ID;
    linhas.slice(h.i + 1).forEach(function (l) {
      var m = chave(l[iM]) || chave(l[iM2]); if (!m) return;
      var x = ms[m] || (ms[m] = { mapa: m, data: diaDe(l[h.ix.TOUR_DATE]), caixas: 0, devolucao: 0, equipe: '' });
      x[R.norm(l[h.ix.STATUS]) === 'DEVOLUCAO' ? 'devolucao' : 'caixas'] += numero(l[h.ix.VOL_CAIXAS]) || 0;
    });
    return Object.keys(ms).map(function (m) { ms[m].caixas = Math.round(ms[m].caixas); ms[m].devolucao = Math.round(ms[m].devolucao); return ms[m]; });
  }
  function diaDe(v) { // número de dias do Excel ou texto
    if (typeof v === 'number' && v > 30000) return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
    return CF.dataISO(v);
  }
  // TOTAL_CAIXAS (aba resultado: data, mapa, caixas, caixas_devolvidas)
  function lerTotalCaixas(linhas, h) {
    return linhas.slice(h.i + 1).map(function (l) { return { mapa: chave(l[h.ix.MAPA]), data: diaDe(l[h.ix.DATA]), caixas: Math.round(numero(l[h.ix.CAIXAS]) || 0), devolucao: Math.round(numero(l[h.ix.CAIXAS_DEVOLVIDAS]) || 0), equipe: '' }; }).filter(function (x) { return x.mapa; });
  }
  // planilha de Remuneração do mês anterior: só cidade e cluster (o valor vem da lista de cidades do site)
  function lerPaineis(abas) {
    var out = [];
    [['PAINEL DO MOTORISTA', 'MOTORISTA'], ['PAINEL DO AJUDANTE', 'AJUDANTE']].forEach(function (t) {
      var p = abas[t[0]], hp = p && cabecalho(p, ['COD', 'NOME', 'CIDADE_ATENDIMENTO']); if (!hp) return;
      p.slice(hp.i + 1).forEach(function (l) {
        var cod = Number(l[hp.ix.COD]) || 0; if (!cod) return;
        out.push({ funcao: t[1], cod: cod, nome: String(l[hp.ix.NOME] || '').trim(), cidade: String(l[hp.ix.CIDADE_ATENDIMENTO] || '').trim().toUpperCase(), cluster: hp.ix.CLUSTER_DE_ATENDIMENTO == null ? '' : String(l[hp.ix.CLUSTER_DE_ATENDIMENTO] || '').trim() });
      });
    });
    return out;
  }
  // indicadores de cada um: abas IMPUT da planilha de Remuneração ou os arquivos do ranking (Planificador Motorista Rating, Planificador Ajudante, Devolução, Dispersão KM)
  function lerIndicadores(abas) {
    var ps = {};
    // devolução, dispersão e NPS em fração: 0,0194, "1,94%" ou a coluna toda em porcento (1,94)
    function escala(l, h, col, max) {
      var j = h.ix[col], cem = l.slice(h.i + 1).some(function (x) { return !/%/.test(x[j]) && Math.abs(numero(x[j]) || 0) > max; });
      return function (v) { var n = typeof v === 'number' ? v : numero(String(v == null ? '' : v).replace('%', '')); return n == null ? null : /%/.test(v) || cem ? n / 100 : n; };
    }
    function por(f, l, ix, cod, campo, v) {
      var c = Number(l[ix[cod]]) || 0; if (!c || v == null) return;
      var x = ps[f + '|' + c] || (ps[f + '|' + c] = { funcao: f, cod: c, nome: String(l[ix.NOME_MOTORISTA != null ? ix.NOME_MOTORISTA : ix.NOME_AJUDANTE != null ? ix.NOME_AJUDANTE : ix.NOME] || '').trim() }); x[campo] = v;
    }
    Object.keys(abas).forEach(function (n) {
      var l = abas[n], h, col;
      function acha(cod, cols) { return cols.some(function (c) { h = cabecalho(l, [cod, c]); col = c; return h; }); }
      function cada(f, cod, campo, col, ler, mais) { // mais: as outras colunas do arquivo, para o Excel sair igual
        l.slice(h.i + 1).forEach(function (x) {
          por(f, x, h.ix, cod, campo, ler(x[h.ix[col]])); var o = ps[f + '|' + (Number(x[h.ix[cod]]) || 0)];
          if (mais && o) (o.det || (o.det = {}))[campo] = mais.map(function (c) { return h.ix[c] == null ? '' : numero(x[h.ix[c]]) || 0; });
        });
      }
      if ((h = cabecalho(l, ['CODIGO', 'NOME_MOTORISTA', 'NPS_MEDIO_(CIDADES)']))) cada('MOTORISTA', 'CODIGO', 'nps', 'NPS_MEDIO_(CIDADES)', escala(l, h, 'NPS_MEDIO_(CIDADES)', 1));
      else if (acha('MOTORISTA', ['%_DISPERSAO', 'DISPERSAO_KM'])) cada('MOTORISTA', 'MOTORISTA', 'dis', col, escala(l, h, col, 3));
      else if (acha('MOTORISTA', ['%_DEVOLUCAO_PDV', 'DEVOLVIDO_%', 'DEVOLUCAO'])) cada('MOTORISTA', 'MOTORISTA', 'dev', col, escala(l, h, col, 1), ['TOTAL_PDV', 'TOTAL_PDV_ENTREGUE', 'DEVOLVIDO', '%_DEVOLVIDO_BASE_TOTAL']);
      else if ((h = cabecalho(l, ['CODIGO', 'NOME_MOTORISTA', 'RATING', 'AVALIACOES']))) cada('MOTORISTA', 'CODIGO', 'rat', 'RATING', numero, ['AVALIACOES', 'PDV', 'PROMOTOR', 'NEUTRO', 'DETRATOR']);
      else if ((h = cabecalho(l, ['CODIGO', 'NOME_AJUDANTE', 'RATING', 'AVALIACOES']))) cada('AJUDANTE', 'CODIGO', 'rat', 'RATING', numero, ['AVALIACOES', 'PDV', 'PROMOTOR', 'NEUTRO', 'DETRATOR']);
    });
    return Object.keys(ps).map(function (k) { return ps[k]; });
  }
  // mês que está no nome do arquivo ("... Novembro 2.xlsx"); sem o ano, o último que já começou
  function mesDoNome(nome) {
    var n = R.norm(nome), i = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'].reduce(function (a, m, j) { return n.indexOf(m) >= 0 ? j + 1 : a; }, 0);
    if (!i) return '';
    var mm = ('0' + i).slice(-2), y = (/\b(20\d{2})\b/.exec(n) || [])[1], hoje = R.hojeISO();
    return (y || (mm <= hoje.slice(5, 7) ? hoje.slice(0, 4) : Number(hoje.slice(0, 4)) - 1)) + '-' + mm;
  }
  function lerExcel(arquivo) { // só as abas que interessam e no máximo 200.000 linhas (a planilha do RH tem abas com 1 milhão de linhas vazias)
    return new Promise(function (ok, falha) {
      var leitor = new FileReader();
      leitor.onerror = function () { falha(new Error('Não consegui ler ' + arquivo.name)); };
      leitor.onload = function () {
        try {
          if (!raiz.XLSX) throw new Error('A biblioteca de Excel não carregou (sem internet?).');
          var dados = new Uint8Array(leitor.result), nomes = raiz.XLSX.read(dados, { type: 'array', bookSheets: true }).SheetNames, rem = nomes.indexOf('PAINEL DO MOTORISTA') >= 0;
          var quais = rem ? nomes.filter(function (n) { return ['PAINEL DO MOTORISTA', 'PAINEL DO AJUDANTE'].indexOf(n) >= 0 || /^(IMPUT|DISPERSAO)/.test(R.norm(n)); }) : nomes;
          var wb = raiz.XLSX.read(dados, { type: 'array', sheets: quais, sheetRows: rem ? 500 : 200000 }), abas = {};
          quais.forEach(function (n) { if (wb.Sheets[n]) abas[n] = raiz.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }); });
          ok({ rem: rem, abas: abas });
        } catch (e) { falha(e); }
      };
      leitor.readAsArrayBuffer(arquivo);
    });
  }
  function ehTexto(arquivo) { // .csv de verdade; o BEES baixa Excel com o nome .csv
    if (!/\.(csv|txt)$/i.test(arquivo.name)) return Promise.resolve(false);
    return arquivo.slice(0, 2).arrayBuffer().then(function (b) { var u = new Uint8Array(b); return !(u[0] === 0x50 && u[1] === 0x4B); });
  }
  // arquivo → { arquivo, tipo: XADREZ | BONUS | PAINEL | BEES, ... } ou { arquivo, erro }
  function prepararArquivo(arquivo) {
    return ehTexto(arquivo).then(function (texto) { return texto ? CF.lerPlanilhas(arquivo).then(function (a) { return { rem: false, abas: { '': a[0].linhas } }; }) : lerExcel(arquivo); }).then(function (x) {
      var ex = x.rem ? null : PL.ler(x.abas, cabecalho, numero, diaDe); if (ex) return Object.assign({ arquivo: arquivo.name, pessoas: [] }, ex);
      var inds = lerIndicadores(x.abas), mes = mesDoNome(arquivo.name);
      if (x.rem) { var ps = lerPaineis(x.abas); return ps.length ? { arquivo: arquivo.name, tipo: 'PAINEL', pessoas: ps, indicadores: inds, mes: mes } : { arquivo: arquivo.name, erro: 'Não achei as pessoas nos painéis.' }; }
      var out = { arquivo: arquivo.name, caixas: [], pessoas: [] }, bees = [], total = null;
      Object.keys(x.abas).forEach(function (n) {
        var l = x.abas[n], h;
        if ((h = cabecalho(l, ['MAPA', 'CAIXAS_TOTAL', 'COD_MOTORISTA']))) out.caixas = out.caixas.concat(lerXadrezCaixas(l, h));
        else if ((h = cabecalho(l, ['COD', 'TOTAL_CAIXAS', 'VALOR_POR_CX']))) out.pessoas = out.pessoas.concat(lerBonus(l, h, /AJUD|AUX/.test(R.norm(n)) ? 'AJUDANTE' : 'MOTORISTA'));
        else if ((h = cabecalho(l, ['VOL_CAIXAS', 'STATUS', 'TOUR_DISPLAY_ID']))) bees = bees.concat(lerBees(l, h));
        else if (!total && (h = cabecalho(l, ['DATA', 'MAPA', 'CAIXAS', 'CAIXAS_DEVOLVIDAS']))) total = lerTotalCaixas(l, h); // a 1ª aba que serve (resultado)
      });
      if (bees.length) { out.caixas = bees; out.tipo = 'BEES'; return out; }
      if (!out.caixas.length && total) out.caixas = total;
      if (out.caixas.length) { out.tipo = 'XADREZ'; return out; }
      if (out.pessoas.length) {
        out.tipo = 'BONUS';
        var ds = arquivo.name.match(/\d{4}-\d{2}-\d{2}/g) || []; out.ate = ds[1] || '';
        return out;
      }
      if (inds.length) return { arquivo: arquivo.name, tipo: 'INDICADORES', pessoas: [], indicadores: inds, mes: mes };
      var abasX = Object.keys(x.abas).map(function (n) { return x.abas[n]; });
      if (abasX.some(function (l) { return cabecalho(l, ['CODIGO', 'CPF', 'SUPERVISOR_ROTA']) || cabecalho(l, ['CODIGO_MOTORISTA', 'CODIGO_AJUDANTE_1']); })) return { arquivo: arquivo.name, tipo: 'PLACAS', info: 'Não precisa importar aqui: o site já usa o que está em Colaboradores e em Xadrez.' };
      if (abasX.some(function (l) { var c = cabecalho(l, ['PLACA']); return c && Object.keys(c.ix).length < 4; })) return { arquivo: arquivo.name, tipo: 'PLACAS' }; // só a lista de placas: o BEES também tem essa coluna
      return { arquivo: arquivo.name, erro: 'Não reconheci este arquivo. Veja na lista acima os que o site lê.' };
    }).catch(function (e) { return { arquivo: arquivo.name, erro: e.message }; });
  }
  // junta o que vai ser gravado; pessoa que não bate com o cadastro fica de fora e aparece na lista
  function montarEnvio(a, colaboradores, comp, hoje) {
    if (a.tipo === 'METAS') { var mm = {}; Object.keys(a.metas).forEach(function (m) { mm[comp.slice(0, 5) + ('0' + m).slice(-2)] = a.metas[m]; }); return { envio: { arquivo: a.arquivo, metasMes: mm }, fora: [], comp: comp }; }
    if (a.tipo === 'XADREZ' || a.tipo === 'BEES') return { envio: { arquivo: a.arquivo, fonte: a.tipo === 'BEES' ? 'BEES' : 'ARQUIVO', caixas: a.caixas }, fora: [] };
    var cad = {}, fora = [], envio = { arquivo: a.arquivo, pessoas: [], cpfs: [] }, doMes = a.tipo === 'BONUS' ? (a.ate ? a.ate.slice(0, 7) : comp) : '';
    colaboradores.forEach(function (c) { cad[R.norm(c.funcao) + '|' + Number(c.cod)] = c; });
    a.pessoas.forEach(function (p) {
      var c = cad[p.funcao + '|' + p.cod];
      if (!c) { fora.push(p.cod + ' - ' + p.nome + ': não está no cadastro'); return; }
      if (!R.nomesConferem(c.nome, p.nome)) { fora.push(p.cod + ' - ' + p.nome + ': no cadastro esse código é ' + c.nome); return; }
      if (a.tipo === 'PAINEL') { envio.pessoas.push(p); return; }
      envio.pessoas.push({ funcao: p.funcao, cod: p.cod, nome: p.nome, antiguidade: p.antiguidade, ref: a.ate && a.ate < hoje ? a.ate : hoje, valor: p.valor, total_arquivo: p.total, comp_arquivo: doMes });
      if (p.cpf) envio.cpfs.push({ funcao: p.funcao, cod: p.cod, cpf: p.cpf });
    });
    if ((a.indicadores || []).length) {
      envio.comp = doMes = a.mes || comp;
      envio.indicadores = [];
      a.indicadores.forEach(function (p) {
        if (/FICTICIO/.test(R.norm(p.nome))) return;
        var c = cad[p.funcao + '|' + p.cod];
        if (!c || (p.nome && !R.nomesConferem(c.nome, p.nome) && !PL.bateNome(c.nome, p.nome))) { // o Power BI às vezes soma o código (288 vira 1440): vale o nome, se só houver um igual
          var l = colaboradores.filter(function (x) { return R.norm(x.funcao) === p.funcao && p.nome && R.norm(x.nome) === R.norm(p.nome); }); c = l.length === 1 ? l[0] : null;
        }
        if (!c) { if (a.tipo === 'INDICADORES') fora.push(p.cod + ' - ' + p.nome + (cad[p.funcao + '|' + p.cod] ? ': no cadastro esse código é ' + cad[p.funcao + '|' + p.cod].nome : '')); return; }
        envio.indicadores.push({ funcao: p.funcao, cod: Number(c.cod), dev: p.dev, rat: p.rat, dis: p.dis, nps: p.nps, det: p.det });
      });
    }
    return { envio: envio, fora: fora, comp: doMes };
  }

  // =====================================================================
  // EXCEL NO FORMATO DA PLANILHA "REMUNERAÇÃO DISTRIBUIÇÃO URBANA"
  // =====================================================================
  var AZUL = 'FF1F3864', AMAR = 'FFFFFF00', VERDE = 'FF92D050', VERDE_ESC = 'FF548235', LARANJA = 'FFFBE5D6', CINZA = 'FFBFBFBF', VERM = 'FFFF0000', RS = '"R$"\\ #,##0.00', CONTABIL = '_-"R$"\\ * #,##0.00_-;\\-"R$"\\ * #,##0.00_-;_-"R$"\\ * "-"??_-;_-@_-';
  function gerarWorkbook(ExcelJS, d) {
    var MM = d.metas.MOTORISTA, MA = d.metas.AJUDANTE, wb = new ExcelJS.Workbook(), fio = { style: 'hair' }, borda = { top: fio, left: fio, bottom: fio, right: fio };
    wb.creator = 'ROTINA 03.03.03';
    wb.calcProperties.fullCalcOnLoad = true;
    function cel(ws, ref, v, o) {
      var c = ws.getCell(ref); o = o || {};
      if (v !== undefined && v !== null && v !== '') c.value = v;
      c.font = { name: 'Calibri', size: o.t || 9, bold: !!o.b, color: { argb: o.cor || 'FF000000' } };
      if (o.f) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: o.f } };
      if (o.n) c.numFmt = o.n;
      if (o.borda !== false) c.border = borda;
      c.alignment = { horizontal: o.h || 'center', vertical: 'middle', wrapText: !!o.w };
      return c;
    }
    function larg(ws, l) { Object.keys(l).forEach(function (k) { ws.getColumn(k).width = l[k]; }); }
    function F(formula, resultado) { return { formula: formula, result: resultado }; }

    // ---- METAS (indicadores e níveis vêm das metas do site; salário base e vale refeição são os da planilha de novembro) ----
    var m = wb.addWorksheet('METAS', { views: [{ showGridLines: false }] }), TIT = { t: 14, b: 1, f: 'FF44546A', cor: 'FFFFFFFF' }, SUB = { t: 11, b: 1, f: 'FF44546A', cor: 'FFFFFFFF' };
    larg(m, { A: 2.7, B: 31.3, C: 40, D: 10.1, E: 14.3, F: 1.7, G: 24, H: 24, I: 22, J: 17.9 });
    ['B2:J2', 'B4:E4', 'G4:J4', 'G5:G6', 'H5:H6', 'I5:J5', 'B12:E12', 'G12:J12', 'G13:H13', 'I13:J13', 'B19:C19', 'B24:C26'].forEach(function (x) { m.mergeCells(x); });
    cel(m, 'B2', 'COMPOSIÇÃO DA REMUNERAÇÃO DISTRIBUIÇÃO URBANA', { t: 18, b: 1, f: 'FF44546A', cor: 'FFFFFFFF' });
    function quadro(l0, titulo, linhas, soma, fim) {
      cel(m, 'B' + l0, titulo, TIT); ['Indicador', 'Métrica', 'Meta'].forEach(function (t, i) { cel(m, 'BCD'[i] + (l0 + 1), t, SUB); });
      cel(m, 'E' + (l0 + 1), F('SUM(E' + (l0 + 2) + ':E' + fim + ')', soma), Object.assign({ n: CONTABIL }, SUB));
      linhas.forEach(function (x, i) { var l = l0 + 2 + i; cel(m, 'B' + l, x[0], { t: 10, b: 1 }); cel(m, 'C' + l, x[1], { t: 10 }); cel(m, 'D' + l, x[2], { t: 10, n: x[4] }); cel(m, 'E' + l, x[3], { t: 10, n: CONTABIL }); });
    }
    quadro(4, 'Indicadores de Incentivo Motorista Distribuição', [['NPS', 'Região de Atendimento', '> ' + valorCurto(MM.npsMeta) + '%', MM.npsPremio], ['Devolução', '< ou = meta', MM.devMeta / 100, MM.devPremio, '0.00%'], ['Rating', '> ou = meta', MM.ratMeta, MM.ratPremio, '0.00'], ['Dispersão de KM', '< ou = meta (Interior 20% | Dourados 10%)', 0.1, MM.disPremio, '0%']], MM.npsPremio + MM.devPremio + MM.ratPremio + MM.disPremio, 9);
    quadro(12, 'Indicadores de Incentivo Ajudante', [['NPS', 'Região de Atendimento', '> ' + valorCurto(MA.npsMeta) + '%', MA.npsPremio], ['Devolução', '< ou = meta', MA.devMeta / 100, MA.devPremio, '0.00%'], ['Rating', '> ou = meta', MA.ratMeta, MA.ratPremio, '0.00']], MA.npsPremio + MA.devPremio + MA.ratPremio, 16);
    cel(m, 'G4', 'Cluster de Produtividade', TIT); cel(m, 'G5', 'Nível', SUB); cel(m, 'H5', 'Entrega - Ganho Caixa 1/1', Object.assign({ w: 1 }, SUB)); cel(m, 'I5', 'Recolha (Ganho Unitário)', SUB); cel(m, 'I6', 'RGB', SUB); cel(m, 'J6', 'Freezer', SUB);
    NOMES_NIVEL.map(function (n, i) { return [n, MM.niveis[i], d.metas.recolha.rgb[i], d.metas.recolha.freezer[i]]; }).forEach(function (x, i) {
      x.forEach(function (v, j) { cel(m, 'GHIJ'[j] + (7 + i), v, { t: 10, b: !j, n: j ? CONTABIL : '' }); });
    });
    cel(m, 'G12', 'Salário Base', TIT); cel(m, 'G13', 'Motorista', SUB); cel(m, 'I13', 'Auxiliar', SUB);
    [['Nível 1 novo', 1861, 'Nível 1 novo', 1621], ['Nível 2 após 3 meses', 2142, 'Nível 2 Após 6 meses', 1778], ['Nível 3 após 6 meses', 2420, 'Nível 3 após 12 meses', 2010]].forEach(function (x, i) {
      x.forEach(function (v, j) { cel(m, 'GHIJ'[j] + (14 + i), v, { t: 11, n: j % 2 ? CONTABIL : '' }); });
    });
    cel(m, 'B19', 'Vale Refeição', TIT); cel(m, 'B20', 'Atendimento', SUB); cel(m, 'C20', 'Cluster', SUB);
    [['Dourados', 25], ['Rota Sul', 30], ['Rota Norte', 27.5]].forEach(function (x, i) { cel(m, 'B' + (21 + i), x[0], { t: 11, b: 1 }); cel(m, 'C' + (21 + i), x[1], { t: 11, n: CONTABIL }); });
    cel(m, 'B24', 'Valores Pagos por dia trabalhado. Ex: Valor Cluster X dias úteis do proximo mês Subtraídos pelos dias não trabalhados do mês anterior.', { t: 11, w: 1 });

    var ck = wb.addWorksheet('CHECK'); larg(ck, { A: 112.7, B: 9 });
    [['O que fazer', 'Check'], ['Auxiliar - QLP (Consultar se constam novos colaboradores ou exclusão de ex-colaboradores)'], ['Motoristas - QLP (Consultar se constam novos colaboradores ou exclusão de ex-colaboradores)'],
      ['Cidades - Conferencia Valor 0,29 (Residentes de Bataguassu, Mundo Novo)'], ['Validar Incentivos Motoristas'], ['Validar Incentivos Auxiliares (confrontar se indicadores de Devolução estão iguais ao do seu motorista)'],
      ['Recolhas Motorista (Consultar em planilha se estão todos os Colaboradores e Puxar a formula para inclusão)'], ['Recolha Auxiliar  (Consultar em planilha se estão todos os Colaboradores e Puxar a formula para inclusão)'], ['Anotações Recolhas e entregas de Eventos']]
      .forEach(function (l, i) { cel(ck, 'A' + (i + 1), l[0], { t: 11, h: 'left', b: !i, f: i ? '' : AMAR }); cel(ck, 'B' + (i + 1), l[1], { t: 11, b: !i, f: i ? '' : AMAR }); });

    // ---- PAINÉIS ----
    var CAB = { t: 7, b: 1, f: AZUL, cor: 'FFFFFFFF', w: 1 }, CA = { t: 9, b: 1, f: AMAR, w: 1 }, CV = { t: 9, b: 1, f: VERDE, cor: VERM, w: 1 };
    function bloco(ws, c1, c2, titulo, rot, valor, meta, nMeta) {
      ws.mergeCells(c1 + '2:' + c2 + '2'); cel(ws, c1 + '2', titulo, { t: 11, b: 1, f: VERDE_ESC, cor: 'FFFFFFFF' });
      cel(ws, c1 + '3', rot, { t: 10, b: 1, f: LARANJA }); cel(ws, c2 + '3', valor, { t: 10, b: 1, f: LARANJA, n: '0.00' });
      cel(ws, c1 + '4', 'META', { t: 11, b: 1, f: AMAR }); cel(ws, c2 + '4', meta, { t: 11, b: 1, f: AMAR, n: nMeta });
    }
    function linhas5(ws, o) { ws.getRow(5).height = 32.25; Object.keys(o).forEach(function (c) { cel(ws, c + '5', o[c][0], o[c][1]); }); }

    var a = wb.addWorksheet('PAINEL DO MOTORISTA', { views: [{ state: 'frozen', xSplit: 3, ySplit: 5, showGridLines: false }] });
    larg(a, { A: 3.7, B: 11.9, C: 41.7, D: 24.1, E: 25.9, F: 14.9, G: 10.3, H: 10.3, I: 14.7, J: 3, K: 15.4, L: 15.3, M: 2.6, N: 14.7, O: 11.7, P: 3.6, Q: 15, R: 22.3, S: 3.1, T: 14.1, U: 14.1, V: 3.3, W: 13.3, X: 4, Y: 12.3, Z: 3.6, AA: 22, AB: 3, AC: 11, AD: 48.1 });
    bloco(a, 'K', 'L', 'DEVOLUÇÃO PDV TT', 'Pontos Incentivo', MM.devPremio, MM.devMeta / 100, '0.00%'); bloco(a, 'N', 'O', 'RATING MY DELIVER', 'Pontos Incentivo', MM.ratPremio, MM.ratMeta, '0.00');
    bloco(a, 'Q', 'R', 'DISPERSÃO DE KM', 'Pontos Incentivo', MM.disPremio, 'DDOS 10% / INTE 20%'); bloco(a, 'T', 'U', 'NPS', 'Pontos Incentivo', MM.npsPremio, MM.npsMeta / 100, '0%');
    a.mergeCells('AA2:AA3'); cel(a, 'AA2', 'Valor a pagar', { t: 11, b: 1, f: AMAR }); a.mergeCells('AC4:AD4'); cel(a, 'AC4', 'ACRESCIMO OU DESCONTO', { t: 11, b: 1, f: VERM });
    linhas5(a, { B: ['COD', CAB], C: ['NOME', CAB], D: ['CIDADE ATENDIMENTO', CAB], E: ['CLUSTER DE ATENDIMENTO', CAB], F: ['VALOR POR CX', CAB], G: ['N° Viagens', CAB], H: ['CxEntreg', CAB], I: ['Ganho Produtividade', CAB],
      K: ['% Dev PDV TT', CA], L: ['Pontos Atingidos', CA], N: ['Rating', CA], O: ['Pontos Atingidos', CA], Q: ['% Dispersão', CA], R: ['Pontos Atingidos', CA], T: ['% NPS', CA], U: ['Pontos Atingidos', CA],
      W: ['Combustível', { t: 10, b: 1, f: VERDE }], Y: ['Recolhas', CV], AA: ['Total Incentivo + Produtividade', CV], AC: ['Valor', { t: 11, b: 1, f: VERM }], AD: ['JUSTIFICATIVA', { t: 11, b: 1, f: VERM }] });
    d.motoristas.forEach(function (p, i) {
      var l = 6 + i, B = 'B' + l, G9 = { t: 10, b: 1, f: CINZA }, L9 = { t: 10, b: 1, f: LARANJA }, V9 = { t: 10, b: 1, f: VERDE, n: RS };
      function busca(aba, faixa, col, v) { var b = 'VLOOKUP(' + B + ",'" + aba + "'!" + faixa + ',' + col + ',0)'; return F('IFERROR(IF(' + b + '="","",' + b + '),"")', tem(v) ? Number(v) : ''); } // célula vazia fica vazia, não vira 0
      cel(a, B, p.cod, { n: '0' }); cel(a, 'C' + l, p.nome, { h: 'left' }); cel(a, 'D' + l, p.cidade, { h: 'left' }); cel(a, 'E' + l, p.cluster, { h: 'left' });
      cel(a, 'F' + l, p.fixo || p.valorCidade ? p.valor : F('IFERROR(VLOOKUP(' + B + ",'CX MOTORISTA'!B:F,5,0),0)", p.valor), { n: RS });
      cel(a, 'G' + l, F('ROUNDUP(H' + l + '/320,0)', Math.ceil(p.caixas / 320)));
      cel(a, 'H' + l, F('IFERROR(VLOOKUP(' + B + ",'CX MOTORISTA'!$B:$E,4,0),0)", p.caixas), { cor: VERM, n: '0.0' });
      cel(a, 'I' + l, F('(H' + l + '*F' + l + ')', p.caixas * p.valor), { f: VERDE, n: CONTABIL });
      // indicador vazio vale 0: na planilha antiga, NPS em branco pagava o incentivo
      cel(a, 'K' + l, busca('IMPUT Devolução Motorista', 'A:F', 6, p.premios.dev), Object.assign({ n: '0.00%' }, G9)); cel(a, 'L' + l, F('IF(ISNUMBER(K' + l + '),IF(K' + l + '<=$L$4,$L$3,0),0)', p.premios.pDev), Object.assign({ n: '0.00' }, L9));
      cel(a, 'N' + l, busca('IMPUT Rating Motorista', 'A:W', 11, p.premios.rat), Object.assign({ n: '0.00' }, G9)); cel(a, 'O' + l, F('IF(ISNUMBER(N' + l + '),IF(N' + l + '>=$O$4,$O$3,0),0)', p.premios.pRat), Object.assign({ n: '0.00' }, L9));
      cel(a, 'Q' + l, busca('DISPERSÃO DE KM', 'A:C', 3, p.premios.dis), Object.assign({ n: '0.00%' }, L9)); cel(a, 'R' + l, F('IF(AND(ISNUMBER(Q' + l + '),OR(E' + l + '="DOURADOS",E' + l + '="INTERIOR")),IF(Q' + l + '<=IF(E' + l + '="DOURADOS",10%,20%),$R$3,0),0)', p.premios.pDis), Object.assign({ n: RS }, L9));
      cel(a, 'T' + l, busca('IMPUT NPS', 'A:H', 8, p.premios.nps), Object.assign({ n: '0%' }, L9)); cel(a, 'U' + l, F('IF(ISNUMBER(T' + l + '),IF(T' + l + '>=$U$4,$U$3,0),0)', p.premios.pNps), Object.assign({ n: RS }, L9));
      cel(a, 'W' + l, p.comb || null, V9); cel(a, 'Y' + l, p.recolha || null, V9); cel(a, 'AC' + l, p.ajuste || null, Object.assign({ n: RS }, L9)); cel(a, 'AD' + l, p.justificativa || null, L9);
      cel(a, 'AA' + l, F('I' + l + '+L' + l + '+O' + l + '+W' + l + '+Y' + l + '+AC' + l + '+R' + l + '+U' + l, p.total), V9);
    });

    var j = wb.addWorksheet('PAINEL DO AJUDANTE', { views: [{ state: 'frozen', xSplit: 3, ySplit: 5, showGridLines: false }] });
    larg(j, { A: 7, B: 11, C: 39.6, D: 25.9, E: 12.7, F: 9.9, G: 11, H: 15, I: 3, J: 13.7, K: 13.7, L: 3, M: 12.9, N: 12.9, O: 3, P: 14.1, Q: 15.4, R: 3.1, S: 15.6, T: 2.1, U: 18.6, V: 3.3, W: 12.4, X: 49.9 });
    bloco(j, 'J', 'K', 'DEVOLUÇÃO PDV TT', 'Valor Incentivo', MA.devPremio, MA.devMeta / 100, '0.00%'); bloco(j, 'M', 'N', 'RATING MY DELIVER', 'Valor Incentivo', MA.ratPremio, MA.ratMeta, '0.00'); bloco(j, 'P', 'Q', 'NPS', 'Valor Incentivo', MA.npsPremio, MA.npsMeta / 100, '0%');
    j.mergeCells('U2:U3'); cel(j, 'U2', 'Valor a pagar', { t: 11, b: 1, f: AMAR }); j.mergeCells('W4:X4'); cel(j, 'W4', 'ACRESCIMO OU DESCONTO', { t: 11, b: 1, f: VERM });
    linhas5(j, { A: ['MOT', CAB], B: ['COD', CAB], C: ['NOME', CAB], D: ['CIDADE ATENDIMENTO', CAB], E: ['VALOR POR CX', CAB], F: ['N° Viagens', CAB], G: ['CxEntreg', CAB], H: ['Ganho Produtividade', CAB],
      J: ['% Dev PDV TT', CA], K: ['Incentivo', CA], M: ['Rating', CA], N: ['Incentivo', CA], P: ['NPS', CA], Q: ['INCENTIVO', CA], S: ['Recolhas', CV], U: ['Total Incentivo + Produtividade', CV], W: ['Valor', { t: 11, b: 1, f: VERM }], X: ['JUSTIFICATIVA', { t: 11, b: 1, f: VERM }] });
    d.ajudantes.forEach(function (p, i) {
      var l = 6 + i, G9 = { t: 9, b: 1, f: CINZA }, L9 = { t: 9, b: 1, f: LARANJA }, V9 = { t: 9, b: 1, f: VERDE, n: RS }, mt = comQuemMais(p);
      function doMot(col, v) { return F('IFERROR(VLOOKUP(A' + l + ",'PAINEL DO MOTORISTA'!B:U," + col + ',0),"")', tem(v) ? Number(v) : ''); }
      cel(j, 'A' + l, mt ? Number(mt) : null, { borda: false }); cel(j, 'B' + l, p.cod); cel(j, 'C' + l, p.nome, { h: 'left' }); cel(j, 'D' + l, p.cidade, { h: 'left' });
      cel(j, 'E' + l, p.fixo || p.valorCidade ? p.valor : F('IFERROR(VLOOKUP(B' + l + ",'CX AJUDANTES'!B:F,5,0),0)", p.valor), { n: RS });
      cel(j, 'F' + l, F('ROUNDUP(G' + l + '/320,0)', Math.ceil(p.caixas / 320))); cel(j, 'G' + l, F('IFERROR(VLOOKUP(B' + l + ",'CX AJUDANTES'!B:E,4,0),0)", p.caixas), { cor: VERM, n: '0.0' });
      cel(j, 'H' + l, F('G' + l + '*E' + l, p.caixas * p.valor), { f: VERDE, n: RS });
      cel(j, 'J' + l, doMot(10, p.premios.dev), Object.assign({ n: '0.00%' }, G9)); cel(j, 'K' + l, F('IF(ISNUMBER(J' + l + '),IF(J' + l + '<=$K$4,$K$3,0),0)', p.premios.pDev), Object.assign({ n: '0.00' }, L9));
      cel(j, 'M' + l, F('IFERROR(IF(VLOOKUP(B' + l + ",'IMPUT Rating Auxiliar'!A:X,11,0)=\"\",\"\",VLOOKUP(B" + l + ",'IMPUT Rating Auxiliar'!A:X,11,0)),\"\")", tem(p.premios.rat) ? Number(p.premios.rat) : ''), Object.assign({ n: '0.00' }, G9)); cel(j, 'N' + l, F('IF(ISNUMBER(M' + l + '),IF(M' + l + '>=$N$4,$N$3,0),0)', p.premios.pRat), Object.assign({ n: '0.00' }, L9));
      cel(j, 'P' + l, F('IFERROR(VLOOKUP(B' + l + ",'IMPUT NPS AJUDANTE'!A:C,3,0),IFERROR(VLOOKUP(A" + l + ",'PAINEL DO MOTORISTA'!B:U,19,0),\"\"))", tem(p.premios.nps) ? Number(p.premios.nps) : ''), Object.assign({ n: '0%' }, L9)); cel(j, 'Q' + l, F('IF(ISNUMBER(P' + l + '),IF(P' + l + '>=$Q$4,$Q$3,0),0)', p.premios.pNps), Object.assign({ n: RS }, L9));
      cel(j, 'S' + l, p.recolha || null, V9); cel(j, 'W' + l, p.ajuste || null, Object.assign({ n: RS }, L9)); cel(j, 'X' + l, p.justificativa || null, L9);
      cel(j, 'U' + l, F('H' + l + '+K' + l + '+N' + l + '+Q' + l + '+S' + l + '+W' + l, p.total), V9);
    });

    // ---- CX MOTORISTA / CX AJUDANTES: mesmas colunas dos arquivos de bônus de caixas ----
    [['CX MOTORISTA', d.motoristas], ['CX AJUDANTES', d.ajudantes]].forEach(function (t) {
      var ws = wb.addWorksheet(t[0]); larg(ws, { A: 14, B: 8, C: 38, D: 14, E: 15, F: 15, G: 15 });
      ['CPF', 'COD', 'NOME', 'ANTIGUIDADE', 'TOTAL_CAIXAS', 'VALOR_POR_CX', 'PONTOS_TOTAL'].forEach(function (h, i) { cel(ws, 'ABCDEFG'[i] + 1, h, { t: 11, b: 1, h: 'left' }); });
      t[1].forEach(function (p, i) {
        [String(p.cpf || '').replace(/^0+/, ''), p.cod, p.nome, p.antiguidade, p.caixas, p.valorNivel || p.valor].forEach(function (v, k) { cel(ws, 'ABCDEF'[k] + (i + 2), v, { t: 11, h: k === 0 || k === 2 ? 'left' : 'right' }); });
        cel(ws, 'G' + (i + 2), F('E' + (i + 2) + '*F' + (i + 2), p.caixas * (p.valorNivel || p.valor)), { t: 11, h: 'right', n: '0.00' });
      });
    });
    // ---- abas dos indicadores: com o que já está no site; o que faltar é só colar ----
    var RT = ['Avaliações', 'PDV', 'Promotor', 'Neutro', 'Detrator', '% Promotor', '% Neutro', '% Detrator', 'Rating', 'Meta', 'GAP'];
    [['IMPUT Rating Motorista', ['Código', 'Nome Motorista'].concat(RT), 'rat', 11, d.motoristas], ['DISPERSÃO DE KM', ['Motorista', 'Nome Motorista', '% Dispersão'], 'dis', 3, d.motoristas],
      ['IMPUT Devolução Motorista', ['Motorista ', 'Nome', 'Total PDV', 'Total PDV Entregue', 'Devolvido', '% Devolução PDV', 'Meta - Devolução PDV', 'GAP Devolução PDV', '% Devolvido Base Total'], 'dev', 6, d.motoristas],
      ['IMPUT NPS', ['Código', 'Nome Motorista', 'SD', 'Rating', 'Meta Rating', '% Devolução', 'Meta Devolução', 'NPS Médio (cidades)'], 'nps', 8, d.motoristas], ['IMPUT Rating Auxiliar', ['Código', 'Nome Ajudante'].concat(RT), 'rat', 11, d.ajudantes],
      ['IMPUT Devolução Auxiliar', ['Ajudante', 'Nome Ajudante', 'PDV', 'Dev.', '% Dev.']], ['IMPUT NPS AJUDANTE', ['Ajudante', 'Nome Ajudante', 'NPS Médio (cidades)'], 'npsAj', 3, d.ajudantes]].forEach(function (t) {
      var ws = wb.addWorksheet(t[0]);
      t[1].forEach(function (h, i) { var c = ws.getCell(1, i + 1); c.value = h; c.font = { name: 'Calibri', size: 11, bold: true }; ws.getColumn(i + 1).width = Math.max(12, h.length + 3); });
      var k = t[2] === 'npsAj' ? 'nps' : t[2];
      (t[4] || []).filter(function (p) { return tem(p.premios[k]) && (t[2] !== 'npsAj' || p.premios.npsProprio); }).forEach(function (p, i) {
        var x = p.premios, r = (p.det || {})[k] || [], M = d.metas[p.funcao], v = Number(x[k]), P = '0.00%', q = [p.cod, p.nome];
        // colunas como no arquivo de origem: [valor, formato]
        if (k === 'rat') q = q.concat(r.length ? [r[0], r[1], r[2], r[3], r[4], [r[0] ? r[2] / r[0] : 0, P], [r[0] ? r[3] / r[0] : 0, P], [r[0] ? r[4] / r[0] : 0, P]] : ['', '', '', '', '', '', '', ''], [[v, '0.00'], [M.ratMeta, '0.00'], [v - M.ratMeta, '0.00']]);
        else if (k === 'dev') q = q.concat(r.length ? [r[0], r[1], r[2]] : ['', '', ''], [[v, P], [M.devMeta / 100, P], [v - M.devMeta / 100, P]], r.length ? [[r[3], P]] : []);
        else if (t[2] === 'nps') q = q.concat([p.regiao === 'DOURADOS' ? 'SD 1' : p.regiao === 'INTERIOR' ? 'SD 2' : '', tem(x.rat) ? [Number(x.rat), '0.00'] : '', [M.ratMeta, '0.00'], tem(x.dev) ? [Number(x.dev), P] : '', [M.devMeta / 100, P], [v, '0.0%']]);
        else q.push([v, k === 'dis' ? P : '0.0%']);
        q.forEach(function (y, c) { if (y === '') return; var ce = ws.getCell(i + 2, c + 1); ce.value = Array.isArray(y) ? y[0] : y; if (Array.isArray(y)) ce.numFmt = y[1]; });
      });
    });
    return wb;
  }

  // =====================================================================
  // TELA
  // =====================================================================
  var X = null, V = { aba: 'MOTORISTA', busca: '', aberto: {}, so: '', lado: null, dig: {} }; // X: ferramentas do app.js; V: estado da tela
  var TIPOS_AVISO = { SEM_CAIXA: 'Mapas sem caixas', EQUIPE: 'Equipe diferente do arquivo', FORA: 'No arquivo e fora da ROTINA', SEM_CODIGO: 'Mapas sem motorista ou pessoa sem código', TOTAL: 'Total diferente do arquivo', SEM_VALOR: 'Pessoas sem valor ou sem cadastro', SEM_ADMISSAO: 'Pessoas sem admissão no cadastro', SEM_CIDADE: 'Pessoas do interior sem cidade no cadastro', RECOLHA: 'Recolhas para conferir', INDICADOR: 'Pessoas sem algum indicador', NIVEL: 'Valor pela admissão diferente do arquivo', VERIFICAR: 'Mapas em VERIFICAR ou OCULTO' };
  function dm(d) { return d ? R.dataBR(d) : ''; }

  // ---- leitura: o último resultado aparece na hora e o servidor é lido por trás
  var GUARDA = 'rotina030303_rem'; // só nesta aba do navegador; some ao sair
  function guardar(este) { try { sessionStorage.setItem(GUARDA, JSON.stringify({ comp: este.comp, em: este.em, dados: este.dados })); } catch (e) { /* sem espaço: só não abre na hora depois de recarregar a página */ } }
  function guardado(comp) { try { var g = JSON.parse(sessionStorage.getItem(GUARDA) || 'null'); return g && g.comp === comp && g.dados && g.dados.caixas ? g : null; } catch (e) { return null; } }
  function buscar(S, p) {
    var antes = S.rem && S.rem.comp === S.comp && S.rem.dados ? S.rem : guardado(S.comp), este = S.rem = { comp: S.comp, carregando: true, salvou: !!(S.rem && S.rem.salvou) };
    if (antes) { este.dados = antes.dados; este.em = antes.em; este.zer = antes.zer; este.zerPed = antes.zerPed; }
    var txt = antes ? JSON.stringify(antes.dados) : '';
    raiz.Api.remuneracao(p.de, p.ate).then(function (d) {
      este.mudou = JSON.stringify(d) !== txt; este.em = Date.now();
      if (este.mudou) { este.dados = d; este.zer = null; }
      guardar(este);
    }).catch(function (e) { este.erro = e.message; este.em = este.em || 0; este.tentou = Date.now(); })
      .then(function () {
        este.carregando = false; var salvou = este.salvou; este.salvou = false;
        if (S.rem !== este || S.tela !== 'remuneracao' || !X) return;
        if (este.dados && X.$('#rmEstado') && !salvou && (!este.mudou || digitando())) { este.novos = este.mudou; estado(); } else tela(X);
      });
  }
  // chamado depois que o site abre: quando a pessoa clicar em Remuneração já está pronto
  function adiantar(S, p) {
    if (!S.sessao || ['ADMIN', 'GESTOR'].indexOf(S.sessao.usuario.perfil) < 0 || S.tela === 'remuneracao') return;
    if (!S.rem || S.rem.comp !== S.comp || S.rem.velho) buscar(S, p);
  }
  function digitando() { // não redesenha por cima de quem está digitando
    var f = document.activeElement, c = X.$('#rmCorpo'), m = X.$('#modal');
    return !!(c && f && c.contains(f) && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) || !!(m && !m.hidden) || X.$$('[data-rm-zq]').some(function (i) { return i.value; });
  }
  function estado() {
    var el = X.$('#rmEstado'), r = X.S.rem; if (!el) return;
    var h = r.em ? new Date(r.em).toTimeString().slice(0, 5) : '';
    el.innerHTML = r.carregando ? '<span class="rm-gira"></span>' + (r.salvou ? 'Salvo. Atualizando os números…' : 'Números das ' + h + '. Conferindo se algo mudou…')
      : r.novos ? 'Chegaram números novos. <button class="btn pequeno" id="rmNovos">Mostrar</button>'
        : r.erro ? '<span class="px-st dif">Não consegui atualizar</span> Mostrando os números das ' + h + '. ' + X.esc(r.erro) : 'Atualizado às ' + h;
    if (X.$('#rmNovos')) X.$('#rmNovos').addEventListener('click', function () { r.novos = false; tela(X); });
    var c = X.$('#rmCorpo'); if (c) c.classList.toggle('rm-espera', !!(r.carregando && r.salvou));
  }

  function tela(ferramentas) {
    X = ferramentas;
    var S = X.S, p = X.periodo(), comp = S.comp;
    if (S.sessao.usuario.perfil !== 'ADMIN' && S.sessao.usuario.perfil !== 'GESTOR') { X.$('#conteudo').innerHTML = '<div class="pagina">Só Administrador e Gestor veem a remuneração.</div>'; return; }
    if (!S.rem || S.rem.comp !== comp || S.rem.velho || (!S.rem.carregando && Date.now() - Math.max(S.rem.em || 0, S.rem.tentou || 0) > 3 * 60000)) buscar(S, p);
    S.rem.novos = false;
    var topo = '<div class="ferr-simples"><div><h2 style="margin:0;font-size:18px">Remuneração por caixas</h2><p class="conf-ajuda">Mapas da ROTINA de ' + dm(p.de) + ' a ' + dm(p.ate) + ' x caixas de cada mapa x valor por caixa da pessoa. Só Administrador e Gestor veem.</p></div>' +
      '<div class="acoes"><button class="btn azul" id="rmImp">' + X.icone('subir') + 'Importar arquivos do mês</button><button class="btn" id="rmExp">' + X.icone('baixar') + 'Exportar planilha de Remuneração</button><button class="btn" id="rmCx">' + X.icone('baixar') + 'Exportar caixas por mapa</button><button class="btn" id="rmMetas">Metas e valores</button><button class="btn" id="rmAtu">Atualizar</button></div></div>';
    if (!S.rem.dados) {
      X.$('#conteudo').innerHTML = '<div class="pagina">' + topo + (S.rem.erro ? '<div class="conf-erro"><b>Não consegui carregar.</b><br>' + X.esc(S.rem.erro) + '</div>' : '<div class="carregando">Somando as caixas…</div>') + '</div>';
      ligarTopo(null); return;
    }
    function contas() { return calcular(S.dados.registros, PL.dados(S.rem.dados, comp), S.dados.colaboradores, p.de, p.ate); }
    var d = contas(); V.contas = contas;
    d.pessoas.forEach(function (x) { if (x.totalArquivo != null && x.totalArquivo !== x.caixasComparar) d.avisos.push({ tipo: 'TOTAL', mapa: '', data: '', txt: nomeDe(x) + ': ' + X.num(x.caixasComparar) + ' caixas no site, nos mesmos mapas, e ' + X.num(x.totalArquivo) + ' no arquivo' }); });
    function soma(l, k) { return l.reduce(function (a, x) { return a + x[k]; }, 0); }
    var semCx = d.avisos.filter(function (a) { return a.tipo === 'SEM_CAIXA'; }).length, prov = d.mapas.filter(function (m) { return m.fonte === '031120'; }).length;
    var kp = [[X.num(d.mapas.length), 'Mapas no período'], [X.num(soma(d.mapas, 'caixas')), 'Caixas entregues'], [X.moeda(soma(d.motoristas, 'total')), 'Motoristas'], [X.moeda(soma(d.ajudantes, 'total')), 'Ajudantes'], [semCx, 'Mapas sem caixas'], [d.avisos.length, 'Itens para conferir']];
    var abas = [['MOTORISTA', 'Motoristas (' + d.motoristas.length + ')'], ['AJUDANTE', 'Ajudantes (' + d.ajudantes.length + ')'], ['PLANILHA', 'Planilha (ver e editar)'], ['MAPAS', 'Caixas por mapa'], ['ZERADAS', 'Caixas zeradas (' + semCaixa(d).length + ')'], ['RECOLHAS', 'Recolhas (' + d.recolhas.length + ')'], ['CONFERIR', 'Conferir (' + d.avisos.length + ')']];
    X.$('#conteudo').innerHTML = '<div class="pagina">' + topo + '<div id="rmEstado" class="rm-estado" role="status"></div>' +
      '<div class="cartoes rm-kpis">' + kp.map(function (k, i) { return '<div class="cartao' + (i > 3 && k[0] ? ' erro' : '') + '"><span>' + k[1] + '</span><b>' + k[0] + '</b></div>'; }).join('') + '</div>' +
      (prov ? '<div class="px-alerta">' + prov + ' mapa(s) estão com as caixas da 03.11.20, que são provisórias. Importe o xadrez com caixas ou o arquivo do BEES desses dias.</div>' : '') +
      '<div class="px-alerta">' + (d.temIndicadores ? 'Total = produtividade (caixas x valor) + <b>adicionais</b> de devolução, rating, dispersão e NPS + <b>recolhas</b> + combustível e acréscimos. Metas deste mês: devolução até ' + valorTxt(d.metas.MOTORISTA.devMeta) + '% e rating de ' + valorTxt(d.metas.MOTORISTA.ratMeta) + ' ou mais. Os adicionais contam o mês fechado de ' + R.nomeCompetencia(d.comp) + ', do dia 1º ao último.' : '<b>Os adicionais estão zerados</b>: faltam os indicadores deste mês. Use <b>Importar arquivos do mês</b> ou digite na aba Planilha.') + '</div>' +
      '<div class="rm-barra"><div class="chips">' + abas.map(function (a) { return '<button class="chip' + (V.aba === a[0] ? ' ativo' : '') + '" data-rm-aba="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      '<input id="rmBusca" type="search" placeholder="Código, nome ou mapa" aria-label="Buscar" value="' + X.esc(V.busca) + '"></div><div id="rmCorpo"></div></div>';
    ligarTopo(d);
    X.$$('[data-rm-aba]').forEach(function (b) { b.addEventListener('click', function () { V.aba = b.dataset.rmAba; tela(X); }); });
    X.$('#rmBusca').addEventListener('input', function () { V.busca = this.value; corpo(d); });
    corpo(d); estado();
  }
  function bate(texto) { return !V.busca || R.norm(texto).indexOf(R.norm(V.busca)) >= 0; }

  function corpo(d) {
    var el = X.$('#rmCorpo'), esc = X.esc;
    if (V.aba === 'PLANILHA') {
      PL.grade(el, { d: d, X: X, calcular: V.contas, bate: bate, recarregar: recarregar });
    } else if (V.aba === 'MAPAS') {
      var ms = d.mapas.filter(function (m) { return (!V.so || (V.so === 'SEM' ? zerado(m) : V.so === 'DEV' ? m.dev > 0 : m.fonte === '031120')) && bate([m.mapa, m.placa].concat(m.equipe.map(function (x) { return x.c + ' ' + x.n; })).join(' ')); });
      el.innerHTML = '<div class="chips" style="padding:0 0 10px">' + [['', 'Todos'], ['SEM', 'Sem caixas'], ['DEV', 'Com devolução'], ['PROV', 'Provisórias (03.11.20)']].map(function (s) { return '<button class="chip' + (V.so === s[0] ? ' ativo' : '') + '" data-rm-so="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
        '<p class="conf-ajuda" style="margin-top:0">Caixas total são as entregues, já sem a devolução. É esse número que conta para o motorista e os ajudantes.</p>' +
        '<div class="tabela-wrap"><table class="lista"><tr><th>Data</th><th>Mapa</th><th class="px-r">Caixas total</th><th class="px-r">Devolução</th><th>Motorista 1</th><th>Motorista 2</th><th>Ajudante 1</th><th>Ajudante 2</th><th>Ajudante 3</th><th>Placa</th><th>De onde veio</th><th></th></tr>' + ms.map(function (m) {
          function quem(s, vazio) { return '<td>' + (m.equipe.filter(function (x) { return s.indexOf(x.s) >= 0; }).map(function (x) { return esc(x.c + ' - ' + x.n) + (x.f === 'MOTORISTA' && x.s.indexOf('aj') === 0 ? ' <small>(motorista)</small>' : ''); }).join('<br>') || vazio || '-') + '</td>'; }
          return '<tr><td>' + dm(m.data) + '</td><td><b>' + esc(m.mapa) + '</b></td><td class="px-r"><b>' + (m.caixas ? X.num(m.caixas) : m.dev > 0 ? '0 <small>(tudo devolvido)</small>' : '<span class="px-st dif">0</span>') + '</b></td>' + celDev(m) +
            quem(['mot'], '<span class="px-st dif">Sem motorista</span>') + quem(['mot2']) + quem(['aj1']) + quem(['aj2']) + quem(['aj3', 'aj4']) + '<td>' + esc(m.placa) + '</td><td>' + (FONTES[m.fonte] || 'Nenhum arquivo') + '</td><td>' + (X.podeEditar(m.data) ? '<button class="btn pequeno" data-rm-mapa="' + m.mapa + '">Corrigir caixas</button>' : '') + '</td></tr>';
        }).join('') + (ms.length ? '' : '<tr><td colspan="12">Nenhum mapa.</td></tr>') + '</table></div>';
      X.$$('[data-rm-so]').forEach(function (b) { b.addEventListener('click', function () { V.so = b.dataset.rmSo; corpo(d); }); });
    } else if (V.aba === 'ZERADAS') {
      telaZeradas(el, d);
    } else if (V.aba === 'RECOLHAS') {
      raiz.Recolhas.corpo(el, d, Object.assign({}, X, { recarregar: recarregar, baixar: baixar }), bate);
    } else if (V.aba === 'CONFERIR') {
      el.innerHTML = Object.keys(TIPOS_AVISO).map(function (t) {
        var l = d.avisos.filter(function (a) { return a.tipo === t && bate(a.mapa + ' ' + a.txt); }); if (!l.length) return '';
        return '<h3 class="px-sub">' + TIPOS_AVISO[t] + ' (' + l.length + ')</h3><div class="tabela-wrap" style="max-height:none"><table class="lista">' + l.map(function (a) {
          return '<tr>' + (a.mapa || a.data ? '<td style="width:90px">' + dm(a.data) + '</td><td style="width:80px"><b>' + esc(a.mapa) + '</b></td>' : '<td colspan="2" style="width:170px"></td>') + '<td>' + esc(a.txt) + '</td><td style="width:140px">' +
            (t === 'SEM_CAIXA' && a.mapa && X.podeEditar(a.data) ? '<button class="btn pequeno" data-rm-mapa="' + a.mapa + '">Corrigir caixas</button>' : '') + '</td></tr>';
        }).join('') + '</table></div>';
      }).join('') || '<p>Nada para conferir.</p>';
    } else {
      var l = (V.aba === 'AJUDANTE' ? d.ajudantes : d.motoristas).filter(function (p) { return bate(p.cod + ' ' + p.nome + ' ' + p.cidade); });
      el.innerHTML = '<div class="tabela-wrap"><table class="lista"><tr><th>Cód</th><th>Nome</th><th>Cidade</th><th class="px-r">Mapas</th><th class="px-r">Caixas</th><th class="px-r">Valor por caixa</th><th class="px-r">Produtividade</th><th class="px-r">Adicionais</th><th class="px-r">Recolhas</th><th class="px-r">Total</th><th>Caixas do arquivo</th><th></th></tr>' + l.map(function (p) {
        var h = '<tr><td><b>' + p.cod + '</b></td><td>' + esc(p.nome) + (p.semCadastro ? ' <small class="px-semcpf">fora do cadastro</small>' : '') + '</td><td>' + esc(p.cidade) + '</td><td class="px-r">' + p.mapas.length + '</td><td class="px-r"><b>' + X.num(p.caixas) + '</b></td>' +
          '<td class="px-r">' + (p.valor ? X.moeda(p.valor) + '<small class="px-quando">' + (p.valorDe === 'fixo' ? 'valor fixo' : p.valorDe === 'cidade' ? 'pela cidade' : p.valorDe === 'admissao' ? NOMES_NIVEL[p.nivel].slice(0, 8) + ' · ' + X.num(p.antiguidade) + ' dias' : 'do arquivo, sem admissão') + '</small>' : '<span class="px-st dif">Falta</span>') + '</td><td class="px-r">' + X.moeda(p.ganho) + '</td><td class="px-r">' + X.moeda(p.premio) + '</td><td class="px-r">' + X.moeda(p.recolha) + '</td><td class="px-r"><b>' + X.moeda(p.total) + '</b></td>' +
          '<td>' + (p.totalArquivo == null ? '<span class="px-st pend">Sem arquivo</span>' : p.totalArquivo === p.caixasComparar ? '<span class="px-st ok">Bate</span>' : '<span class="px-st dif">' + X.num(p.totalArquivo) + ' no arquivo, ' + X.num(p.caixasComparar) + ' aqui</span>') + '</td>' +
          '<td style="white-space:nowrap"><button class="btn pequeno" data-rm-ver="' + p.chave + '">' + (V.aberto[p.chave] ? 'Fechar' : 'Ver mapas') + '</button> <button class="btn pequeno" data-rm-pes="' + p.chave + '">Editar</button></td></tr>';
        if (V.aberto[p.chave]) h += '<tr class="px-det"><td colspan="12">' + linhaPremios(p, d.metas[p.funcao]) + (p.recolhas.length ? '<p class="conf-ajuda">Recolhas: ' + X.num(p.rgb) + ' caixas de RGB x ' + X.moeda(p.recRgb) + ' + ' + X.num(p.freezers) + ' freezer(s) x ' + X.moeda(p.recFreezer) + ' = <b>' + X.moeda(p.recolha) + '</b></p>' : '') + '<table class="px-viagens"><tr><th>Data</th><th>Mapa</th><th>Placa</th><th>Função no mapa</th><th class="px-r">Caixas total</th><th class="px-r">Devolução</th><th class="px-r">Valor</th></tr>' + p.mapas.map(function (m) {
          return '<tr><td>' + dm(m.data) + '</td><td><b>' + m.mapa + '</b></td><td>' + esc(m.placa) + '</td><td>' + m.como + '</td><td class="px-r">' + X.num(m.caixas) + (m.fonte === '031120' ? ' <small>(provisória)</small>' : '') + '</td>' + celDev(m) + '<td class="px-r">' + X.moeda(m.caixas * p.valor) + '</td></tr>';
        }).join('') + '</table></td></tr>';
        return h;
      }).join('') + (l.length ? '' : '<tr><td colspan="12">Ninguém encontrado.</td></tr>') + '</table></div>';
      X.$$('[data-rm-ver]').forEach(function (b) { b.addEventListener('click', function () { V.aberto[b.dataset.rmVer] = !V.aberto[b.dataset.rmVer]; corpo(d); }); });
      X.$$('[data-rm-pes]').forEach(function (b) { b.addEventListener('click', function () { formPessoa(d.pessoas.filter(function (p) { return p.chave === b.dataset.rmPes; })[0]); }); });
    }
    X.$$('[data-rm-mapa]').forEach(function (b) { b.addEventListener('click', function () { formCaixas(d.mapas.filter(function (m) { return m.mapa === b.dataset.rmMapa; })[0]); }); });
  }
  // ---- Caixas zeradas: 03.11.20 x BEES lado a lado, para digitar a quantidade
  function zerado(m) { return !m.caixas && !(m.dev > 0) && m.fonte !== 'MANUAL'; }
  function semCaixa(d) { return d.mapas.filter(zerado); }
  function telaZeradas(el, d) {
    var S = X.S, esc = X.esc, este = S.rem, zer = semCaixa(d), prov = d.mapas.filter(function (m) { return m.fonte === '031120'; }), todos = zer.concat(prov);
    if (!todos.length) { el.innerHTML = '<p>Nenhum mapa com caixas zeradas neste período.</p>'; return; }
    if (este.zer && todos.some(function (m) { return !este.zerPed[m.mapa]; })) este.zer = null; // entrou mapa novo depois da busca
    if (!este.zer) {
      el.innerHTML = '<div class="carregando">Procurando os mapas na 03.11.20 e no BEES…</div>';
      if (!este.zerPede) {
        este.zerPede = true; este.zerPed = {}; todos.forEach(function (m) { este.zerPed[m.mapa] = 1; });
        raiz.Api.remZeradas(todos.map(function (m) { return m.mapa; })).then(function (r) { este.zer = r; }).catch(function (e) { este.zerErro = e.message; })
          .then(function () { este.zerPede = false; if (S.rem === este && S.tela === 'remuneracao' && V.aba === 'ZERADAS' && X.$('#rmCorpo')) telaZeradas(X.$('#rmCorpo'), d); });
      }
      if (este.zerErro) { el.innerHTML = '<div class="conf-erro"><b>Não consegui comparar.</b><br>' + esc(este.zerErro) + '</div>'; este.zerErro = ''; }
      return;
    }
    function usar(m, q, txt) { return q > 0 && X.podeEditar(m.data) ? ' <button class="btn pequeno" data-rm-usar="' + m.mapa + '|' + q + '">' + (txt || 'Usar') + ' ' + X.num(q) + '</button>' : ''; }
    function botaoLado(m, n) { var ab = V.lado && V.lado[0] === m && (V.lado[1] || '') === (n || ''); return '<button class="btn pequeno" data-rm-lado="' + m + '|' + (n || '') + '" aria-expanded="' + !!ab + '">' + (ab ? 'Fechar ' : '') + (n ? m + ' | ' + n : 'Ver o mapa') + '</button>'; }
    function linha(m) {
      var z = este.zer[m.mapa] || { outros: [] }, a = z.r31, b = z.bees, dicas = [], q = a ? a.caixas : 0;
      if (q) dicas.push('<b>' + X.num(q) + '</b> pela 03.11.20 (carregadas, ainda com a devolução)' + usar(m, q));
      z.outros.forEach(function (o) {
        var n = o.bees && o.bees.caixas ? o.bees.caixas : o.cx31;
        dicas.push('Mapa <b>' + esc(o.mapa) + '</b>' + (o.parecido ? ', número quase igual' : '') + ', ' + dm(o.data) + ', ' + (o.mesmaPlaca ? 'mesma placa' : esc(o.placa || 'sem placa')) + ', ' + (o.mesmoMot ? 'mesmo motorista' : 'motorista ' + (o.mot || '-')) + ': 03.11.20 <b>' + X.num(o.cx31) + '</b> · BEES <b>' + (o.bees ? X.num(o.bees.caixas) + (o.bees.devolucao ? ' (+ ' + X.num(o.bees.devolucao) + ' de devolução)' : '') : 'não tem') + '</b>. ' +
          (o.naRotina ? '<span class="px-st dif">Já está na ROTINA: veja se este não é repetido</span>' : 'Não está na ROTINA.' + usar(m, n)) + ' ' + botaoLado(m.mapa, o.mapa));
      });
      return '<tr><td>' + dm(m.data) + '</td><td><b>' + esc(m.mapa) + '</b></td><td>' + m.equipe.map(function (x) { return esc(x.c + ' - ' + x.n); }).join('<br>') + '<br><small>' + esc(m.placa || 'sem placa') + '</small></td>' +
        '<td>' + (a ? '<b>' + X.num(a.caixas) + '</b> caixas<br><small>' + esc([a.fase, a.naoGera ? 'não gera carregamento' : '', a.mot ? 'motorista ' + a.mot : 'sem motorista', a.placa].filter(Boolean).join(' · ')) + '</small>' : '<span class="px-st dif">Não aparece</span>') + '</td>' +
        '<td>' + (b ? '<b>' + X.num(b.caixas) + '</b> caixas<br><small>devolução ' + X.num(b.devolucao) + '</small>' : '<span class="px-st dif">Não aparece</span>') + '</td>' +
        '<td class="rm-dicas">' + (dicas.map(function (t) { return '<div>' + t + '</div>'; }).join('') || '<small>' + (a ? 'A 03.11.20 ' + (b ? 'e o BEES também mostram 0' : 'também mostra 0') + '. Veja no Promax se este mapa teve entrega.' : 'O número não existe na 03.11.20. Confira o número do mapa no Promax.') + '</small>') + (z.outros.length ? '' : '<div>' + botaoLado(m.mapa) + '</div>') + '</td>' +
        '<td class="rm-dig">' + (X.podeEditar(m.data) ? '<input inputmode="numeric" maxlength="5" aria-label="Caixas do mapa ' + esc(m.mapa) + '" data-rm-zq="' + m.mapa + '" value="' + esc(V.dig[m.mapa] || '') + '"><button class="btn pequeno principal" data-rm-zok="' + m.mapa + '">Salvar</button>' : '<small>Mês fechado</small>') + '</td></tr>' +
        (V.lado && V.lado[0] === m.mapa ? '<tr class="px-det"><td colspan="7"><div class="ld-topo"><b>' + V.lado.filter(Boolean).join(' | ') + '</b><label>Comparar com outro mapa <input id="rmLadoOutro" inputmode="numeric" maxlength="6" placeholder="000000"></label></div><div id="rmLado" aria-live="polite"></div></td></tr>' : '');
    }
    function bloco(tit, txt, l) {
      l = l.filter(function (m) { return bate([m.mapa, m.placa].concat(m.equipe.map(function (x) { return x.c + ' ' + x.n; })).join(' ')); });
      return l.length ? '<h3 class="px-sub">' + tit + ' (' + l.length + ')</h3><p class="conf-ajuda" style="margin-top:0">' + txt + '</p><div class="tabela-wrap" style="max-height:none"><table class="lista"><tr><th>Data</th><th>Mapa</th><th>Equipe e placa</th><th>03.11.20</th><th>BEES revenda</th><th>Quantidade possível</th><th>Caixas</th></tr>' + l.map(linha).join('') + '</table></div>' : '';
    }
    el.innerHTML = bloco('Zerados, para você digitar', 'Caixas 0 e devolução 0. O botão Usar só preenche o campo: nada é gravado antes de você clicar em Salvar.', zer) +
      bloco('Com a quantidade provisória da 03.11.20', 'Já contam com a quantidade da 03.11.20. Quando o BEES desses dias for importado, ele entra no lugar sozinho. Se você digitar, vale o digitado.', prov) || '<p>Nenhum mapa com essa busca.</p>';
    function campo(m) { return X.$('[data-rm-zq="' + m + '"]'); }
    function caixasDe(m) { // o que a busca já trouxe: o próprio mapa ou um dos parecidos
      var z = este.zer[m], o = null;
      if (z) return { cx31: z.r31 ? z.r31.caixas : null, cxBees: z.bees ? z.bees.caixas : null, dev: z.bees ? z.bees.devolucao : 0 };
      Object.keys(este.zer).forEach(function (k) { este.zer[k].outros.forEach(function (x) { if (x.mapa === m) o = x; }); });
      return o && { cx31: o.cx31, cxBees: o.bees ? o.bees.caixas : null, dev: o.bees ? o.bees.devolucao : 0 };
    }
    function abrirLado(par) { V.lado = par; telaZeradas(el, d); }
    if (X.$('#rmLado')) {
      var tinha = {}; S.dados.registros.forEach(function (r) { tinha[chave(r.mapa)] = 1; });
      X.ladoALado(X.$('#rmLado'), V.lado.filter(Boolean), { caixas: caixasDe, mudou: function () {
        if (S.rem !== este && S.rem.comp !== este.comp || S.tela !== 'remuneracao' || V.aba !== 'ZERADAS') return;
        var novo = S.dados.registros.some(function (r) { return !r.excluido && r.mapa && !tinha[chave(r.mapa)]; }); // número trocado: busca as caixas dele
        if (novo) recarregar(); else tela(X);
      } });
      X.$('#rmLadoOutro').addEventListener('input', function () {
        var m = this.value.replace(/\D/g, ''), v = V.lado; if (m.length !== 6 || m === v[0]) return;
        abrirLado([v[0], m]);
        if (!caixasDe(m)) raiz.Api.remZeradas([m]).then(function (r) { if (r[m] && S.rem === este && este.zer) { este.zer[m] = r[m]; if (V.lado && V.lado[1] === m && X.$('#rmLado')) abrirLado(V.lado); } }, function () { });
      });
    }
    X.$$('[data-rm-lado]').forEach(function (b) { b.addEventListener('click', function () {
      var p = b.dataset.rmLado.split('|'), fecha = b.getAttribute('aria-expanded') === 'true'; abrirLado(fecha ? null : p);
      var n = X.$('[data-rm-lado="' + b.dataset.rmLado + '"]'); if (n) n.focus();
    }); });
    function salvar(m) {
      var t = campo(m).value.replace(/[.\s]/g, ''), bt = X.$('[data-rm-zok="' + m + '"]');
      if (!/^\d+$/.test(t)) { X.aviso('Digite a quantidade de caixas, só números.', 'erro'); campo(m).focus(); return; }
      bt.disabled = true;
      raiz.Api.remSalvarCaixas(m, Number(t)).then(function (r) {
        X.aviso('Caixas do mapa ' + m + ' salvas.', 'ok'); este.dados.caixas[m] = r; delete V.dig[m]; guardar(este); if (este.carregando) este.velho = true; // sem recarregar: o que foi digitado nas outras linhas fica
        if (S.rem !== este || S.tela !== 'remuneracao' || V.aba !== 'ZERADAS') return;
        tela(X);
      }).catch(function (e) { bt.disabled = false; X.falhou(e); });
    }
    X.$$('[data-rm-usar]').forEach(function (b) { b.addEventListener('click', function () { var p = b.dataset.rmUsar.split('|'); campo(p[0]).value = V.dig[p[0]] = p[1]; campo(p[0]).focus(); }); });
    X.$$('[data-rm-zok]').forEach(function (b) { b.addEventListener('click', function () { salvar(b.dataset.rmZok); }); });
    X.$$('[data-rm-zq]').forEach(function (i) { i.addEventListener('input', function () { V.dig[i.dataset.rmZq] = i.value; }); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') salvar(i.dataset.rmZq); }); });
  }
  function celDev(m) { return '<td class="px-r">' + (m.dev === '' ? '<small>sem dado</small>' : m.dev ? '<b>' + X.num(m.dev) + '</b>' : '0') + '</td>'; }
  function pct(v) { return tem(v) ? valorTxt(Number(v) * 100) : ''; }
  function linhaPremios(p, m) {
    var x = p.premios;
    return '<p class="conf-ajuda" style="margin-top:0">' + [['Devolução', x.dev, pct(x.dev) + '%', x.pDev], ['Rating', x.rat, valorTxt(x.rat), x.pRat], ['NPS', x.nps, pct(x.nps) + '%', x.pNps]].concat(p.funcao === 'MOTORISTA' ? [['Dispersão', x.dis, pct(x.dis) + '%', x.pDis]] : [])
      .map(function (i) { return i[0] + ' ' + (tem(i[1]) ? i[2] : 'sem dado') + ': <b>' + X.moeda(i[3]) + '</b>'; }).join(' · ') + (p.funcao === 'AJUDANTE' && comQuemMais(p) ? '. Devolução' + (x.npsProprio ? ' é' : ' e NPS são') + ' do motorista ' + comQuemMais(p) + ', com quem mais andou.' : '') + (p.comb ? ' · Combustível: <b>' + X.moeda(p.comb) + '</b>' : '') + (p.ajuste ? ' · Acréscimo ou desconto: <b>' + X.moeda(p.ajuste) + '</b> ' + X.esc(p.justificativa) : '') + '</p>';
  }
  function formCaixas(m) {
    X.abrirModal('Caixas do mapa ' + m.mapa, '<p class="conf-ajuda" style="margin-top:0">' + dm(m.data) + ' · ' + X.esc((m.reg.mot_nome || 'sem motorista')) + '. O valor digitado vale mais que o dos arquivos, e fica no Histórico.</p><div class="campo" style="max-width:200px"><label for="rmQ">Quantidade de caixas</label><input id="rmQ" inputmode="numeric" value="' + (m.caixas || '') + '"></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button>' + (m.fonte === 'MANUAL' ? '<button class="btn" id="rmVolta">Voltar ao arquivo</button>' : '') + '<button class="btn principal" id="rmOk">Salvar</button>');
    function salvar(v) {
      if (v === null) { X.aviso('Digite a quantidade de caixas, só números.', 'erro'); return; }
      X.$('#rmOk').disabled = true;
      raiz.Api.remSalvarCaixas(m.mapa, v).then(function () { X.fecharModal(); X.aviso('Caixas do mapa ' + m.mapa + ' salvas.', 'ok'); recarregar(); }).catch(function (e) { X.$('#rmOk').disabled = false; X.falhou(e); });
    }
    X.$('#rmOk').addEventListener('click', function () { var t = X.$('#rmQ').value.replace(/[.\s]/g, ''); salvar(/^\d+$/.test(t) ? Number(t) : null); });
    if (X.$('#rmVolta')) X.$('#rmVolta').addEventListener('click', function () { salvar(''); });
    X.$('#rmQ').focus();
  }
  function formPessoa(p) {
    var x = p.premios, IND = p.funcao === 'MOTORISTA' ? [['dev', 'Devolução (%)', pct(x.dev)], ['rat', 'Rating', tem(x.rat) ? valorTxt(x.rat) : ''], ['dis', 'Dispersão de KM (%)', pct(x.dis)], ['nps', 'NPS (%)', pct(x.nps)]] : [['rat', 'Rating', tem(x.rat) ? valorTxt(x.rat) : ''], ['nps', 'NPS (%)', pct(x.nps)]], comp = X.S.comp;
    X.abrirModal('Remuneração de ' + X.esc(p.cod + ' - ' + p.nome),
      '<div class="campo"><label for="rmCid">Cidade (fica no cadastro do colaborador)</label><input id="rmCid" value="' + X.esc(p.cidade) + '"></div>' +
      (p.funcao === 'MOTORISTA' ? '<div class="campo"><label for="rmClu">Cluster de atendimento</label><select id="rmClu">' + ['', 'DOURADOS', 'INTERIOR'].map(function (c) { return '<option' + (R.norm(p.cluster) === c ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></div>' : '') +
      '<div class="campo"><label for="rmFix">Valor fixo por caixa (deixe vazio para usar o da cidade ou do tempo de casa' + (p.valorCidade || p.valorNivel ? ', hoje ' + valorTxt(p.valorCidade || p.valorNivel) : '') + ')</label><input id="rmFix" inputmode="decimal" placeholder="0,29" value="' + (p.fixo ? valorTxt(p.fixo) : '') + '"></div>' +
      '<h3 class="px-sub">Indicadores de ' + R.nomeCompetencia(comp) + '</h3>' + (p.funcao === 'AJUDANTE' ? '<p class="conf-ajuda">A devolução do ajudante vem do motorista com quem ele mais andou. O NPS é o das cidades onde ele atendeu.</p>' : '') + '<div class="form-grade">' + IND.map(function (i) { return '<div class="campo c3"><label for="rmI_' + i[0] + '">' + i[1] + '</label><input id="rmI_' + i[0] + '" inputmode="decimal" value="' + i[2] + '"></div>'; }).join('') + '</div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="rmOk">Salvar</button>');
    X.$('#rmOk').addEventListener('click', function () {
      var t = X.$('#rmFix').value.trim(), v = numero(t), b = this;
      if (t && !(v > 0 && v <= 5)) { X.aviso('Digite o valor por caixa, por exemplo 0,29.', 'erro'); return; }
      var ind = null, ruim = '';
      IND.forEach(function (i) { // só vai o que foi mudado
        var s = X.$('#rmI_' + i[0]).value.trim(), n = numero(s.replace('%', '')); if (s === i[2]) return;
        if (s && !(n >= (i[0] === 'dis' ? -1000 : 0) && n <= (i[0] === 'rat' ? 5 : i[0] === 'dis' ? 1000 : 100))) ruim = ruim || i[1]; ind = ind || {}; ind[i[0]] = !s ? '' : i[0] === 'rat' ? n : Math.round(n * 1e4) / 1e6;
      });
      if (ruim) { X.aviso('Confira este campo: ' + ruim, 'erro'); return; }
      b.disabled = true;
      raiz.Api.remSalvarPessoa({ comp: comp, indicadores: ind, funcao: p.funcao, cod: p.cod, nome: p.nome, cidade: X.$('#rmCid').value.trim().toUpperCase(), cluster: X.$('#rmClu') ? X.$('#rmClu').value : p.cluster, fixo: t ? v : '' })
        .then(function () { X.fecharModal(); X.aviso('Salvo.', 'ok'); recarregar(); }).catch(function (e) { b.disabled = false; X.falhou(e); });
    });
  }
  var CAMPOS_META = [['devMeta', 'Devolução: meta, no máximo (%)'], ['devPremio', 'Devolução: adicional (R$)'], ['ratMeta', 'Rating: meta, no mínimo'], ['ratPremio', 'Rating: adicional (R$)'], ['npsMeta', 'NPS: meta, no mínimo (%)'], ['npsPremio', 'NPS: adicional (R$)'], ['disPremio', 'Dispersão de KM: adicional (R$)']];
  function formMetas(d) {
    function campo(id, rot, v) { return '<div class="campo c3"><label for="' + id + '">' + rot + '</label><input id="' + id + '" inputmode="decimal" value="' + valorTxt(v) + '"></div>'; }
    X.abrirModal('Metas e valores', '<p class="conf-ajuda" style="margin-top:0">O valor por caixa sai dos dias de casa, contados da admissão que está em Colaboradores. As metas de devolução e rating são só de <b>' + R.nomeCompetencia(d.comp) + '</b>. O resto recalcula todos os meses.</p>' +
      Object.keys(METAS_PADRAO).map(function (f) {
        return '<h3 class="px-sub">' + (f === 'MOTORISTA' ? 'Motorista' : 'Ajudante') + '</h3><div class="form-grade">' + ATE_NIVEL.map(function (t, i) { return campo('mt_' + f + '_n' + i, t + ': valor por caixa', d.metas[f].niveis[i]); }).join('') +
          CAMPOS_META.filter(function (c) { return METAS_PADRAO[f][c[0]] != null; }).map(function (c) { return campo('mt_' + f + '_' + c[0], c[1], d.metas[f][c[0]]); }).join('') + '</div>';
      }).join('') + '<h3 class="px-sub">Recolha: ganho por unidade</h3><div class="form-grade">' + ATE_NIVEL.map(function (t, i) { return campo('mt_rgb_' + i, t + ': caixa de RGB', d.metas.recolha.rgb[i]) + campo('mt_frz_' + i, t + ': freezer', d.metas.recolha.freezer[i]); }).join('') + '</div><h3 class="px-sub">Cidades com valor próprio</h3><p class="conf-ajuda">Quem é de uma destas cidades ganha este valor por caixa, no lugar do tempo de casa. Uma cidade por linha, com o valor no fim.</p><div class="campo"><label for="mtCidades">Cidade e valor</label><textarea id="mtCidades" rows="7" placeholder="BATAGUASSU 0,29">' + X.esc(d.metas.cidades.map(function (c) { return c.cidade + ' ' + valorTxt(c.valor); }).join('\n')) + '</textarea></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="rmOk">Salvar</button>');
    X.$('#modal .modal-caixa').classList.add('larga');
    X.$('#rmOk').addEventListener('click', function () {
      var b = this, ruim = null, out = {};
      function ler(id, max) { var el = X.$('#' + id), v = numero(el.value); if (v == null || v < 0 || v > max) ruim = ruim || el; return v; }
      Object.keys(METAS_PADRAO).forEach(function (f) {
        out[f] = { niveis: [0, 1, 2, 3].map(function (i) { return ler('mt_' + f + '_n' + i, 5); }) };
        CAMPOS_META.forEach(function (c) { if (METAS_PADRAO[f][c[0]] != null) out[f][c[0]] = ler('mt_' + f + '_' + c[0], /Premio$/.test(c[0]) ? 5000 : c[0] === 'ratMeta' ? 5 : 100); });
      });
      out.mes = { comp: d.comp }; Object.keys(METAS_PADRAO).forEach(function (f) { out.mes[f] = { devMeta: out[f].devMeta, ratMeta: out[f].ratMeta }; Object.assign(out[f], d.metas.base[f]); });
      out.recolha = { rgb: [0, 1, 2, 3].map(function (i) { return ler('mt_rgb_' + i, 50); }), freezer: [0, 1, 2, 3].map(function (i) { return ler('mt_frz_' + i, 500); }) };
      var ja = {}, txt = X.$('#mtCidades').value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean), torta = '';
      out.cidades = txt.map(function (l) {
        var m = /^(.*?[^\s\d,.;:=-])[\s;:=-]*(?:R\$\s*)?(\d+[.,]\d+)?$/.exec(l), v = m && m[2] ? numero(m[2].replace('.', ',')) : 0.29, n = m ? R.norm(m[1]) : ''; // sem valor escrito, 0,29
        if (!m || !(v > 0 && v <= 5) || ja[n]) torta = torta || l;
        ja[n] = 1; return { cidade: m ? m[1].trim().toUpperCase() : '', valor: v };
      });
      if (torta) { X.aviso('Confira esta linha das cidades: ' + torta, 'erro'); X.$('#mtCidades').focus(); return; }
      if (ruim) { X.aviso('Confira o valor marcado. Use só números, por exemplo 0,22.', 'erro'); ruim.focus(); return; }
      b.disabled = true;
      raiz.Api.remSalvarMetas(out).then(function () { X.fecharModal(); X.aviso('Metas e valores salvos.', 'ok'); recarregar(); }).catch(function (e) { b.disabled = false; X.falhou(e); });
    });
  }
  function recarregar(ev) { if (X.S.rem) { X.S.rem.velho = true; X.S.rem.salvou = !(ev && ev.type); } if (X.S.tela === 'remuneracao') tela(X); }

  function formImportar() {
    var prontos = [], TIPO = { XADREZ: 'Xadrez com caixas', BONUS: 'Bônus de caixas', PAINEL: 'Planilha de Remuneração', INDICADORES: 'Indicadores', BEES: 'BEES da revenda', METAS: 'Metas do mês', NPS: 'Respostas do NPS', AVAL: 'Avaliações', PLACAS: 'Outro arquivo' }, comp = X.S.comp, daRotina = {};
    X.S.dados.registros.forEach(function (r) { if (!r.excluido) daRotina[chave(r.mapa)] = 1; });
    var zona = '<label class="conf-zona"><input type="file" id="rmArqs" multiple accept=".csv,.txt,.xlsx,.xls,.xlsb,.xlsm"><span>' + X.icone('subir') + '<b>Clique para escolher</b> um ou mais arquivos</span></label><div id="rmPrevia"></div>';
    X.abrirModal('Importar arquivos do mês',
      '<ul class="conf-regras"><li>Escolha <b>todos de uma vez</b>. O site reconhece cada um pelas colunas.</li><li><b>Adicionais</b>: Planificador Motorista, Planificador Ajudante, Devolução e Dispersão KM por Motorista.</li><li><b>NPS</b>: NPS e Planificador Rating, os dois juntos. O site vê em quais cidades e PDVs cada um atendeu e calcula o NPS dele.</li><li><b>Metas</b>: Metas Dev e Metas Rating.</li>' +
      '<li><b>Caixas</b>: BEES da revenda (09_30_Revenda Bees ou GranDourados), pode ser mais de um mês ou o xadrez com caixas. <b>Nível e valor</b>: bônus de caixas.</li><li><b>Planilha de Remuneração</b> do mês anterior: cidade e cluster de cada um.</li></ul>' + zona,
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="rmEnviar" disabled>Importar</button>');
    X.$('#modal .modal-caixa').classList.add('larga');
    function resumo(a) {
      if (a.info) return X.esc(a.info);
      if (a.erro) return '<span class="conf-erro-txt">' + X.esc(a.erro) + '</span>';
      if (a.feito) return '<span class="conf-ok-txt">' + X.esc(a.feito) + '</span>';
      if (a.tipo === 'METAS') { var mt = a.metas[Number((a.mes || comp).slice(5))] || {}; return (mt.dev != null ? 'Devolução em ' + R.nomeCompetencia(a.mes || comp) + ': até <b>' + valorTxt(mt.dev) + '%</b>. ' : '') + (mt.rat != null ? 'Rating em ' + R.nomeCompetencia(a.mes || comp) + ': <b>' + valorTxt(mt.rat) + '</b> ou mais. ' : '') + 'As metas dos outros meses também ficam guardadas.'; }
      if (a.tipo !== 'BONUS' && a.tipo !== 'PAINEL' && a.tipo !== 'INDICADORES') { var ds = a.caixas.map(function (c) { return c.data; }).filter(Boolean).sort(), z = a.caixas.filter(function (c) { return !c.caixas && !c.devolucao && daRotina[c.mapa]; }); return X.num(a.caixas.length) + ' mapas de ' + dm(ds[0]) + ' a ' + dm(ds[ds.length - 1]) + (function (t) { return t ? '<br>Devolução: ' + X.num(t) + ' caixas, que não contam' : ''; })(a.caixas.reduce(function (s, c) { return s + (c.devolucao || 0); }, 0)) + (z.length ? '<br><b>' + z.length + ' da ROTINA com 0 caixas:</b> ' + z.map(function (c) { return c.mapa; }).join(', ') : ''); }
      return (a.tipo === 'INDICADORES' ? '' : X.num(a.m.envio.pessoas.length) + ' pessoas') + (a.m.comp && a.tipo === 'BONUS' ? ' · mês ' + R.nomeCompetencia(a.m.comp) : '') + (a.m.envio.indicadores ? (a.tipo === 'INDICADORES' ? '' : '<br>') + 'Indicadores de ' + a.m.envio.indicadores.length + ' pessoas para <b>' + R.nomeCompetencia(a.m.comp) + '</b>' : '') + (a.nota ? '<br>' + X.esc(a.nota) : '') + (a.m.fora.length ? '<br><b>' + a.m.fora.length + ' não entram' + (a.tipo === 'INDICADORES' ? ', não estão no cadastro' : '') + ':</b> ' + a.m.fora.map(X.esc).join('; ') : '');
    }
    function desenhar() {
      var outro = prontos.filter(function (a) { return a.tipo === 'INDICADORES' && a.m && a.m.comp !== comp; })[0];
      X.$('#rmPrevia').innerHTML = (outro ? '<div class="px-alerta">Estes indicadores são de <b>' + R.nomeCompetencia(outro.m.comp) + '</b> e vão para esse mês. A tela está em ' + R.nomeCompetencia(comp) + ': para ver o resultado, troque o mês no alto.</div>' : '') + '<table class="lista conf-previa"><tr><th>Arquivo</th><th>Tipo</th><th>O que tem</th></tr>' + prontos.map(function (a) { return '<tr><td>' + X.esc(a.arquivo) + '</td><td>' + (TIPO[a.tipo] || '') + '</td><td>' + resumo(a) + '</td></tr>'; }).join('') + '</table>';
      X.$('#rmEnviar').disabled = !prontos.some(function (a) { return !a.erro && !a.feito && !a.info; });
    }
    X.$('#rmArqs').addEventListener('change', function () {
      if (!this.files.length) return;
      X.$('#rmPrevia').innerHTML = '<div class="carregando">Lendo os arquivos…</div>';
      Promise.all(Array.prototype.slice.call(this.files).map(prepararArquivo)).then(function (l) {
        var mes = PL.cruzar(l, comp, X.S.dados.colaboradores, X.S.dados.registros);
        l.forEach(function (a) { if (a.tipo === 'METAS') a.mes = mes || comp; if (!a.erro && !a.info) a.m = montarEnvio(a, X.S.dados.colaboradores, a.tipo === 'METAS' ? a.mes : comp, R.hojeISO()); });
        prontos = l; desenhar();
      });
    });
    X.$('#rmEnviar').addEventListener('click', function () {
      var b = this, erros = 0; b.disabled = true;
      prontos.filter(function (a) { return !a.erro && !a.feito && !a.info; }).reduce(function (pr, a) {
        return pr.then(function () {
          X.aviso('Gravando ' + a.arquivo + '…');
          return raiz.Api.remImportar(a.m.envio).then(function (r) {
            var c = r.caixas;
            return [c ? c.gravados + ' mapas gravados' : '', c && c.manuais ? c.manuais + ' digitados à mão não mudaram' : '', c && c.doBees ? c.doBees + ' já estavam com as caixas do BEES e não mudaram' : '', c && c.fechados ? c.fechados + ' de mês fechado não mudaram' : '', c && c.devMantida ? c.devMantida + ' ficaram como estavam, porque este arquivo ainda não tem a devolução deles' : '', r.metas ? 'metas de ' + r.metas + ' meses gravadas' : '', r.pessoas ? r.pessoas + ' pessoas gravadas' : '', r.indicadores ? 'indicadores de ' + r.indicadores + ' pessoas em ' + R.nomeCompetencia(a.m.comp) : '', r.cpfs ? r.cpfs + ' CPFs completados no cadastro' : '', r.cidades ? r.cidades + ' cidades completadas no cadastro' : ''].filter(Boolean).join(' · ');
          }).then(function (t) { a.feito = t; }).catch(function (e) { erros++; a.erro = e.message; });
        });
      }, Promise.resolve()).then(function () { desenhar(); X.$('#modalRodape [data-fechar-modal]').textContent = 'Fechar'; X.aviso(erros ? erros + ' arquivo(s) com erro. Veja na lista.' : 'Arquivos importados.', erros ? 'erro' : 'ok'); recarregar(); });
    });
  }

  function baixar(wb, nome) {
    return wb.xlsx.writeBuffer().then(function (buf) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = nome;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
      X.aviso('Excel gerado: ' + nome, 'ok');
    });
  }
  function ligarTopo(d) {
    X.$('#rmAtu').addEventListener('click', recarregar);
    X.$('#rmImp').addEventListener('click', formImportar);
    X.$('#rmCx').disabled = X.$('#rmExp').disabled = X.$('#rmMetas').disabled = !d;
    if (!d) return;
    X.$('#rmMetas').addEventListener('click', function () { formMetas(d); });
    X.$('#rmCx').addEventListener('click', function () { // mesmas colunas do xadrez com caixas
      X.exportar('xadrez_' + d.de + '_' + d.ate + '.xlsx', [{ nome: 'XADREZ', cabecalho: ['DATA', 'MAPA', 'CAIXAS_TOTAL', 'DEVOLUCAO', 'COD_MOTORISTA', 'NOME_MOTORISTA', 'COD_AJUDANTE_1', 'NOME_AJUDANTE_1', 'COD_AJUDANTE_2', 'NOME_AJUDANTE_2', 'COD_AJUDANTE_3', 'NOME_AJUDANTE_3', 'COD_MOTORISTA_2', 'NOME_MOTORISTA_2'],
        linhas: d.mapas.map(function (m) { var r = m.reg; return [dm(m.data), Number(m.mapa), m.caixas, m.dev, r.mot_cod || 0, r.mot_nome || '', r.aj1_cod || 0, r.aj1_nome || '', r.aj2_cod || 0, r.aj2_nome || '', r.aj3_cod || 0, r.aj3_nome || '', r.mot2_cod || 0, r.mot2_nome || '']; }) }]);
    });
    X.$('#rmExp').addEventListener('click', function () {
      var nome = 'Remuneração Distribuição Urbana - ' + R.nomeCompetencia(d.comp).replace('/', '-') + '.xlsx';
      X.aviso('Gerando o Excel…');
      X.carregarExcelJS().then(function (E) { return baixar(gerarWorkbook(E, d), nome); }).catch(X.falhou);
    });
  }

  raiz.Remuneracao = { tela: tela, adiantar: adiantar, calcular: calcular, prepararArquivo: prepararArquivo, montarEnvio: montarEnvio, gerarWorkbook: gerarWorkbook, comQuemMais: comQuemMais, premiosDe: premiosDe, mesDoNome: mesDoNome };
})(typeof window !== 'undefined' ? window : globalThis);
