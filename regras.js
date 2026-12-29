/* =====================================================================
   ROTINA 03.03.03 — Regras do sistema
   - leitura das abas do Excel (rotina manual)
   - leitura das respostas do Formulário Google (online)
   - junção manual + online
   - divergências de mapa, placa e colaborador
   - competência com fechamento no dia 28
   Funciona no navegador (window.Regras) e no Node (para testes).
   ===================================================================== */
(function (raiz) {
  'use strict';

  // ---------- utilidades de texto ----------
  function norm(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toUpperCase().replace(/\s+/g, ' ').trim();
  }
  function normPlaca(s) { return norm(s).replace(/[^A-Z0-9]/g, ''); }
  function normMapa(v) {
    var s = String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
    return s;
  }
  function mapaValido(m) { return /^\d{6}$/.test(String(m || '')); }
  function placaValida(p) { return /^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(String(p || '')); }

  // palavras que, sozinhas, significam "ninguém"
  var VAZIOS = ['', '0', '00', '000', '0000', 'X', '.', '-', 'NA', 'N/A', 'NAO', 'NAO TEM', 'NENHUM',
    'SEM', 'NQ', 'FALTA', 'BANCO DE HORAS', 'OO', 'O'];
  function ehVazio(s) {
    var n = norm(s).replace(/[.,;]+$/, '').trim();
    return VAZIOS.indexOf(n) >= 0 || /^0+$/.test(n);
  }

  function hojeISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dataBR(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso);
  }
  function brParaISO(br) {
    var m = String(br || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    return m ? m[3] + '-' + pad(+m[2]) + '-' + pad(+m[1]) : '';
  }
  function primeirosNomes(nome, n) { return norm(nome).split(' ').slice(0, n || 2).join(' '); }

  // ---------- competência (mês de pagamento) ----------
  // O mês de pagamento vai do dia 26 do mês anterior ao dia 25 (ex.: dezembro = 26/11 a 25/12).
  // O prazo para finalizar (conferir e corrigir) é o dia 28 do mês da competência.
  function competencia(iso, diaInicio) {
    var dia = diaInicio || 26;
    var p = String(iso).split('-').map(Number);
    var ano = p[0], mes = p[1];
    if (p[2] >= dia) { mes += 1; if (mes > 12) { mes = 1; ano += 1; } }
    return ano + '-' + pad(mes);
  }
  function periodoDaCompetencia(comp, diaInicio) {
    var dia = diaInicio || 26;
    var p = comp.split('-').map(Number);
    var anoIni = p[0], mesIni = p[1] - 1;
    if (mesIni < 1) { mesIni = 12; anoIni -= 1; }
    return { de: anoIni + '-' + pad(mesIni) + '-' + pad(dia), ate: comp + '-' + pad(dia - 1) };
  }
  // o Administrador pode escolher outra data para um mês (config.prazos)
  function prazoDaCompetencia(comp, config) {
    config = config || {};
    return (config.prazos || {})[comp] || comp + '-' + pad(config.diaPrazo || 28);
  }
  // ABERTA | PRAZO_ENCERRADO (passou do dia 28) | FECHADA (Administrador fechou) | REABERTA (Administrador reabriu)
  function situacaoCompetencia(comp, config, hoje) {
    config = config || {};
    if ((config.fechadas || []).indexOf(comp) >= 0) return 'FECHADA';
    if ((config.reabertas || []).indexOf(comp) >= 0) return 'REABERTA';
    if ((hoje || hojeISO()) > prazoDaCompetencia(comp, config)) return 'PRAZO_ENCERRADO';
    return 'ABERTA';
  }
  function competenciaTravada(comp, config, hoje) {
    var s = situacaoCompetencia(comp, config, hoje);
    return s === 'FECHADA' || s === 'PRAZO_ENCERRADO';
  }
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
    'setembro', 'outubro', 'novembro', 'dezembro'];
  // mês dos mapas com o dia que começa e o dia que termina: "26/11 a 25/12 · dezembro/2026"
  function rotuloMes(comp, diaInicio) {
    var p = periodoDaCompetencia(comp, diaInicio);
    return dataBR(p.de).slice(0, 5) + ' a ' + dataBR(p.ate).slice(0, 5) + ' · ' + nomeCompetencia(comp);
  }
  function nomeCompetencia(comp) {
    var p = comp.split('-');
    return MESES[+p[1] - 1] + '/' + p[0];
  }

  // ---------- cadastro ----------
  function montarCadastro(lista) {
    var cad = { lista: [], porFuncao: { MOTORISTA: {}, AJUDANTE: {}, PUXADOR: {} } };
    (lista || []).forEach(function (c) {
      var item = { cod: Number(c.cod), nome: norm(c.nome), funcao: norm(c.funcao), status: c.status || 'Ativo' };
      if (!item.nome || isNaN(item.cod)) return;
      cad.lista.push(item);
      if (!cad.porFuncao[item.funcao]) cad.porFuncao[item.funcao] = {};
      cad.porFuncao[item.funcao][item.cod] = item;
    });
    return cad;
  }
  var ORDEM = { MOT: ['MOTORISTA', 'PUXADOR', 'AJUDANTE'], AJ: ['AJUDANTE', 'PUXADOR', 'MOTORISTA'] };

  function porCodigo(cad, cod, slot) {
    var ordem = ORDEM[slot] || ORDEM.AJ;
    for (var i = 0; i < ordem.length; i++) {
      var f = cad.porFuncao[ordem[i]];
      if (f && f[cod]) return f[cod];
    }
    return null;
  }
  function porNome(cad, texto, slot) {
    var tokens = norm(texto).replace(/[^A-Z ]/g, ' ').split(' ')
      .filter(function (t) { return t.length >= 3 && ['COD', 'CODIGO', 'CODIGI', 'MAPA'].indexOf(t) < 0; });
    if (!tokens.length) return null;
    var ordem = ORDEM[slot] || ORDEM.AJ;
    for (var i = 0; i < ordem.length; i++) {
      var achados = cad.lista.filter(function (c) {
        if (c.funcao !== ordem[i]) return false;
        var partes = c.nome.split(' ');
        return tokens.every(function (t) {
          return partes.some(function (p) { return p === t || (t.length >= 4 && p.indexOf(t) === 0); });
        });
      });
      if (achados.length === 1) return achados[0];
      if (achados.length > 1) return null; // ambíguo: melhor não chutar
    }
    return null;
  }
  // nomes conferem? compara o primeiro nome e, se houver, o segundo
  // distância de edição (tolera erro de digitação: WELINTON x WELITON)
  function distancia(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) { d[i] = [i]; }
    for (j = 0; j <= n; j++) { d[0][j] = j; }
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return d[m][n];
  }
  function parecidos(a, b) {
    if (a === b) return true;
    if (a.length >= 3 && b.length >= 3 && (a.indexOf(b) === 0 || b.indexOf(a) === 0)) return true;
    var lim = Math.min(a.length, b.length) >= 6 ? 2 : (Math.min(a.length, b.length) >= 4 ? 1 : 0);
    return distancia(a, b) <= lim;
  }
  // nomes conferem? compara o primeiro nome e, se houver, o segundo
  function nomesConferem(a, b) {
    var PART = ['DE', 'DA', 'DO', 'DAS', 'DOS', 'E'];
    function tk(s) { return norm(s).replace(/[^A-Z ]/g, ' ').split(' ').filter(function (t) { return t && PART.indexOf(t) < 0; }); }
    var x = tk(a), y = tk(b);
    if (!x[0] || !y[0] || !parecidos(x[0], y[0])) return false;
    if (x[1] && y[1]) return parecidos(x[1], y[1]);
    return true;
  }

  // ---------- leitura de um campo de pessoa do formulário ----------
  // Exemplos reais: "714", "Adriel 284", "Carlos jose salazar 94", "1010,958", "Reginaldo", "1.007", "Codigi 882"
  function lerCampoPessoas(texto) {
    var t = String(texto == null ? '' : texto).replace(/(\d)\.(\d{3})\b/g, '$1$2');
    if (ehVazio(t)) return [];
    var nums = t.match(/\d+/g) || [];
    nums = nums.filter(function (n) { return Number(n) > 0; });
    var nome = t.replace(/\d+/g, ' ').replace(/[^A-Za-zÀ-ÿ ]/g, ' ').trim();
    if (ehVazio(nome)) nome = '';
    if (!nums.length) return nome ? [{ cod: null, texto: nome }] : [];
    return nums.map(function (n, i) { return { cod: Number(n), texto: i === 0 ? nome : '' }; });
  }

  // resolve uma pessoa: devolve {cod, nome, funcao, achou}
  function resolver(cad, p, slot) {
    if (p.cod != null) {
      var c = porCodigo(cad, p.cod, slot);
      if (c) {
        // se o texto digitado indica outra pessoa com o mesmo código em outra função, usa o nome
        if (p.texto && !nomesConferem(c.nome, p.texto)) {
          var n = porNome(cad, p.texto, slot);
          if (n && n.cod === p.cod) return { cod: n.cod, nome: n.nome, funcao: n.funcao, achou: true };
        }
        return { cod: c.cod, nome: c.nome, funcao: c.funcao, achou: true };
      }
      return { cod: p.cod, nome: p.texto ? norm(p.texto) : '', funcao: '', achou: false };
    }
    var achado = porNome(cad, p.texto, slot);
    if (achado) return { cod: achado.cod, nome: achado.nome, funcao: achado.funcao, achou: true };
    return { cod: null, nome: norm(p.texto), funcao: '', achou: false };
  }

  // ---------- registro ----------
  var CAMPOS_PESSOA = ['mot', 'mot2', 'aj1', 'aj2', 'aj3', 'aj4'];
  function registroVazio() {
    return {
      id: '', data: '', mapa: '', placa: '',
      mot_cod: null, mot_nome: '', mot2_cod: null, mot2_nome: '',
      aj1_cod: null, aj1_nome: '', aj2_cod: null, aj2_nome: '', aj3_cod: null, aj3_nome: '', aj4_cod: null, aj4_nome: '',
      promax: '', obs: '', origem: 'MANUAL', online: null, online_conferido: false, form_hora: '',
      editado_no_site: false, excluido: false,
      criado_por: '', criado_em: '', alterado_por: '', alterado_em: ''
    };
  }
  function novoId() {
    return 'R' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function equipe(r) {
    return CAMPOS_PESSOA.map(function (k) {
      return { slot: k, cod: r[k + '_cod'], nome: r[k + '_nome'] };
    }).filter(function (p) { return p.cod != null && p.cod !== '' || p.nome; });
  }
  function ajudantes(r) { return equipe(r).filter(function (p) { return p.slot.indexOf('aj') === 0; }); }

  // ---------- leitura das abas do Excel (rotina manual) ----------
  // linhas: matriz (cada linha = array de células), como o SheetJS entrega com header:1
  function abaParaRegistros(nomeAba, linhas, anoPadrao) {
    var avisos = [], regs = [];
    var iHead = -1;
    for (var i = 0; i < Math.min(linhas.length, 10); i++) {
      var l = (linhas[i] || []).map(norm);
      if (l.indexOf('MOTORISTA') >= 0 && l.indexOf('MAPA') >= 0) { iHead = i; break; }
    }
    if (iHead < 0) return { registros: [], avisos: ['Aba "' + nomeAba + '": não achei o cabeçalho (MOTORISTA / MAPA).'] };
    var h = linhas[iHead].map(norm);
    // as colunas CÓD aparecem várias vezes; usamos a posição logo após cada nome
    function col(nome, depois) {
      for (var j = depois || 0; j < h.length; j++) if (h[j] === nome) return j;
      return -1;
    }
    var c = {
      mot: col('MOTORISTA'), mot2: col('MOTORISTA 2'), data: col('DATA'), mapa: col('MAPA'),
      placa: col('PLACA'), aj1: col('AJUDANTE 1'), aj2: col('AJUDANTE 2'), aj3: col('AJUDANTE 3'), aj4: col('AJUDANTE 4'),
      promax: col('PROMAX'), obs: col('OBS')
    };
    var dataAba = '';
    var m = String(nomeAba).match(/(\d{1,2})[-_.\/](\d{1,2})/);
    if (m) dataAba = (anoPadrao || new Date().getFullYear()) + '-' + pad(+m[2]) + '-' + pad(+m[1]);

    for (var k = iHead + 1; k < linhas.length; k++) {
      var L = linhas[k] || [];
      function v(idx) { return idx >= 0 ? L[idx] : ''; }
      function cod(idx) { var x = idx >= 0 ? String(L[idx + 1] == null ? '' : L[idx + 1]).replace(/\D/g, '') : ''; return x ? Number(x) : null; }
      var motNome = norm(v(c.mot));
      if (!motNome && !normMapa(v(c.mapa))) continue;
      var r = registroVazio();
      r.data = paraISO(v(c.data)) || dataAba;
      r.mapa = normMapa(v(c.mapa));
      r.placa = normPlaca(v(c.placa));
      r.mot_nome = motNome; r.mot_cod = cod(c.mot);
      r.mot2_nome = norm(v(c.mot2)); r.mot2_cod = cod(c.mot2);
      r.aj1_nome = norm(v(c.aj1)); r.aj1_cod = cod(c.aj1);
      r.aj2_nome = norm(v(c.aj2)); r.aj2_cod = cod(c.aj2);
      r.aj3_nome = norm(v(c.aj3)); r.aj3_cod = cod(c.aj3);
      r.aj4_nome = norm(v(c.aj4)); r.aj4_cod = cod(c.aj4);
      var pm = norm(v(c.promax));
      r.promax = pm.indexOf('OK') === 0 ? 'OK' : '';
      r.obs = norm(v(c.obs));
      r.origem = 'MANUAL';
      if (!r.data) avisos.push('Aba "' + nomeAba + '", linha ' + (k + 1) + ': sem data.');
      regs.push(r);
    }
    return { registros: regs, avisos: avisos };
  }
  function paraISO(v) {
    if (v == null || v === '') return '';
    if (v instanceof Date) return v.getFullYear() + '-' + pad(v.getMonth() + 1) + '-' + pad(v.getDate());
    if (typeof v === 'number') { // número de série do Excel
      var d = new Date(Math.round((v - 25569) * 86400000));
      return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
    }
    var s = String(v);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    return brParaISO(s);
  }

  // ---------- leitura das respostas do Formulário Google ----------
  function lerCsv(texto) {
    var linhas = [], linha = [], campo = '', aspas = false;
    texto = String(texto).replace(/^﻿/, '');
    for (var i = 0; i < texto.length; i++) {
      var ch = texto[i];
      if (aspas) {
        if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; }
        else campo += ch;
      } else if (ch === '"') aspas = true;
      else if (ch === ',') { linha.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && texto[i + 1] === '\n') i++;
        linha.push(campo); linhas.push(linha); linha = []; campo = '';
      } else campo += ch;
    }
    if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
    return linhas;
  }

  // linhas: matriz com cabeçalho na primeira linha (CSV ou planilha de respostas)
  function formularioParaRegistros(linhas, cad) {
    var avisos = [], porMapa = {}, ignoradas = { entrada: 0, vazias: 0, duplicadas: 0 };
    if (!linhas.length) return { registros: [], avisos: ['Arquivo vazio.'], ignoradas: ignoradas };
    var h = linhas[0].map(norm);
    function achar(prefixo) { for (var j = 0; j < h.length; j++) if (h[j].indexOf(prefixo) === 0) return j; return -1; }
    var c = {
      hora: achar('CARIMBO'), mapa: achar('NUMERO DO MAPA'), mot: achar('MOTORISTA'),
      aj1: achar('AJUDANTE 01'), aj2: achar('AJUDANTE 02'), placa: achar('PLACA'), tipo: achar('SAIDA OU ENTRADA')
    };
    if (c.hora < 0 || c.mapa < 0 || c.mot < 0) {
      return { registros: [], avisos: ['Não reconheci o formulário: faltam as colunas Carimbo de data/hora, Numero do mapa ou MOTORISTA.'], ignoradas: ignoradas };
    }
    for (var i = 1; i < linhas.length; i++) {
      var L = linhas[i];
      if (!L || !L[c.hora]) { ignoradas.vazias++; continue; }
      if (c.tipo >= 0 && norm(L[c.tipo]).indexOf('ENTRADA') === 0) { ignoradas.entrada++; continue; }
      var hora = String(L[c.hora]).trim();
      var data = brParaISO(hora) || paraISO(L[c.hora]);
      var r = registroVazio();
      r.origem = 'ONLINE';
      r.data = data;
      r.form_hora = hora;
      r.mapa = normMapa(L[c.mapa]);
      r.placa = normPlaca(L[c.placa]);
      var mot = lerCampoPessoas(L[c.mot]);
      var linhaTxt = 'Formulário ' + hora;
      if (mot.length) {
        var pm = resolver(cad, mot[0], 'MOT');
        r.mot_cod = pm.cod; r.mot_nome = pm.nome;
        if (!pm.achou) avisos.push(linhaTxt + ': motorista "' + L[c.mot] + '" não encontrado no cadastro.');
      } else avisos.push(linhaTxt + ': sem motorista.');

      var pessoas = lerCampoPessoas(L[c.aj1]).concat(c.aj2 >= 0 ? lerCampoPessoas(L[c.aj2]) : []);
      var slots = ['aj1', 'aj2', 'aj3', 'aj4'], s = 0;
      pessoas.forEach(function (p) {
        var res = resolver(cad, p, 'AJ');
        if (!res.achou) avisos.push(linhaTxt + ': ajudante "' + (p.cod || '') + ' ' + (p.texto || '') + '" não encontrado no cadastro.');
        if (res.funcao === 'MOTORISTA' && !r.mot2_nome) { r.mot2_cod = res.cod; r.mot2_nome = res.nome; return; }
        if (r.mot_cod != null && res.cod === r.mot_cod && res.funcao === 'MOTORISTA') return; // repetiu o motorista
        if (s < slots.length) { r[slots[s] + '_cod'] = res.cod; r[slots[s] + '_nome'] = res.nome; s++; }
        else avisos.push(linhaTxt + ': mais de 4 ajudantes, sobrou ' + res.nome);
      });
      var chave = mapaValido(r.mapa) ? r.mapa : 'X' + r.data + '|' + r.mot_cod + '|' + r.placa;
      if (porMapa[chave]) ignoradas.duplicadas++; // fica a resposta mais recente
      porMapa[chave] = r;
    }
    var regs = Object.keys(porMapa).map(function (k) { return porMapa[k]; });
    return { registros: regs, avisos: avisos, ignoradas: ignoradas };
  }

  // ---------- junção manual + online ----------
  // mapa feito por duas equipes: a 2ª fica em outra linha, marcada na OBS com "2ª EQUIPE"
  function segundaEquipe(r) { return /\b2\S? EQUIPE\b/.test(norm(r && r.obs)); }
  // ajudantes terceirizados não têm código: a marca fica na OBS e o mapa vale só com o motorista
  function terceirizado(r) { return /TERCEIRIZAD/.test(norm(r && r.obs)); }
  function mapaDuplo(linhas) { return linhas.length > 1 && linhas.filter(function (r) { return !segundaEquipe(r); }).length <= 1; }
  function chaveRegistro(r) {
    return mapaValido(r.mapa) ? 'M' + r.mapa + (segundaEquipe(r) ? '|2' : '') : 'X' + r.data + '|' + (r.mot_cod || norm(r.mot_nome)) + '|' + r.placa;
  }
  function fotoEquipe(r) {
    var f = { data: r.data, placa: r.placa, form_hora: r.form_hora };
    CAMPOS_PESSOA.forEach(function (k) { f[k + '_cod'] = r[k + '_cod']; f[k + '_nome'] = r[k + '_nome']; });
    return f;
  }
  function copiarEquipe(destino, origem) {
    ['data', 'mapa', 'placa'].forEach(function (k) { if (origem[k]) destino[k] = origem[k]; });
    CAMPOS_PESSOA.forEach(function (k) { destino[k + '_cod'] = origem[k + '_cod']; destino[k + '_nome'] = origem[k + '_nome']; });
  }
  function mesmaEquipe(a, b) {
    function cods(r) {
      return CAMPOS_PESSOA.map(function (k) { return r[k + '_cod'] != null ? String(r[k + '_cod']) : primeirosNomes(r[k + '_nome']); })
        .filter(Boolean).sort().join(',');
    }
    return cods(a) === cods(b);
  }

  // junta "novos" nos "existentes". Devolve a lista nova e um resumo.
  function mesclar(existentes, novos, usuario, agora) {
    var lista = existentes.slice();
    var indice = {};
    lista.forEach(function (r, i) { if (!r.excluido) indice[chaveRegistro(r)] = i; });
    var res = { inseridos: 0, atualizados: 0, iguais: 0, preservados: 0, juntados: 0, alterados: [] };
    novos.forEach(function (n) {
      var k = chaveRegistro(n), i2 = indice[k + '|2'];
      // resposta do formulário de quem é da 2ª equipe vai para a linha dela
      if (i2 != null && n.mot_nome && mesmaPessoa({ slot: 'mot', cod: n.mot_cod, nome: n.mot_nome }, { slot: 'mot', cod: lista[i2].mot_cod, nome: lista[i2].mot_nome })) k += '|2';
      var i = indice[k];
      if (i == null) {
        var r = Object.assign(registroVazio(), n);
        r.id = novoId(); r.criado_por = usuario; r.criado_em = agora;
        if (r.origem === 'ONLINE') r.online = fotoEquipe(n);
        lista.push(r); indice[k] = lista.length - 1; res.inseridos++;
        res.alterados.push({ acao: 'INCLUIR', antes: null, depois: r });
        return;
      }
      var e = lista[i], antes = JSON.parse(JSON.stringify(e));
      if (n.origem === 'ONLINE') {
        var foto = fotoEquipe(n);
        if (e.origem === 'MANUAL') { e.origem = 'AMBOS'; e.online = foto; e.online_conferido = false; e.form_hora = n.form_hora; res.juntados++; }
        else if (JSON.stringify(e.online) !== JSON.stringify(foto)) {
          e.online = foto; e.online_conferido = false; e.form_hora = n.form_hora;
          if (e.origem === 'ONLINE' && !e.editado_no_site) copiarEquipe(e, n);
          res.atualizados++;
        } else { res.iguais++; return; }
      } else { // MANUAL chegando
        if (e.editado_no_site) { res.preservados++; return; }
        if (e.origem === 'ONLINE') { e.origem = 'AMBOS'; res.juntados++; }
        var mudou = !mesmaEquipe(e, n) || e.placa !== n.placa || e.data !== n.data ||
          (n.promax && e.promax !== n.promax) || (n.obs && e.obs !== n.obs);
        if (!mudou && antes.origem === e.origem) { res.iguais++; return; }
        copiarEquipe(e, n);
        if (n.promax) e.promax = n.promax;
        if (n.obs) e.obs = n.obs;
        if (antes.origem !== 'ONLINE') res.atualizados++;
      }
      e.alterado_por = usuario; e.alterado_em = agora;
      res.alterados.push({ acao: 'ALTERAR', antes: antes, depois: e });
    });
    return { lista: lista, resumo: res };
  }

  // É a mesma pessoa? O código sozinho não basta: motorista e ajudante podem ter o mesmo número
  // (ex.: 326 é um GUSTAVO motorista e outro GUSTAVO ajudante).
  function mesmaPessoa(p, q) {
    function motorista(x) { return String(x.slot || '').indexOf('mot') === 0; }
    var a = norm(p.nome), b = norm(q.nome), papel = motorista(p) === motorista(q);
    if (p.cod != null && q.cod != null) {
      if (Number(p.cod) === Number(q.cod)) {
        if (!a || !b) return papel;
        if (papel) return parecidos(a.split(' ')[0], b.split(' ')[0]);
        return a.indexOf(' ') > 0 && b.indexOf(' ') > 0 && nomesConferem(a, b);
      }
      return !papel && a === b && a.split(' ').length > 2; // dirigiu num mapa e ajudou em outro
    }
    return a.indexOf(' ') > 0 && primeirosNomes(a, 3) === primeirosNomes(b, 3);
  }

  // ---------- divergências ----------
  // devolve { porId: {id: [alertas]}, contagem: {tipo: n} }
  // alerta: {tipo, nivel: 'erro'|'info', msg}
  function divergencias(registros, cad, xadrez) {
    var ativos = registros.filter(function (r) { return !r.excluido; });
    var porId = {}, contagem = {};
    function add(r, tipo, nivel, msg, rep) {
      var a = { tipo: tipo, nivel: nivel, msg: msg };
      if (rep) a.rep = rep; // em quais mapas a pessoa está (para conferir com a 03.11.29)
      (porId[r.id] = porId[r.id] || []).push(a);
      if (nivel === 'erro') contagem[tipo] = (contagem[tipo] || 0) + 1;
    }
    function rotulo(r) { return 'mapa ' + (r.mapa || '?') + ' (' + primeirosNomes(r.mot_nome) + ')'; }

    // 1) mapa repetido
    var mapas = {};
    ativos.forEach(function (r) { if (mapaValido(r.mapa)) (mapas[r.mapa] = mapas[r.mapa] || []).push(r); });
    Object.keys(mapas).forEach(function (m) {
      var g = mapas[m];
      if (mapaDuplo(g)) g.forEach(function (r) {
        add(r, 'DUAS_EQUIPES', 'info', (segundaEquipe(r) ? 'Esta é a 2ª equipe. A outra: ' : 'Este mapa tem outra equipe: ') +
          g.filter(function (o) { return o !== r; }).map(function (o) { return dataBR(o.data) + ' ' + primeirosNomes(o.mot_nome); }).join('; '));
      });
      else if (g.length > 1) g.forEach(function (r) {
        add(r, 'MAPA_REPETIDO', 'erro', 'Mapa ' + m + ' lançado ' + g.length + ' vezes (' +
          g.filter(function (o) { return o !== r; }).map(function (o) { return dataBR(o.data) + ' ' + primeirosNomes(o.mot_nome); }).join('; ') + ')');
      });
    });

    var porDia = {};
    ativos.forEach(function (r) { (porDia[r.data] = porDia[r.data] || []).push(r); });

    Object.keys(porDia).forEach(function (dia) {
      var regs = porDia[dia];
      // 2) placa repetida com motoristas diferentes
      var placas = {};
      regs.forEach(function (r) { if (r.placa) (placas[r.placa] = placas[r.placa] || []).push(r); });
      Object.keys(placas).forEach(function (p) {
        var g = placas[p];
        if (mapaDuplo(g) && g.every(function (r) { return r.mapa === g[0].mapa; })) return; // as duas equipes do mesmo mapa
        var mots = {};
        g.forEach(function (r) { mots[r.mot_cod || primeirosNomes(r.mot_nome)] = 1; });
        if (Object.keys(mots).length > 1) g.forEach(function (r) {
          add(r, 'PLACA_REPETIDA', 'erro', 'Placa ' + p + ' também no ' +
            g.filter(function (o) { return o !== r; }).map(rotulo).join(', '));
        });
      });
      // 3) mesma pessoa em mais de um mapa no dia
      var pessoas = [];
      regs.forEach(function (r) {
        var vistos = [];
        equipe(r).forEach(function (p) {
          if (vistos.some(function (q) { return mesmaPessoa(p, q); })) { add(r, 'PESSOA_REPETIDA', 'erro', p.nome + ' aparece duas vezes no mesmo mapa'); return; }
          vistos.push(p);
          var g = pessoas.filter(function (x) { return mesmaPessoa(p, x[0].p); })[0];
          if (g) g.push({ r: r, p: p }); else pessoas.push([{ r: r, p: p }]);
        });
      });
      pessoas.forEach(function (g) {
        if (g.length < 2) return;
        var motoristas = {};
        g.forEach(function (x) { motoristas[x.r.mot_cod || primeirosNomes(x.r.mot_nome)] = 1; });
        var recarga = Object.keys(motoristas).length === 1;
        g.forEach(function (x) {
          if (recarga) {
            if (x.p.slot === 'mot') add(x.r, 'RECARGA', 'info', 'Recarga: mesma equipe em ' + g.length + ' mapas no dia');
            return;
          }
          var outros = g.filter(function (o) { return o.r !== x.r; });
          add(x.r, 'COLABORADOR_REPETIDO', 'erro', x.p.nome + ' também está no ' + outros.map(function (o) { return rotulo(o.r); }).join(', '),
            { aqui: { id: x.r.id, p: x.p }, outros: outros.map(function (o) { return { id: o.r.id, p: o.p }; }) });
        });
      });
      // 4) por linha
      regs.forEach(function (r) {
        if (!r.mot_nome && r.mot_cod == null) add(r, 'SEM_MOTORISTA', 'erro', 'Linha sem motorista');
        if (!ajudantes(r).length && !terceirizado(r)) add(r, 'SEM_AJUDANTE', 'erro', 'Nenhum ajudante lançado');
        if (!mapaValido(r.mapa)) add(r, 'MAPA_INVALIDO', 'erro', 'Mapa "' + (r.mapa || '') + '" não tem 6 dígitos');
        if (r.placa && !placaValida(r.placa)) add(r, 'PLACA_INVALIDA', 'erro', 'Placa "' + r.placa + '" fora do padrão');
        if (!r.placa) add(r, 'SEM_PLACA', 'erro', 'Linha sem placa');
        // código x nome
        if (cad) equipe(r).forEach(function (p) {
          if (p.cod == null || !p.nome) return;
          var slot = p.slot.indexOf('mot') === 0 ? 'MOT' : 'AJ';
          var certo = null;
          (ORDEM[slot]).some(function (f) {
            var c = cad.porFuncao[f] && cad.porFuncao[f][p.cod];
            if (c && nomesConferem(c.nome, p.nome)) { certo = c; return true; }
            return false;
          });
          if (!certo) {
            var c1 = porCodigo(cad, p.cod, slot);
            if (c1) add(r, 'CODIGO_NOME', 'erro', 'Cód. ' + p.cod + ' é ' + c1.nome + ', mas está escrito ' + p.nome);
            else add(r, 'CODIGO_DESCONHECIDO', 'info', 'Cód. ' + p.cod + ' (' + p.nome + ') não está no cadastro');
          }
        });
        // 5) manual x formulário
        if (r.origem === 'AMBOS' && r.online && !r.online_conferido) {
          if (!mesmaEquipe(r, r.online)) {
            add(r, 'MANUAL_X_ONLINE', 'erro', 'Formulário diz: ' + equipe(r.online).map(function (p) {
              return (p.cod != null ? p.cod + ' ' : '') + (p.nome ? primeirosNomes(p.nome) : '(não cadastrado)');
            }).join(', '));
          }
          if (r.online.placa && r.placa && r.online.placa !== r.placa) {
            add(r, 'MANUAL_X_ONLINE', 'erro', 'Formulário diz placa ' + r.online.placa);
          }
        }
      });
    });

    // 6) comparação com o Xadrez do mês (informativo)
    if (xadrez && xadrez.length) {
      var porMot = {};
      xadrez.forEach(function (x) { if (x.mot_cod != null) porMot[x.mes + '|' + x.mot_cod] = x; });
      ativos.forEach(function (r) {
        if (r.mot_cod == null) return;
        var x = porMot[String(r.data).slice(0, 7) + '|' + r.mot_cod];
        if (!x) return;
        var doX = [x.aj1_cod, x.aj2_cod, x.aj3_cod].filter(function (c) { return c != null; }).map(String).sort().join(',');
        var daLinha = ajudantes(r).map(function (p) { return String(p.cod); }).sort().join(',');
        if (doX && doX !== daLinha) {
          add(r, 'FORA_XADREZ', 'info', 'Equipe do Xadrez: ' + [x.aj1_cod ? x.aj1_cod + ' ' + primeirosNomes(x.aj1_nome) : '',
            x.aj2_cod ? x.aj2_cod + ' ' + primeirosNomes(x.aj2_nome) : '', x.aj3_cod ? x.aj3_cod + ' ' + primeirosNomes(x.aj3_nome) : ''].filter(Boolean).join(', '));
        }
      });
    }
    return { porId: porId, contagem: contagem };
  }
  function divergeDoFormulario(r) {
    return r.origem === 'AMBOS' && !!r.online && !r.online_conferido &&
      (!mesmaEquipe(r, r.online) || (!!r.online.placa && !!r.placa && r.online.placa !== r.placa));
  }
  function temErro(alertas) { return (alertas || []).some(function (a) { return a.nivel === 'erro'; }); }

  var NOMES_ALERTA = {
    MAPA_REPETIDO: 'Mapa repetido', DUAS_EQUIPES: 'Duas equipes', PLACA_REPETIDA: 'Placa repetida', COLABORADOR_REPETIDO: 'Colaborador em 2 mapas',
    PESSOA_REPETIDA: 'Pessoa duplicada na linha', SEM_MOTORISTA: 'Sem motorista', SEM_AJUDANTE: 'Sem ajudante',
    MAPA_INVALIDO: 'Mapa inválido', PLACA_INVALIDA: 'Placa inválida', SEM_PLACA: 'Sem placa',
    CODIGO_NOME: 'Código ≠ nome', CODIGO_DESCONHECIDO: 'Código fora do cadastro',
    MANUAL_X_ONLINE: 'Manual ≠ formulário', FORA_XADREZ: 'Fora do Xadrez', RECARGA: 'Recarga'
  };

  // ---------- validação do formulário de edição ----------
  function validarRegistro(r, cad) {
    var erros = [];
    if (!r.data) erros.push('Informe a data.');
    if (!mapaValido(r.mapa)) erros.push('O mapa precisa ter 6 dígitos.');
    if (!r.placa) erros.push('Informe a placa.');
    else if (!placaValida(r.placa)) erros.push('Placa fora do padrão (ex.: QAK7341).');
    if (!r.mot_nome) erros.push('Informe o motorista.');
    if (cad) equipe(r).forEach(function (p) {
      if (p.cod != null && !p.nome) erros.push('Cód. ' + p.cod + ' sem nome.');
    });
    return erros;
  }

  // ---------- leitura da planilha do Xadrez ----------
  // procura a sequência PLACA, PROMAX, MOTORISTA, PROMAX, AJUDANTE 1, PROMAX, AJUDANTE 2 no cabeçalho
  function xadrezDaPlanilha(linhas, mes) {
    var iH = -1, base = -1;
    for (var i = 0; i < Math.min(linhas.length, 10) && iH < 0; i++) {
      var h = (linhas[i] || []).map(norm);
      for (var j = 0; j < h.length; j++) {
        if (h[j] === 'PLACA' && h[j + 2] === 'MOTORISTA' && h[j + 4] === 'AJUDANTE 1') { iH = i; base = j; break; }
      }
    }
    if (iH < 0) return { linhas: [], avisos: ['Não achei o cabeçalho do Xadrez (PLACA, PROMAX, MOTORISTA, PROMAX, AJUDANTE 1...).'] };
    var cab = linhas[iH].map(norm);
    var cCidade = cab.indexOf('CIDADE'), cFixo = cab.indexOf('FIXO?');
    var cPux = [], k;
    for (k = base + 7; k < cab.length; k++) if (cab[k].indexOf('PUXADOR') === 0) cPux.push(k);
    var out = [];
    function num(x) { var s = String(x == null ? '' : x).replace(/\D/g, ''); return s ? Number(s) : null; }
    for (k = iH + 1; k < linhas.length; k++) {
      var L = linhas[k] || [];
      var placa = normPlaca(L[base]), mot = norm(L[base + 2]);
      if (!placa && !mot) continue;
      var prazo = '';
      for (var z = base + 7; z < Math.min(L.length, base + 14); z++) if (/^D\+\d/.test(norm(L[z]))) { prazo = norm(L[z]); break; }
      out.push({
        mes: mes, cidade: cCidade >= 0 ? String(L[cCidade] || '').trim() : '', placa: placa,
        situacao: cFixo >= 0 ? norm(L[cFixo]) : '',
        mot_cod: num(L[base + 1]), mot_nome: mot,
        aj1_cod: num(L[base + 3]), aj1_nome: norm(L[base + 4]),
        aj2_cod: num(L[base + 5]), aj2_nome: norm(L[base + 6]),
        puxador: cPux.map(function (c) { return norm(L[c]); }).filter(Boolean).join(' / '),
        prazo: prazo
      });
    }
    return { linhas: out, avisos: [] };
  }

  // ---------- leitura das bases de colaboradores (BASE MOTORISTA / AUXILIAR / PUXADOR) ----------
  // Só lê código, nome, função e situação. CPF, telefone e afins são ignorados de propósito.
  function colaboradoresDaPlanilha(linhas, funcao) {
    var iH = -1, h = [];
    for (var i = 0; i < Math.min(linhas.length, 10); i++) {
      h = (linhas[i] || []).map(norm);
      if (h.indexOf('PROMAX') >= 0 && h.indexOf('COLABORADOR') >= 0) { iH = i; break; }
    }
    if (iH < 0) return [];
    var cC = h.indexOf('PROMAX'), cN = h.indexOf('COLABORADOR'), cS = h.indexOf('STATUS');
    var out = [];
    for (var k = iH + 1; k < linhas.length; k++) {
      var L = linhas[k] || [];
      var cod = String(L[cC] == null ? '' : L[cC]).replace(/\D/g, ''), nome = norm(L[cN]);
      if (!cod || !nome) continue;
      out.push({ cod: Number(cod), nome: nome, funcao: funcao, status: cS >= 0 && L[cS] ? String(L[cS]).trim() : 'Ativo' });
    }
    return out;
  }

  var Regras = {
    xadrezDaPlanilha: xadrezDaPlanilha, colaboradoresDaPlanilha: colaboradoresDaPlanilha,
    norm: norm, normPlaca: normPlaca, normMapa: normMapa, mapaValido: mapaValido, placaValida: placaValida,
    dataBR: dataBR, brParaISO: brParaISO, paraISO: paraISO, hojeISO: hojeISO, primeirosNomes: primeirosNomes,
    competencia: competencia, periodoDaCompetencia: periodoDaCompetencia, nomeCompetencia: nomeCompetencia,
    prazoDaCompetencia: prazoDaCompetencia, situacaoCompetencia: situacaoCompetencia, competenciaTravada: competenciaTravada,
    montarCadastro: montarCadastro, porCodigo: porCodigo, porNome: porNome, nomesConferem: nomesConferem, mesmaPessoa: mesmaPessoa, rotuloMes: rotuloMes,
    lerCampoPessoas: lerCampoPessoas, resolver: resolver,
    registroVazio: registroVazio, novoId: novoId, equipe: equipe, ajudantes: ajudantes, CAMPOS_PESSOA: CAMPOS_PESSOA,
    abaParaRegistros: abaParaRegistros, lerCsv: lerCsv, formularioParaRegistros: formularioParaRegistros,
    chaveRegistro: chaveRegistro, segundaEquipe: segundaEquipe, terceirizado: terceirizado, mapaDuplo: mapaDuplo, mesclar: mesclar, mesmaEquipe: mesmaEquipe,
    divergencias: divergencias, divergeDoFormulario: divergeDoFormulario, temErro: temErro, NOMES_ALERTA: NOMES_ALERTA, validarRegistro: validarRegistro
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Regras;
  raiz.Regras = Regras;
})(typeof window !== 'undefined' ? window : globalThis);
