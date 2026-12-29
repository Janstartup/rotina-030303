/* =====================================================================
   RECOLHAS (aba da Remuneração) — só Administrador e Gestor.
   - A recolha é digitada ou vem da conversa exportada do WhatsApp e do bloco de notas.
   - Da conversa só fica o que é da recolha: o texto, os telefones e quem
     escreveu não são gravados. A chave só serve para não repetir.
   - Sem equipe escrita, vale a equipe do mapa na ROTINA.
   - Só entra no pagamento a recolha com quantidade e equipe. Barril fica guardado, ainda sem valor.
   A leitura (lerConversa) e as contas (preparar) não dependem da tela.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras;
  var SLOTS = ['mot', 'aj1', 'aj2', 'aj3', 'mot2'], ROT = { mot: 'Motorista', mot2: 'Motorista 2', aj1: 'Ajudante 1', aj2: 'Ajudante 2', aj3: 'Ajudante 3' };
  function chaveMapa(m) { var s = String(m == null ? '' : m).replace(/\D/g, ''); return s ? String(Number(s)) : ''; }
  function qt(v) { return v === '' || v == null ? 0 : Number(v) || 0; }

  // barris: "43x30 115x50" são 43 de 30 litros e 115 de 50; "10x?" é sem o tamanho
  function lerBarris(t) {
    var re = /(\d{1,4})\s*(?:X\s*)?BARR(?:IL|IS)\b(?:\s+(?:CHEIOS?|VAZIOS?|COMPLETOS?))?(?:\s*(?:DE\s*)?(\d{2})\s*(?:LTS?|LITROS?|L)\b)?/g, m, q = {};
    while ((m = re.exec(t))) q[m[2] || '?'] = (q[m[2] || '?'] || 0) + Number(m[1]);
    return Object.keys(q).sort().map(function (k) { return q[k] + 'x' + k; }).join(' ');
  }
  function barrisTxt(b) { return !b ? '' : b.split(' ').map(function (x) { var p = x.split('x'); return p[0] + (p[1] === '?' ? ' (sem o tamanho)' : ' de ' + p[1] + ' L'); }).join(' + '); }
  function barrisDe(b, tam) { var x = (b || '').split(' ').filter(function (y) { return y.split('x')[1] === tam; })[0]; return x ? x.split('x')[0] : ''; }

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
      o.barris = x.barris || '';
      if (!o.rgb && !o.freezer && !o.barris) falta.push('quantidade');
      if (x.diverge) confira.push('motorista diferente do mapa');
      if (x.repete) confira.push('o mesmo mapa ou motorista já apareceu com outra quantidade');
      if (o.barris) confira.push('barril ainda sem valor');
      if (!o.eq.length) falta.push(regs.length > 1 ? 'qual equipe (o mapa tem 2)' : 'equipe');
      if (!x.mapa) falta.push('mapa'); else if (!regs.length) falta.push('mapa ' + x.mapa + ' na ROTINA');
      if (x.equipe && !/AJUDANTE|,/.test(x.equipe)) confira.push('só o motorista, veja os ajudantes');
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
  // Android: "24/12/2026 08:15 - Nome: texto". iPhone: "[24/12/2026, 08:15:10] Nome: texto", ou "[12/24/26, 8:15:10 AM] Nome: texto" se estiver em inglês.
  var CAB_MSG = /^\[?(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s?([ap])?\.?\s?(?:m\.?)?\]?\s*(?:-\s*)?(.*)$/i;
  var FOTO = /<\s*(?:anexado|attached|adjunto)\s*:\s*([^>]+)>|([^\s:]+\.(?:jpe?g|png|webp|heic))\s*\((?:arquivo anexado|file attached)\)|<\s*(?:imagem|image|foto|m[ií]dia|media|arquivo de m[ií]dia)\s+(?:ocult|omit)[^>]*>|\b(?:imagem ocultada|image omitted)\b/i;
  function mensagens(texto) {
    var out = [], m, a, crus = [], d1 = false, d2 = false, ap = false;
    String(texto || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[\u202f\u00a0]/g, ' ').split(/\r?\n/).forEach(function (l) {
      if ((m = CAB_MSG.exec(l))) { crus.push(m); m.mais = ''; if (+m[1] > 12) d1 = true; if (+m[2] > 12) d2 = true; if (m[7]) ap = true; } else if (crus.length) crus[crus.length - 1].mais += '\n' + l;
    });
    var mesPrimeiro = d2 && !d1 || !d1 && !d2 && ap; // o próprio arquivo diz a ordem: 12/21 só pode ser mês/dia
    crus.forEach(function (m) {
      a = /^([^:]{1,60}):\s?(.*)$/.exec(m[8]); if (!a) return; // sem autor é aviso do próprio WhatsApp
      var h = +m[4]; if (m[7]) h = h % 12 + (/p/i.test(m[7]) ? 12 : 0);
      var x = { data: (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + ('0' + m[mesPrimeiro ? 1 : 2]).slice(-2) + '-' + ('0' + m[mesPrimeiro ? 2 : 1]).slice(-2), hora: ('0' + h).slice(-2) + ':' + m[5], seg: m[6] || '', autor: a[1], texto: a[2] + m.mais, foto: false, arq: '' }, q = FOTO.exec(x.texto);
      x.min = Date.parse(x.data + 'T' + x.hora + ':00Z') / 60000;
      if (q) { x.arq = (q[1] || q[2] || '').trim(); x.foto = !x.arq || /\.(jpe?g|png|webp|heic)$/i.test(x.arq); x.texto = x.texto.replace(new RegExp(FOTO.source, 'gi'), ' '); }
      if (x.foto || x.texto.trim()) out.push(x);
    });
    return out;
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
  // pessoas do cadastro com este nome (ou código e nome); f vazio procura motorista e ajudante
  function quemE(txt, f, c) {
    var x = R.lerCampoPessoas(txt)[0]; if (!x) return [];
    var ks = Object.keys(c.cad).filter(function (q) { return f ? q.indexOf(f + '|') === 0 : /^(MOTORISTA|AJUDANTE)\|/.test(q); });
    if (x.cod) { var l = ks.filter(function (q) { return Number(q.split('|')[1]) === x.cod && (x.texto ? R.nomesConferem(c.cad[q].nome, x.texto) : f); }); if (l.length || !x.texto) return l; }
    var ps = R.norm(x.texto).split(/\s+/), melhor = 0, out = [];
    ks.forEach(function (q) { // entre nomes parecidos, fica o que tem mais partes iguais
      if (!R.nomesConferem(c.cad[q].nome, x.texto)) return;
      var n = R.norm(c.cad[q].nome).split(/\s+/).filter(function (t) { return ps.indexOf(t) >= 0; }).length;
      if (n > melhor) { melhor = n; out = []; } if (n === melhor) out.push(q);
    });
    var nomes = {}; out.forEach(function (q) { nomes[R.norm(c.cad[q].nome)] = 1; });
    if (Object.keys(nomes).length > 1) return []; // dois nomes possíveis: não escolhe
    var ativos = out.filter(function (q) { return !/INATIV|DESLIG|DEMIT/.test(R.norm(c.cad[q].status)); });
    return ativos.length ? ativos : out;
  }
  function partes(txt) { return txt.split(/[,;/+]| E /i).map(function (p) { return p.trim(); }).filter(Boolean); }
  // nomes soltos, um por linha, ou depois de "Motorista:" e "Ajudantes:"
  function pessoasDoTexto(ls, c) {
    var r = { quem: [], sem: [] };
    function por(p, f) { var l = quemE(p, f, c); if (l.length) r.quem.push(l); else r.sem.push(p.slice(0, 40)); }
    ls.forEach(function (l) {
      var q, n = 0;
      if ((q = /^\W*(?:motorista|mot)\b\.?\s*[:=-]?\s*(.+)$/i.exec(l))) { por(q[1].split(/\bajud/i)[0], 'MOTORISTA'); n++; }
      if ((q = /\b(?:ajudantes?|ajud|auxiliar(?:es)?|aj)\b\.?\s*\d?\s*[:=-]\s*(.+)$/i.exec(l))) { partes(q[1]).forEach(function (p) { por(p, 'AJUDANTE'); }); n++; }
      if (n || !/^[A-Za-zÀ-ÿ'. ]{5,60}(?:[-–]?\s*\d{1,4})?$|^\d{1,4}\s*[-–]?\s*[A-Za-zÀ-ÿ'. ]{5,60}$/.test(l) || l.trim().split(/\s+/).length < 2) return;
      var k = quemE(l, '', c); if (k.length) r.quem.push(k); else if (/^[A-ZÀ-Ý'. ]+$/.test(l) && l.trim().split(/\s+/).length > 2) r.talvez = (r.talvez || []).concat(l.trim().slice(0, 40));
    });
    return r;
  }
  var CAMPOS = ['mot', 'mot2', 'aj1', 'aj2', 'aj3', 'aj4'];
  function naLinha(g, l, c) { // a pessoa está nesta linha da ROTINA? devolve com a função certa
    return l.filter(function (k) { return CAMPOS.some(function (s) { return Number(g[s + '_cod']) === Number(k.split('|')[1]) && R.nomesConferem(g[s + '_nome'], c.cad[k].nome); }); })[0];
  }
  // mapa em que estas pessoas saíram juntas: no dia ou até 3 dias antes. Só responde se houver um só.
  function mapaDaEquipe(quem, data, c) {
    for (var v = 0; v <= 3; v++) {
      var dia = new Date(Date.parse(data + 'T12:00:00Z') - v * 86400000).toISOString().slice(0, 10);
      var l = Object.keys(c.mapas).filter(function (n) { return c.mapas[n].some(function (g) { return g.data === dia && quem.every(function (q) { return naLinha(g, q, c); }); }); });
      if (l.length === 1) return { mapa: l[0], data: dia };
      if (l.length) { // dois mapas no dia: se a equipe é a mesma, ela serve, só o mapa fica para completar
        var gs = l.map(function (n) { return c.mapas[n].filter(function (g) { return g.data === dia; })[0]; }), eqs = gs.map(function (g) { return CAMPOS.map(function (s) { return Number(g[s + '_cod']) || 0; }).filter(Boolean).sort().join(); });
        return eqs.every(function (e) { return e === eqs[0]; }) ? { mapa: '', data: dia, linha: gs[0], dois: l } : null;
      }
    }
    return null;
  }
  function mapasDoTexto(t, c) {
    var out = [], m, re = /\bMAPAS?\s*(?:N[º°O.]*\s*)?[:=-]?\s*(\d{2,3}\.?\d{3})\b/g;
    function por(v) { v = chaveMapa(v); if (out.indexOf(v) < 0) out.push(v); }
    while ((m = re.exec(t))) por(m[1]);
    (t.match(/\b\d{3}\.?\d{3}\b/g) || []).forEach(function (v) { if (c.mapas[chaveMapa(v)]) por(v); });
    return out;
  }
  // ---------- bloco de notas: "MAPA 313270 - MOT. 313 LEANDRO - 07/12/2026" e, embaixo, o que foi recolhido ----------
  function quaseIgual(a, b) { // uma letra a mais, a menos ou trocada (ERMERSON e ERMESON, MATEUS e MATHEUS)
    if (a === b) return true; if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
  }
  function motoristasParecidos(txt, c) { // aceita só o primeiro nome, ou nome e sobrenome do meio
    var x = R.lerCampoPessoas(txt)[0]; if (!x) return [];
    var ps = R.norm(x.texto).split(/\s+/).filter(function (t) { return t.length > 1 && ['DE', 'DA', 'DO', 'DAS', 'DOS'].indexOf(t) < 0; }), ks = Object.keys(c.cad).filter(function (k) { return k.indexOf('MOTORISTA|') === 0; });
    function bate(k) { var n = R.norm(c.cad[k].nome).split(/\s+/); return ps.every(function (p) { return n.some(function (t) { return quaseIgual(p, t); }); }); }
    if (x.cod && c.cad['MOTORISTA|' + x.cod] && bate('MOTORISTA|' + x.cod)) return ['MOTORISTA|' + x.cod];
    if (!ps.length) return [];
    var l = ks.filter(bate), p1 = l.filter(function (k) { return quaseIgual(ps[0], R.norm(c.cad[k].nome).split(/\s+/)[0]); }); if (p1.length) l = p1;
    return l;
  }
  function lerNota(texto, c, de, ate) {
    var r = { mensagens: 0, fora: 0, soFoto: 0, itens: [] }, blocos = [], b = null;
    var CAB = /\bMOT(?:ORISTA)?\b|\bMAPA\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/;
    semTelefone(String(texto || '').replace(/[\u200e\u200f\ufeff]/g, '').replace(/[\u202f\u00a0]/g, ' ')).split(/\r?\n/).forEach(function (l) {
      l = l.trim(); if (!l) return;
      var n = R.norm(l), cab = CAB.test(n), sem = n.replace(/\bMAPAS?\s*[:=-]?\s*\d{2,3}\.?\d{3}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, ' '), q = lerRgb(sem) !== '' || lerFreezer(sem) !== '' || lerBarris(sem) !== '';
      if (cab && (!b || b.q)) { b = { ls: [], q: false }; blocos.push(b); }
      if (b) { b.ls.push({ t: l, n: n, sem: sem, cab: cab }); b.q = b.q || q; }
    });
    blocos.forEach(function (b) {
      var bt = b.ls.map(function (l) { return l.n; }).join(' ; '), sem = b.ls.map(function (l) { return l.sem; }).join(' ; '), dt = /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/.exec(bt); if (!b.q) return;
      r.mensagens++;
      if (!dt || +dt[2] > 12 || +dt[1] > 31) { r.semData = (r.semData || 0) + 1; return; }
      var o = { data: (dt[3].length === 2 ? '20' + dt[3] : dt[3]) + '-' + ('0' + dt[2]).slice(-2) + '-' + ('0' + dt[1]).slice(-2), hora: '', mapa: mapasDoTexto(bt, c)[0] || '', equipe: '', origem: 'NOTA', chave: 'n' + hash(bt.replace(/\s+/g, ' ')), trecho: b.ls.map(function (l) { return l.t; }).join(' '), fotos: 0, arqs: [], boa: true };
      if (o.data < de || o.data > ate) { r.fora++; return; }
      o.rgb = lerRgb(sem); o.freezer = lerFreezer(sem); o.barris = lerBarris(sem);
      var pdv = [], m, re = /\b(?:PDV|CLIENTE|NB)\s*[:=-]?\s*([A-Z0-9]+)/g; while ((m = re.exec(sem))) pdv.push('PDV ' + m[1]); o.cliente = pdv.join(' e ').slice(0, 80);
      var obs = b.ls.filter(function (l) { return !l.cab; }).map(function (l) { return l.t; }), nota = b.ls.map(function (l) { return (/\(([^)]+)\)/.exec(l.cab ? l.t : '') || [])[1]; }).filter(Boolean);
      obs = [obs.concat(nota).join('. ').slice(0, 110)].filter(Boolean);
      var nome = b.ls.map(function (l) { return (/\bmot(?:orista)?\b[.:]?\s*(.+?)(?=\s+[-–]\s|\s*[-–]?\s*\bmapa\b|\s*[-–]?\s*\d{1,2}\/\d|\s*\(|$)/i.exec(l.t) || [])[1]; }).filter(Boolean)[0] || '', cs = nome ? motoristasParecidos(nome, c) : [];
      var regs = c.mapas[o.mapa] || [], linha = regs.length === 1 ? regs[0] : null, mot = linha && cs.length && naLinha(linha, cs, c) || '', a = null;
      if (!mot && cs.length > 1 && !linha) { var noDia = cs.filter(function (k) { return Object.keys(c.mapas).some(function (n) { return c.mapas[n].some(function (g) { return g.data === o.data && naLinha(g, [k], c); }); }); }); if (noDia.length === 1) cs = noDia; }
      if (!mot && cs.length === 1) mot = cs[0];
      var ajs = pessoasDoTexto(b.ls.filter(function (l) { return !l.cab; }).map(function (l) { return l.t; }), c).quem.map(function (l) { return l.filter(function (k) { return k !== mot; })[0]; }).filter(Boolean);
      if (!o.mapa && mot && (a = mapaDaEquipe([[mot]], o.data, c))) {
        if (a.mapa) { o.mapa = a.mapa; linha = (c.mapas[a.mapa] || [])[0]; obs.push('Mapa achado pelo motorista' + (a.data === o.data ? '' : ', de ' + R.dataBR(a.data)) + ', confira'); }
        else { linha = a.linha; obs.push('Teve os mapas ' + a.dois.join(' e ') + ' em ' + R.dataBR(a.data)); }
      }
      if (mot && linha && naLinha(linha, [mot], c)) { if (ajs.length || !o.mapa) o.equipe = [mot].concat(ajs.length ? ajs : c.equipeDe ? c.equipeDe(linha).map(function (p) { return p.f + '|' + p.c; }) : []).filter(function (k, i, l) { return l.indexOf(k) === i; }).join(','); } // sem ajudante escrito, vale a equipe do mapa
      else if (mot) { o.equipe = [mot].concat(ajs).join(','); if (linha) o.diverge = true, obs.push('Na ROTINA o motorista do mapa é ' + (linha.mot_nome || 'ninguém') + ', confira a equipe'); }
      else if (nome) obs.push(cs.length ? 'Há mais de um motorista ' + nome.toUpperCase() + ', informe o código' : 'Não achei o motorista ' + nome.toUpperCase());
      if (!mot && nome && linha) o.equipe = ''; // o nome não ajudou, mas o mapa existe
      o.obs = obs.join('. ').slice(0, 200);
      r.itens.push(o);
    });
    return r;
  }

  // ---------- junta o que chega com o que já está: a foto traz a equipe, a nota traz a quantidade ----------
  function motDe(o) { var e = o.eq ? o.eq.map(function (p) { return p.f + '|' + p.c; }) : (o.equipe || '').split(','); return e.filter(function (k) { return k.indexOf('MOTORISTA|') === 0; })[0] || ''; }
  function qtds(o) { return [qt(o.rgb), qt(o.freezer), o.barris || ''].join('|'); }
  function temQtd(o) { return !!(qt(o.rgb) || qt(o.freezer) || o.barris); }
  function parDe(o, lista) { // o mesmo mapa; sem mapa em um dos dois, o mesmo motorista até 1 dia de diferença
    var l = lista.filter(function (x) {
      if (x.usada || x.origem === 'WHATSAPP' && o.origem === 'WHATSAPP' || x === o) return false;
      if (x.mapa && o.mapa) return x.mapa === o.mapa;
      return !!motDe(o) && motDe(o) === motDe(x) && Math.abs(Date.parse(x.data) - Date.parse(o.data)) <= 86400000;
    });
    return l.filter(function (x) { return temQtd(x) && qtds(x) === qtds(o); })[0] || l.filter(function (x) { return !temQtd(x) || !temQtd(o); })[0] || l[0] || null;
  }
  function unir(x, o) { // x já existe; só completa o que falta. A quantidade diferente é trocada pela de o
    var n = {}; ['id', 'data', 'mapa', 'cliente', 'rgb', 'freezer', 'barris', 'equipe', 'obs', 'origem', 'chave'].forEach(function (k) { n[k] = x[k] == null ? '' : x[k]; });
    n.mapa = x.mapa || o.mapa; n.cliente = x.cliente || o.cliente || '';
    if (temQtd(o)) { n.rgb = o.rgb; n.freezer = o.freezer; n.barris = o.barris || ''; }
    if (!x.equipe || x.origem !== 'WHATSAPP' && o.origem === 'WHATSAPP' && (o.equipe || '').split(',').length > x.equipe.split(',').length) n.equipe = o.equipe && (!x.mapa || o.origem === 'WHATSAPP') ? o.equipe : x.equipe || '';
    if (o.obs && (x.obs || '').indexOf(o.obs) < 0) n.obs = [x.obs, o.obs].filter(Boolean).join('. ').slice(0, 200);
    return n;
  }
  // itens novos: marca o que cada um faz (NOVA, COMPLETA, TROCA) e tira o que não muda nada
  function cruzar(itens, existentes) {
    var base = existentes.map(function (x) { return Object.assign({}, x); }), r = { itens: [], iguais: 0 };
    itens.filter(function (o) { return o.origem === 'WHATSAPP'; }).concat(itens.filter(function (o) { return o.origem !== 'WHATSAPP'; })).forEach(function (o) {
      var x = o.boa ? parDe(o, base) : null, y = x ? null : o.boa ? parDe(o, r.itens.filter(function (z) { return z.acao === 'NOVA' && z.boa; })) : null;
      if (y && (!temQtd(y) || !temQtd(o) || qtds(y) === qtds(o))) { var j = unir(y, o); Object.assign(y, { mapa: j.mapa, cliente: j.cliente, rgb: j.rgb, freezer: j.freezer, barris: j.barris, equipe: j.equipe, obs: j.obs, usada: true, trecho: y.trecho + ' / ' + o.trecho }); return; }
      if (!x) { o.acao = 'NOVA'; if (y) { o.repete = true; o.boa = false; } r.itens.push(o); return; }
      x.usada = true; var u = unir(x, o);
      if (u.mapa === (x.mapa || '') && u.cliente === (x.cliente || '') && qtds(u) === qtds(x) && u.equipe === (x.equipe || '')) { r.iguais++; return; }
      o.acao = temQtd(x) && temQtd(o) && qtds(x) !== qtds(o) ? 'TROCA' : 'COMPLETA'; o.alvo = x; o.boa = o.acao === 'COMPLETA' && !o.diverge;
      ['mapa', 'cliente', 'rgb', 'freezer', 'barris', 'equipe'].forEach(function (k) { o[k] = u[k]; }); o.data = x.data; o.obs = u.obs;
      r.itens.push(o);
    });
    r.itens.sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; });
    return r;
  }
  function aviso(o) { return (o.obs || '').split('. ').filter(function (p) { return p && o.trecho.indexOf(p) < 0; }).join('. '); } // o que o texto lido já diz não se repete
  function lerTexto(texto, c, de, ate) { return mensagens(texto).length ? lerConversa(texto, c, de, ate) : lerNota(texto, c, de, ate); }

  function ehRecolha(t) { return new RegExp('RECOLH|\\bRGB\\b|BARRIL|BARRIS|VASILHAME|GARRAFEIRA|ENGRADADO|\\b' + FRZ + '\\b').test(t); }
  // junta a foto com o que a mesma pessoa escreveu logo depois (até 10 minutos, até a próxima foto)
  function juntar(ms, c) {
    var out = [], aberto = {};
    function dados(t) { t = R.norm(semTelefone(t)); return { mapa: mapasDoTexto(t, c).length, q: lerRgb(t.replace(/\b\d{5,6}\b/g, ' ')) !== '' }; }
    ms.forEach(function (x) {
      var a = aberto[x.autor], perto = a && x.min - a.ate >= 0 && x.min - a.ate <= 10, n = dados(x.texto), v = a && dados(a.texto);
      if (perto && (x.foto ? !a.texto.trim() : !(n.mapa && v.mapa) && !(n.q && v.q))) { a.texto += (a.texto.trim() ? '\n' : '') + x.texto; a.ate = x.min; if (x.foto) { a.fotos++; if (x.arq) a.arqs.push(x.arq); } return; }
      a = Object.assign({}, x, { fotos: x.foto ? 1 : 0, arqs: x.foto && x.arq ? [x.arq] : [], ate: x.min }); out.push(a);
      if (x.foto) aberto[x.autor] = a; else delete aberto[x.autor];
    });
    return out;
  }
  function lerConversa(texto, c, de, ate) {
    var ms = mensagens(texto), r = { mensagens: ms.length, fora: 0, soFoto: 0, itens: [] };
    juntar(ms, c).forEach(function (x) {
      var limpo = semTelefone(x.texto), t = R.norm(limpo);
      var ls = limpo.split('\n').map(function (l) { return l.trim(); }).filter(Boolean), nomes = pessoasDoTexto(ls, c);
      if (x.fotos && !ls.length) { if (x.data >= de && x.data <= ate) r.soFoto++; return; }
      var rel = (x.texto.match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g) || []).length > 1 ? lerNota(x.texto, c, de, ate) : null; // alguém mandou a relação pronta na conversa
      if (rel && rel.itens.length + rel.fora > 1) { r.itens = r.itens.concat(rel.itens); r.fora += rel.fora; return; }
      if (!ehRecolha(t) && !(nomes.quem.length > 1 || x.fotos && nomes.quem.length)) return; // fala de recolha, ou traz a equipe
      // uma mensagem com vários mapas vira uma recolha para cada mapa
      var blocos = [[]];
      if (mapasDoTexto(ls.map(R.norm).join(' \n '), c).length > 1) ls.forEach(function (l) { if (mapasDoTexto(R.norm(l), c).length && mapasDoTexto(blocos[blocos.length - 1].map(R.norm).join(' '), c).length) blocos.push([]); blocos[blocos.length - 1].push(l); });
      else blocos = [ls];
      blocos.forEach(function (b, i) {
        var bt = b.map(R.norm).join(' ; '), o = { data: x.data, hora: x.hora, mapa: mapasDoTexto(bt, c)[0] || '', cliente: '', equipe: '', obs: '', origem: 'WHATSAPP', chave: hash([x.data, x.hora + (x.fotos ? ':' + x.seg + ' foto' : ''), R.norm(x.autor), R.norm(x.fotos ? ls[0] : x.texto), i].join('|')), trecho: b.join(' '), fotos: x.fotos, arqs: x.arqs };
        var semMapa = bt.replace(/\bMAPAS?\s*(?:N[º°O.]*\s*)?[:=-]?\s*\d{2,3}\.?\d{3}\b/g, ' ').replace(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g, ' ');
        o.rgb = lerRgb(semMapa); o.freezer = lerFreezer(semMapa); o.barris = lerBarris(semMapa);
        var dt = /\b(?:DIA|DATA)\s*[:=-]?\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(bt); // data escrita na mensagem vale mais que a do envio
        if (dt && Number(dt[2]) >= 1 && Number(dt[2]) <= 12 && Number(dt[1]) >= 1 && Number(dt[1]) <= 31) {
          var mm = ('0' + dt[2]).slice(-2), y = dt[3] ? (dt[3].length === 2 ? '20' + dt[3] : dt[3]) : mm > x.data.slice(5, 7) ? Number(x.data.slice(0, 4)) - 1 : x.data.slice(0, 4);
          o.data = y + '-' + mm + '-' + ('0' + dt[1]).slice(-2);
        }
        b.forEach(function (l) { var q; if (!o.cliente && (q = /^\W*(?:nome do |c[óo]d(?:igo)? do )?(?:cliente|pdv|nb|local|evento|estabelecimento)\b\s*[:=-]?\s*(.+)$/i.exec(l))) o.cliente = q[1].replace(/\s+/g, ' ').trim().slice(0, 80); });
        var gente = blocos.length > 1 ? pessoasDoTexto(b, c) : nomes, obs = [], naoAchei = gente.sem.concat(gente.quem.length ? gente.talvez || [] : []), linha = null, m;
        if (!o.mapa && gente.quem.length && (m = mapaDaEquipe(gente.quem, o.data, c)) && m.mapa) { o.mapa = m.mapa; obs.push('Mapa achado pela equipe' + (m.data === o.data ? '' : ', de ' + R.dataBR(m.data)) + ', confira'); }
        if (!o.mapa && !gente.quem.length) { // sem mapa e sem nomes: se quem mandou tem um só mapa no dia, é esse
          var eu = /\s/.test(x.autor.trim()) ? quemE(x.autor, '', c) : [];
          if (eu.length && (m = mapaDaEquipe([eu], o.data, c)) && m.mapa && m.data === o.data) { o.mapa = m.mapa; obs.push('Mapa achado por quem enviou, confira'); }
        }
        var regs = c.mapas[o.mapa] || []; if (regs.length === 1) linha = regs[0];
        // os nomes escritos valem; se algum não foi achado e o mapa existe, vale a equipe do mapa
        if (gente.quem.length && !(linha && (naoAchei.length || gente.quem.length === 1 && naLinha(linha, gente.quem[0], c)))) { // só o motorista escrito: a equipe é a do mapa
          var temMot = false;
          o.equipe = gente.quem.map(function (l) {
            var k = linha && naLinha(linha, l, c) || (l.length > 1 && temMot ? l.filter(function (q) { return q.indexOf('AJUDANTE|') === 0; })[0] : l.filter(function (q) { return q.indexOf('MOTORISTA|') === 0; })[0]) || l[0];
            if (k.indexOf('MOTORISTA|') === 0) temMot = true; return k;
          }).filter(function (k, j, a) { return a.indexOf(k) === j; }).slice(0, 5).join(',');
        }
        if (naoAchei.length) obs.push('Não achei no cadastro: ' + naoAchei.join(', '));
        o.obs = obs.join('. ').slice(0, 200);
        if (o.data < de || o.data > ate) { r.fora++; return; }
        o.boa = (!!(o.rgb || o.freezer || o.barris) && !!(o.mapa || o.equipe || o.cliente || /RECOLH/.test(bt)) || !!(o.fotos && o.equipe) || gente.quem.length > 1) && !/\?\s*$/.test(b.join(' ')); // pergunta ou conversa solta fica desmarcada
        r.itens.push(o);
      });
    });
    return r;
  }
  // .txt, ou o .zip que o WhatsApp exporta. Devolve { texto, foto(nome) }: as fotos só são abertas para mostrar na tela, nada é enviado.
  function lerArquivo(arquivo) {
    function pedaco(de, tam) { return arquivo.slice(de, de + tam).arrayBuffer().then(function (b) { return new DataView(b); }); }
    function texto(u) { var utf16 = u[0] === 0xFF && u[1] === 0xFE; return new TextDecoder(utf16 ? 'utf-16le' : 'utf-8').decode(u); }
    return pedaco(0, 4).then(function (v) {
      if (v.byteLength < 4 || v.getUint32(0, true) !== 0x04034B50) return arquivo.arrayBuffer().then(function (b) { return { texto: texto(new Uint8Array(b)), foto: function () { return Promise.resolve(null); } }; });
      var fim = Math.min(arquivo.size, 66000);
      return pedaco(arquivo.size - fim, fim).then(function (f) { // a lista de arquivos fica no fim do zip
        var i = fim - 22; while (i >= 0 && f.getUint32(i, true) !== 0x06054B50) i--;
        if (i < 0) throw new Error('O arquivo ' + arquivo.name + ' está incompleto. Exporte a conversa de novo.');
        return pedaco(f.getUint32(i + 16, true), f.getUint32(i + 12, true));
      }).then(function (d) {
        var arqs = {}, p = 0, chat = '';
        while (p + 46 <= d.byteLength && d.getUint32(p, true) === 0x02014B50) {
          var n = d.getUint16(p + 28, true), nome = new TextDecoder().decode(new Uint8Array(d.buffer, p + 46, n)).split('/').pop();
          if (nome) { arqs[nome] = { met: d.getUint16(p + 10, true), tam: d.getUint32(p + 20, true), de: d.getUint32(p + 42, true) }; if (/\.txt$/i.test(nome) && (!chat || /chat|conversa|whatsapp/i.test(nome))) chat = nome; }
          p += 46 + n + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
        }
        function abrir(nome) {
          var a = arqs[nome]; if (!a) return Promise.resolve(null);
          return pedaco(a.de, 30).then(function (h) {
            var ini = a.de + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = arquivo.slice(ini, ini + a.tam);
            return a.met === 0 ? b : new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
          });
        }
        if (!chat) throw new Error('Não achei a conversa (.txt) dentro de ' + arquivo.name + '.');
        return abrir(chat).then(function (b) { return b.arrayBuffer(); }).then(function (b) { return { texto: texto(new Uint8Array(b)), foto: abrir }; });
      });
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
    el.innerHTML = '<div class="acoes" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px"><button class="btn azul" id="rcZap">' + X.icone('subir') + 'Importar WhatsApp ou bloco de notas</button><button class="btn" id="rcNova">+ Recolha</button><button class="btn" id="rcExp"' + (todas.length ? '' : ' disabled') + '>' + X.icone('baixar') + 'Exportar para os gestores</button></div>' +
      '<div class="cartoes rm-kpis">' + [[X.num(todas.length), 'Recolhas'], [X.num(soma('rgb')), 'Caixas de RGB'], [X.num(soma('freezer')), 'Freezers' + (todas.some(function (o) { return o.barris; }) ? ' (e ' + X.num(todas.reduce(function (a, o) { return a + (o.barris ? o.barris.split(' ').reduce(function (b, y) { return b + Number(y.split('x')[0]); }, 0) : 0); }, 0)) + ' barris)' : '')], [X.moeda(d.pessoas.reduce(function (a, p) { return a + p.recolha; }, 0)), 'A pagar'], [falta.length, 'Para conferir'], [todas.filter(function (o) { return !o.paga; }).length, 'Fora do pagamento']].map(function (k, i) { return '<div class="cartao' + (i > 3 && k[0] ? ' erro' : '') + '"><span>' + k[1] + '</span><b>' + k[0] + '</b></div>'; }).join('') + '</div>' +
      '<p class="conf-ajuda" style="margin-top:0">Cada pessoa da equipe ganha a recolha inteira, pelo valor do nível dela. Só entra no pagamento a recolha com quantidade e equipe.</p>' +
      '<div class="chips" style="padding:0 0 10px">' + [['', 'Todas'], ['FALTA', 'Para conferir'], ['NAOPAGA', 'Fora do pagamento']].map(function (s) { return '<button class="chip' + (V.so === s[0] ? ' ativo' : '') + '" data-rc-so="' + s[0] + '">' + s[1] + '</button>'; }).join('') + '</div>' +
      '<div class="tabela-wrap"><table class="lista"><tr><th>Data</th><th>Mapa</th><th>Cliente ou local</th><th class="px-r">RGB (caixas)</th><th class="px-r">Freezer</th><th>Barris</th><th>Equipe</th><th class="px-r">Valor da equipe</th><th>Situação</th><th></th></tr>' + l.map(function (o) {
        return '<tr><td>' + R.dataBR(o.data) + '</td><td><b>' + (esc(o.mapa) || '-') + '</b></td><td>' + (esc(o.cliente) || '-') + (o.obs ? '<br><small>' + esc(o.obs) + '</small>' : '') + '</td><td class="px-r">' + X.num(o.rgb) + '</td><td class="px-r">' + X.num(o.freezer) + '</td><td>' + (esc(barrisTxt(o.barris)) || '-') + '</td><td>' + (equipeTxt(o).map(esc).join('<br>') || '-') + '</td><td class="px-r">' + X.moeda(o.valor) + '</td>' +
          '<td>' + (o.falta.length || o.confira.length ? (o.falta.length ? '<span class="px-st dif">Falta</span> ' + esc(o.falta.join(', ')) : '') + (o.confira.length ? '<br><span class="px-st pend">Confira</span> ' + esc(o.confira.join(', ')) : '') : '<span class="px-st ok">Completa</span>') + '</td>' +
          '<td style="white-space:nowrap">' + (X.podeEditar(o.data) ? '<button class="btn pequeno" data-rc-ed="' + esc(o.id) + '">' + (o.falta.length ? 'Completar' : 'Editar') + '</button>' : '') + '</td></tr>';
      }).join('') + (l.length ? '' : '<tr><td colspan="10">' + (todas.length ? 'Nenhuma recolha neste filtro.' : 'Nenhuma recolha neste mês. Importe a conversa do WhatsApp, o bloco de notas ou use + Recolha.') + '</td></tr>') + '</table></div>';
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
    var esc = X.esc, eq = {}, aj = 0; (o && o.equipe ? o.eq : []).forEach(function (p) { eq[p.f === 'MOTORISTA' ? (eq.mot ? 'mot2' : 'mot') : 'aj' + (++aj)] = p.c; });
    X.abrirModal(o ? 'Recolha de ' + R.dataBR(o.data) : 'Nova recolha',
      '<div class="form-grade"><div class="campo c3"><label for="rcData">Data</label><input id="rcData" type="date" min="' + d.de + '" max="' + d.ate + '" value="' + (o ? o.data : d.ate < R.hojeISO() ? d.ate : R.hojeISO()) + '"></div><div class="campo c3"><label for="rcMapa">Mapa</label><input id="rcMapa" inputmode="numeric" value="' + esc(o ? o.mapa : '') + '"></div></div>' +
      '<div class="campo"><label for="rcCli">Cliente ou local</label><input id="rcCli" maxlength="80" value="' + esc(o ? o.cliente : '') + '"></div>' +
      '<div class="form-grade"><div class="campo c3"><label for="rcRgb">RGB (caixas)</label><input id="rcRgb" inputmode="numeric" value="' + (o && o.rgb ? o.rgb : '') + '"></div><div class="campo c3"><label for="rcFrz">Freezers</label><input id="rcFrz" inputmode="numeric" value="' + (o && o.freezer ? o.freezer : '') + '"></div><div class="campo c3"><label for="rcB30">Barris de 30 L</label><input id="rcB30" inputmode="numeric" value="' + (o ? barrisDe(o.barris, '30') : '') + '"></div><div class="campo c3"><label for="rcB50">Barris de 50 L</label><input id="rcB50" inputmode="numeric" value="' + (o ? barrisDe(o.barris, '50') : '') + '"></div></div>' +
      '<h3 class="px-sub">Equipe</h3><p class="conf-ajuda" id="rcEq"></p><div class="form-grade">' + SLOTS.map(function (s) { return '<div class="campo c3"><label for="rc_' + s + '">' + ROT[s] + ' (código)</label><input id="rc_' + s + '" inputmode="numeric" value="' + (eq[s] || '') + '"><small id="rcN_' + s + '"></small></div>'; }).join('') + '</div>' +
      '<div class="campo"><label for="rcObs">Observação</label><input id="rcObs" maxlength="200" value="' + esc(o ? o.obs : '') + '"></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button>' + (o ? '<button class="btn" id="rcDel">Excluir</button>' : '') + '<button class="btn principal" id="rcOk">Salvar</button>');
    function k(s) { var n = Number(X.$('#rc_' + s).value.replace(/\D/g, '')); return n ? (s.indexOf('mot') === 0 ? 'MOTORISTA|' : 'AJUDANTE|') + n : ''; }
    function dizer() {
      var m = chaveMapa(X.$('#rcMapa').value), regs = d.porMapa[m] || [];
      X.$('#rcEq').textContent = !m ? 'Sem o mapa, digite os códigos da equipe.' : regs.length === 1 ? 'Deixe vazio para usar a equipe do mapa: ' + (d.equipeDe(regs[0]).map(pessoaTxt).join(', ') || 'ninguém com código') + '.' : regs.length ? 'O mapa ' + m + ' tem 2 equipes. Digite os códigos de quem fez a recolha.' : 'O mapa ' + m + ' não está na ROTINA. Digite os códigos da equipe.';
      SLOTS.forEach(function (s) { var c = k(s); X.$('#rcN_' + s).textContent = !c ? '' : d.cad[c] ? d.cad[c].nome : 'Código fora do cadastro'; });
    }
    ['rcMapa'].concat(SLOTS.map(function (s) { return 'rc_' + s; })).forEach(function (id) { X.$('#' + id).addEventListener('input', dizer); }); dizer();
    X.$('#rcOk').addEventListener('click', function () {
      var b = this, data = X.$('#rcData').value, rgb = X.$('#rcRgb').value.replace(/[.\s]/g, ''), frz = X.$('#rcFrz').value.trim(), b30 = X.$('#rcB30').value.trim(), b50 = X.$('#rcB50').value.trim(), ruim = SLOTS.filter(function (s) { return k(s) && !d.cad[k(s)]; })[0];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < d.de || data > d.ate) { X.aviso('A data precisa estar no mês aberto, de ' + R.dataBR(d.de) + ' a ' + R.dataBR(d.ate) + '.', 'erro'); return; }
      if ((rgb && !/^\d{1,4}$/.test(rgb)) || (frz && !/^\d{1,2}$/.test(frz)) || (b30 && !/^\d{1,4}$/.test(b30)) || (b50 && !/^\d{1,4}$/.test(b50))) { X.aviso('Digite a quantidade só com números.', 'erro'); return; }
      if (ruim) { X.aviso('O código do ' + ROT[ruim] + ' não está no cadastro.', 'erro'); return; }
      b.disabled = true;
      raiz.Api.remSalvarRecolhas([{ id: o ? o.id : '', data: data, mapa: chaveMapa(X.$('#rcMapa').value), cliente: X.$('#rcCli').value.trim(), rgb: rgb, freezer: frz, barris: [+b30 ? +b30 + 'x30' : '', +b50 ? +b50 + 'x50' : ''].concat(o && o.barris ? o.barris.split(' ').filter(function (y) { return !/x[35]0$/.test(y); }) : []).filter(Boolean).join(' '), equipe: SLOTS.map(k).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join(','), obs: X.$('#rcObs').value.trim(), origem: o ? o.origem : 'DIGITADA' }])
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
    X.abrirModal('Importar recolhas do WhatsApp ou do bloco de notas',
      '<ul class="conf-regras"><li><b>WhatsApp</b>: abra a conversa e use <b>Exportar conversa</b>. Escolha aqui o .zip do jeito que ele vem, ou o .txt.</li><li><b>Bloco de notas</b>: escolha o .txt ou cole o texto, uma recolha embaixo da outra, com motorista, data e, se tiver, o mapa.</li><li>Pode usar os dois juntos. O site cruza pelo mapa ou pelo motorista e o dia: a nota completa a quantidade, e a conversa completa a equipe.</li><li>Se a quantidade está na foto, exporte <b>com mídia</b>: a foto aparece ao lado e você digita as caixas.</li><li>Entram as recolhas de <b>' + R.dataBR(d.de) + ' a ' + R.dataBR(d.ate) + '</b>. A mesma recolha não entra duas vezes.</li><li>O site guarda só os dados da recolha. O texto da conversa, as fotos e os telefones não são gravados.</li></ul>' +
      '<label class="conf-zona"><input type="file" id="rcArq" multiple accept=".txt,.zip"><span>' + X.icone('subir') + '<b>Clique para escolher</b> a conversa, a nota ou os dois</span></label><div class="campo" style="margin-top:10px"><label for="rcTxt">Ou cole aqui a conversa ou o bloco de notas</label><textarea id="rcTxt" rows="4"></textarea></div><div id="rcPrevia"></div>',
      '<button class="btn" data-fechar-modal>Cancelar</button><button class="btn principal" id="rcEnviar" disabled>Importar</button>');
    X.$('#modal .modal-caixa').classList.add('larga');
    function marcados() { return X.$$('[data-rc-m]').filter(function (c) { return c.checked; }).map(function (c) { return r.itens[+c.dataset.rcM]; }); }
    function campo(i, k, v, rot) { return '<input data-rc-c="' + i + '|' + k + '" inputmode="numeric" aria-label="' + rot + '" value="' + (v || '') + '" style="width:' + (k === 'mapa' ? 76 : 54) + 'px;padding:5px 6px;border:1px solid var(--linha-card);border-radius:7px;font:inherit">'; }
    function botao() { var n = r ? marcados().length : 0; X.$('#rcEnviar').disabled = !n; X.$('#rcEnviar').textContent = n ? 'Importar ' + n : 'Importar'; }
    var fontes = [];
    function ler() {
      r = { mensagens: 0, fora: 0, soFoto: 0, semData: 0, itens: [] };
      var c = { cad: d.cad, mapas: d.porMapa, equipeDe: d.equipeDe }, fotos = fontes.map(function (f) { return f.foto; }).filter(Boolean), foto = fotos.length ? function (n) { return fotos.reduce(function (p, f) { return p.then(function (b) { return b || f(n); }); }, Promise.resolve(null)); } : null;
      fontes.concat(X.$('#rcTxt').value.trim() ? [{ texto: X.$('#rcTxt').value }] : []).forEach(function (f) { var x = lerTexto(f.texto, c, d.de, d.ate); ['mensagens', 'fora', 'soFoto', 'semData'].forEach(function (k) { r[k] += x[k] || 0; }); r.itens = r.itens.concat(x.itens); });
      var n0 = r.itens.length, vi = {}; r.itens = r.itens.filter(function (o) { if (ja[o.chave] || vi[o.chave]) return false; vi[o.chave] = 1; return true; });
      var cz = cruzar(r.itens, d.recolhas), rep = n0 - r.itens.length + cz.iguais; r.itens = cz.itens;
      var ps = preparar(r.itens, d.porMapa, d.equipeDe, d.cad);
      X.$('#rcPrevia').innerHTML = !r.mensagens ? '<p class="conf-erro-txt">Não reconheci recolhas. No bloco de notas, cada uma precisa do motorista ou do mapa, da data (dia/mês/ano) e da quantidade. A conversa do WhatsApp precisa ser a que ele exporta.</p>' :
        '<p class="conf-ajuda">' + X.num(r.mensagens) + ' mensagens ou anotações lidas, ' + ps.length + ' para importar neste mês' + (rep ? ', ' + rep + ' já estavam no site' : '') + '.' + (r.semData ? ' Anotações sem data: ' + r.semData + ', ficaram de fora.' : '') + (r.soFoto ? ' Fotos sem nada escrito: ' + r.soFoto + ', ficaram de fora.' : '') + (r.fora ? ' De outro mês: ' + r.fora + ' (para importar, troque o mês no alto da página).' : '') + ' As desmarcadas precisam da sua conferência: parecem só conversa, já têm outra quantidade ou o motorista não bate. Digite aqui a quantidade que faltar, ou complete depois, na lista.</p>' +
        (ps.length ? '<div class="tabela-wrap"><table class="lista conf-previa"><tr><th></th><th>O que faz</th><th>Data</th><th>Mapa</th><th>Cliente ou local</th><th class="px-r">RGB</th><th class="px-r">Freezer</th><th>Barris</th><th>Equipe</th><th>Falta</th><th>Mensagem</th><th>Foto</th></tr>' + ps.map(function (o, i) {
          return '<tr><td><input type="checkbox" data-rc-m="' + i + '" aria-label="Importar esta"' + (o.boa ? ' checked' : '') + '></td><td>' + (o.acao === 'NOVA' ? 'Nova' : o.acao === 'COMPLETA' ? '<b>Completa</b> a que já está na lista' : '<span class="px-st dif">Troca</span> Já tem ' + esc([qt(o.alvo.rgb) ? qt(o.alvo.rgb) + ' cx' : '', qt(o.alvo.freezer) ? qt(o.alvo.freezer) + ' freezer' : '', barrisTxt(o.alvo.barris)].filter(Boolean).join(', '))) + '</td><td>' + R.dataBR(o.data) + '</td><td>' + campo(i, 'mapa', esc(o.mapa), 'Mapa') + '</td><td>' + (esc(o.cliente) || '-') + '</td><td>' + campo(i, 'rgb', o.rgb, 'Caixas de RGB') + '</td><td>' + campo(i, 'freezer', o.freezer, 'Freezers') + '</td><td>' + (esc(barrisTxt(o.barris)) || '-') + '</td><td>' + (equipeTxt(o).map(esc).join('<br>') || '-') + '</td><td>' + (esc(o.falta.concat(o.confira).join(', ')) || '<span class="px-st ok">Nada</span>') + '</td><td><small>' + esc(o.trecho.slice(0, 160)) + (aviso(o) ? '<br><b>' + esc(aviso(o)) + '</b>' : '') + '</small></td><td data-rc-f="' + i + '">' + (o.fotos ? '<small>' + (o.arqs.length ? '…' : 'sem a foto no arquivo') + '</small>' : '') + '</td></tr>';
        }).join('') + '</table></div>' : '');
      X.$$('[data-rc-m]').forEach(function (c) { c.addEventListener('change', botao); }); botao();
      X.$$('[data-rc-c]').forEach(function (c) {
        c.addEventListener('input', function () { var p = c.dataset.rcC.split('|'), v = c.value.replace(/\D/g, ''); r.itens[+p[0]][p[1]] = v && Number(v); if (p[1] === 'mapa') r.itens[+p[0]].mapa = v; var m = X.$('[data-rc-m="' + p[0] + '"]'); if (v && !m.checked) { m.checked = true; botao(); } });
      });
      if (foto) r.itens.forEach(function (o, i) {
        if (!o.arqs.length) return;
        Promise.all(o.arqs.map(foto)).then(function (l) {
          var el = X.$('[data-rc-f="' + i + '"]'); if (!el) return; el.textContent = '';
          l.forEach(function (b) { if (!b) { el.textContent = 'sem a foto no arquivo'; return; } var a = document.createElement('a'), im = new Image(); a.href = im.src = URL.createObjectURL(b.slice(0, b.size, 'image/jpeg')); a.target = '_blank'; a.title = 'Abrir a foto'; im.alt = 'Foto da recolha'; im.style.cssText = 'height:90px;border-radius:6px;margin:2px'; a.appendChild(im); el.appendChild(a); });
        }).catch(function () { /* sem a foto, a linha continua valendo */ });
      });
    }
    X.$('#rcArq').addEventListener('change', function () { var l = Array.prototype.slice.call(this.files), el = X.$('#rcPrevia'); this.value = ''; if (!l.length) return; el.innerHTML = '<div class="carregando">Lendo a conversa…</div>'; Promise.all(l.map(lerArquivo)).then(function (x) { fontes = x; ler(); }).catch(function (e) { el.innerHTML = '<p class="conf-erro-txt">' + esc(e.message) + '</p>'; }); });
    X.$('#rcTxt').addEventListener('input', function () { if (this.value.trim() || fontes.length) ler(); });
    X.$('#rcEnviar').addEventListener('click', function () {
      var b = this; b.disabled = true;
      raiz.Api.remSalvarRecolhas(marcados().map(function (o) { return { id: o.alvo ? o.alvo.id : '', data: o.data, mapa: o.mapa, cliente: o.cliente, rgb: o.rgb, freezer: o.freezer, barris: o.barris || '', equipe: o.equipe, obs: o.obs, origem: o.origem, chave: o.chave }; }))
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
    var CAB = ['DATA', 'MAPA', 'CLIENTE OU LOCAL', 'RGB (CAIXAS)', 'FREEZER', 'BARRIS', 'MOTORISTA', 'AJUDANTES', 'VALOR DA EQUIPE', 'SITUAÇÃO', 'O QUE FALTA', 'OBSERVAÇÃO', 'ORIGEM'], LARG = [12, 10, 34, 13, 10, 24, 34, 44, 16, 14, 40, 34, 13];
    function linha(o) {
      function de(f) { return o.eq.filter(function (p) { return p.f === f; }).map(pessoaTxt).join('\n'); }
      return { cor: !o.paga ? 'FFFFC7CE' : o.falta.length || o.confira.length ? 'FFFFF2CC' : '', v: [R.dataBR(o.data), o.mapa ? Number(o.mapa) : '', o.cliente, o.rgb, o.freezer, barrisTxt(o.barris), de('MOTORISTA'), de('AJUDANTE'), o.valor, !o.paga ? 'NÃO PAGA' : o.falta.length || o.confira.length ? 'CONFERIR' : 'COMPLETA', o.falta.concat(o.confira).join(', '), o.obs, o.origem] };
    }
    folha('RECOLHAS', CAB, d.recolhas.map(linha), LARG, [9]);
    folha('FALTA INFORMAÇÃO', CAB, d.recolhas.filter(function (o) { return o.falta.length || o.confira.length; }).map(linha), LARG, [9]);
    folha('POR PESSOA', ['FUNÇÃO', 'CÓDIGO', 'NOME', 'RECOLHAS', 'RGB (CAIXAS)', 'VALOR POR CAIXA', 'FREEZERS', 'VALOR POR FREEZER', 'TOTAL'], d.pessoas.filter(function (p) { return p.recolhas.length; }).map(function (p) {
      return { v: [p.funcao, p.cod, p.nome, p.recolhas.length, p.rgb, p.recRgb, p.freezers, p.recFreezer, p.recolha] };
    }), [13, 10, 40, 11, 13, 16, 11, 18, 14], [6, 8, 9]);
    return wb;
  }

  raiz.Recolhas = { preparar: preparar, lerConversa: lerConversa, lerNota: lerNota, cruzar: cruzar, lerArquivo: lerArquivo, corpo: corpo, gerarWorkbook: gerarWorkbook };
})(typeof window !== 'undefined' ? window : globalThis);
