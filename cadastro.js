/* =====================================================================
   CADASTRO DE COLABORADORES — leitura dos relatórios do Promax (sem tela)
     01.20.01.47 → motoristas      01.20.01.48 → ajudantes
   e do arquivo do RH (Nome, CPF, Cargo, Departamento, Admissão), que não tem código
   Acha as colunas pelo cabeçalho, em qualquer ordem.
   CPF, RG, CNH e celular nunca ficam guardados no navegador: vão para a
   aba FICHAS da planilha e só Administrador e Gestor conseguem ler.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras;
  var CAMPOS = [
    ['cpf', 'CPF'], ['rg', 'RG'], ['cnh', 'CNH'], ['cnh_validade', 'Validade da CNH'], ['admissao', 'Admissão'], ['inativacao', 'Inativação'],
    ['celular', 'Celular'], ['supervisor', 'Supervisor de rota (1 Dourados, 2 interior)'], ['cidade', 'Cidade do motorista ou ajudante'], ['jornada', 'Jornada'], ['tipo', 'Tipo'], ['cluster', 'Cluster'], ['padronizada', 'Equipe padronizada']
  ];
  var DATAS = ['cnh_validade', 'admissao', 'inativacao'];
  function chave(t) { return R.norm(t).replace(/[^A-Z0-9]/g, ''); }
  function digitos(t) { return String(t == null ? '' : t).replace(/\D/g, ''); }

  // qual campo é cada coluna do cabeçalho ('' = não usada)
  function campoDa(h) {
    if (!h) return '';
    if (/^(COD|CODIGO)(DO|DA)?(MOTORISTA|MOT|AJUDANTE|AJUD|AJU|AJ|PROMAX|COLABORADOR|FUNCIONARIO)?$/.test(h) || h === 'PROMAX') return 'cod';
    if (/^NOME(DO|DA)?(MOTORISTA|MOT|AJUDANTE|AJUD|AJU|AJ|COLABORADOR|FUNCIONARIO|COMPLETO)?$/.test(h) || h === 'COLABORADOR') return 'nome';
    if (/VALID|VENC/.test(h)) return 'cnh_validade';
    if (/CNH|HABILITACAO/.test(h)) return /CATEG|PONT|UF|EMISS/.test(h) ? '' : 'cnh';
    if (/CPF/.test(h)) return 'cpf';
    if (/^(N|NR|NUM|NUMERO)?(DO|DE)?RG$|IDENTIDADE/.test(h)) return 'rg';
    if (/ADMIS/.test(h)) return 'admissao';
    if (/INATIVACAO|DEMISS|DESLIG/.test(h)) return 'inativacao';
    if (/CELULAR|TELEFONE|^FONE/.test(h)) return 'celular';
    if (/SUPERV/.test(h)) return 'supervisor';
    if (/^CIDADE(ATENDIMENTO|DEATENDIMENTO)?$/.test(h)) return 'cidade';
    if (/JORNADA/.test(h)) return 'jornada';
    if (/CLUSTER/.test(h)) return 'cluster';
    if (/PADRONIZ/.test(h)) return 'padronizada';
    if (/^(STATUS|SITUACAO|ATIVO)$/.test(h)) return 'status';
    if (/^TIPO(MOTORISTA|AJUDANTE)?$/.test(h)) return 'tipo';
    return '';
  }
  function data(v) {
    if (/^\d{5}(\.\d+)?$/.test(v)) return new Date((Math.floor(Number(v)) - 25569) * 864e5).toISOString().slice(0, 10); // data do Excel
    var m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(v), i = /^\s*(\d{4})-(\d{2})-(\d{2})/.exec(v);
    if (i) return i[1] === '0000' ? '' : i[1] + '-' + i[2] + '-' + i[3];
    if (!m || !Number(m[1]) || !Number(m[2])) return '';
    return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  }
  function cpfValido(c) {
    if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
    return [9, 10].every(function (n) {
      var s = 0; for (var i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i);
      return (s * 10) % 11 % 10 === Number(c[n]);
    });
  }
  function situacao(v) {
    var t = R.norm(v);
    return /^(I|INATIVO|N|NAO|0)$/.test(t) ? 'Inativo' : /^(B|BLOQUEADO)$/.test(t) ? 'Bloqueado' : /^(A|ATIVO|S|SIM|1)$/.test(t) ? 'Ativo' : '';
  }
  // deixa cada valor no formato em que é guardado
  function valor(campo, v) {
    v = String(v == null ? '' : v).trim();
    if (DATAS.indexOf(campo) >= 0) return data(v);
    if (campo === 'cpf') { v = digitos(v); return Number(v) ? (v.length >= 9 ? ('00' + v).slice(-11) : v) : ''; }
    if (campo === 'cnh') { v = digitos(v); return Number(v) ? v : ''; }
    if (campo === 'rg') return /[1-9]/.test(v) ? v.replace(/^0+(?=\d)/, '') : '';
    if (campo === 'celular') return Number(digitos(v)) ? v : '';
    if (campo === 'cidade') return v.toUpperCase().replace(/\s+/g, ' ');
    if (campo === 'padronizada') return /^(S|SIM|X|1)$/.test(R.norm(v)) ? 'SIM' : '';
    return /^0+$/.test(v) ? '' : v;
  }
  // função pelo número da rotina ou pelas palavras do nome e do topo do arquivo
  function funcaoDo(nome, linhas) {
    var textos = [R.norm(nome), linhas.map(function (l) { return (l || []).map(R.norm).join(' '); }).join(' ')];
    for (var i = 0; i < 2; i++) {
      var t = textos[i], n = /(?:12001|0?102)(47|48)(?!\d)/.exec(t.replace(/[.\-_]/g, ''));
      if (n) return n[1] === '47' ? 'MOTORISTA' : 'AJUDANTE';
      var f = [/MOTORISTA/.test(t) && 'MOTORISTA', /AJUDANTE|AUXILIAR/.test(t) && 'AJUDANTE', /PUXADOR/.test(t) && 'PUXADOR'].filter(Boolean);
      if (f.length === 1) return f[0];
    }
    return '';
  }
  // → null se não achar o cabeçalho; senão { funcao, colunas, ignoradas, pessoas, cpfRuins }
  function ler(nomeArquivo, linhas) {
    for (var i = 0; i < Math.min(25, linhas.length); i++) {
      var cab = (linhas[i] || []).map(function (c) { return String(c == null ? '' : c).trim(); }), hs = cab.map(chave), mapa = hs.map(campoDa);
      if (hs.some(function (h) { return /^(PLACA|(N|NR|NUM|NUMERO)?(DO)?MAPA)$/.test(h); })) return null; // rotina, xadrez ou 03.11.29
      if (mapa.indexOf('cod') < 0) { // "Motorista | Nome Motorista", como na 03.11.29
        var k = hs.indexOf('MOTORISTA') >= 0 ? hs.indexOf('MOTORISTA') : hs.indexOf('AJUDANTE');
        if (k >= 0) mapa[k] = mapa.indexOf('nome') >= 0 ? 'cod' : '';
      } else if (mapa.indexOf('nome') < 0) { // "Código | Motorista"
        var j = hs.indexOf('MOTORISTA') >= 0 ? hs.indexOf('MOTORISTA') : hs.indexOf('AJUDANTE');
        if (j >= 0) mapa[j] = 'nome';
      }
      if (mapa.indexOf('cod') < 0 || mapa.indexOf('nome') < 0) continue;
      var pessoas = {}, ruins = 0;
      linhas.slice(i + 1).forEach(function (l) {
        var cod = Number(digitos(l[mapa.indexOf('cod')])), nome = R.norm(l[mapa.indexOf('nome')]);
        if (!cod || !/[A-Z]/.test(nome)) return; // total, linha vazia ou cabeçalho repetido
        var p = { cod: cod, nome: nome, status: '', ficha: {} };
        mapa.forEach(function (c, n) {
          if (!c || c === 'cod' || c === 'nome') return;
          if (c === 'status') { p.status = p.status || situacao(l[n]); return; }
          var v = valor(c, l[n]); if (!v) return;
          if (c === 'cpf' && !cpfValido(v)) { ruins++; return; }
          // código e nome do supervisor ou da jornada vêm em colunas separadas
          if ((c === 'supervisor' || c === 'jornada') && p.ficha[c]) p.ficha[c] += ' - ' + v; else if (!p.ficha[c]) p.ficha[c] = v;
        });
        if (!p.status && p.ficha.inativacao) p.status = 'Inativo';
        pessoas[cod] = p;
      });
      return { funcao: funcaoDo(nomeArquivo, linhas.slice(0, i + 1)), colunas: cab.filter(function (c, n) { return c && mapa[n]; }), ignoradas: cab.filter(function (c, n) { return c && !mapa[n]; }),
        pessoas: Object.keys(pessoas).map(function (c) { return pessoas[c]; }), cpfRuins: ruins };
    }
    return null;
  }

  // ---------- arquivo do RH: sem código, casa pelo CPF e depois pelo nome ----------
  function lerRh(linhas) {
    for (var i = 0; i < Math.min(15, linhas.length); i++) {
      var hs = (linhas[i] || []).map(chave), mapa = hs.map(campoDa), n = mapa.indexOf('nome'), a = mapa.indexOf('admissao');
      if (n < 0 || a < 0 || mapa.indexOf('cod') >= 0) continue;
      var c = mapa.indexOf('cpf'), g = hs.indexOf('CARGO'), d = hs.indexOf('DEPARTAMENTO');
      return linhas.slice(i + 1).map(function (l) {
        var cpf = c < 0 ? '' : valor('cpf', l[c]);
        return { nome: R.norm(l[n]), cpf: cpfValido(cpf) ? cpf : '', cargo: String((g >= 0 && l[g]) || ''), depto: String((d >= 0 && l[d]) || ''), admissao: valor('admissao', l[a]) };
      }).filter(function (p) { return p.nome && p.admissao; });
    }
    return null;
  }
  var LIGA = { DE: 1, DA: 1, DO: 1, DOS: 1, DAS: 1, E: 1 };
  function partes(n) { return R.norm(n).replace(/[^A-Z ]/g, ' ').split(' ').filter(function (p) { return p && !LIGA[p]; }); }
  function quase(a, b) { // uma ou duas letras de diferença: ELEZAR e ELEAZAR
    if (a === b) return true;
    if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 2) return false;
    var l = [], i, j, ant, t; for (j = 0; j <= b.length; j++) l[j] = j;
    for (i = 1; i <= a.length; i++) { ant = l[0]; l[0] = i; for (j = 1; j <= b.length; j++) { t = l[j]; l[j] = Math.min(l[j] + 1, l[j - 1] + 1, ant + (a[i - 1] === b[j - 1] ? 0 : 1)); ant = t; } }
    return l[b.length] <= 2;
  }
  // o Promax corta o nome em 30 letras e às vezes abrevia o fim ("DOS S.")
  function junto(n) { return R.norm(n).replace(/[^A-Z]/g, ''); } // BARROSCASTILHO e BARROS CASTILHO
  function cortado(curto, longo) { curto = junto(R.norm(curto).replace(/( [A-Z])?\.$/, '')); return curto.length >= 18 && partes(longo).length >= 3 && junto(longo).indexOf(curto) === 0; }
  // pessoas do RH × cadastro; fichas = [{ funcao, cod, cpf, admissao }]
  function casarRh(pessoas, cad, fichas) {
    var fx = {}, r = { total: pessoas.length, achados: 0, novas: 0, cpfs: 0, mudam: [], cpfDif: [], duvidas: [], fora: 0, certos: [] };
    function k(c) { return R.norm(c.funcao) + '|' + Number(c.cod); }
    fichas.forEach(function (f) { fx[k(f)] = f; });
    function cpfDe(c) { return (fx[k(c)] || {}).cpf || ''; }
    pessoas.forEach(function (p) {
      var daRota = !p.cargo || /MOTORISTA|CARGA E DESCARGA|AJUDANTE|PUXAD/.test(R.norm(p.cargo));
      var porCpf = p.cpf ? cad.filter(function (c) { return cpfDe(c) === p.cpf; }) : [];
      var porNome = daRota || partes(p.nome).length > 2 ? cad.filter(function (c) { return junto(c.nome) === junto(p.nome); }) : [];
      if (!porCpf.length && !porNome.length && daRota) { var x = cad.filter(function (c) { return cortado(c.nome, p.nome); }); if (x.length === 1) porNome = x; }
      var lista = porCpf.slice(), dif = porNome.filter(function (c) { return p.cpf && cpfDe(c) && cpfDe(c) !== p.cpf; });
      if (!porCpf.length && dif.length) { r.cpfDif.push(p.nome + ' (código ' + dif.map(function (c) { return c.cod; }).join(', ') + ')'); lista = porNome.slice(); }
      else porNome.forEach(function (c) { if (lista.indexOf(c) < 0 && dif.indexOf(c) < 0) lista.push(c); });
      // a mesma pessoa em outra função (motorista e puxador, por exemplo) tem o mesmo CPF
      lista.slice().forEach(function (c) { var f = cpfDe(c); if (f) cad.forEach(function (o) { if (lista.indexOf(o) < 0 && cpfDe(o) === f) lista.push(o); }); });
      if (!lista.length) {
        if (!daRota) { r.fora++; return; }
        var y = partes(p.nome), ops = cad.map(function (c) {
          var z = partes(c.nome); if (!z.length || !quase(z[0], y[0])) return null;
          return { c: c, n: z.slice(1).filter(function (t) { return y.slice(1).some(function (u) { return quase(t, u); }); }).length / Math.max(1, z.length - 1) };
        }).filter(function (o) { return o && o.n >= 0.5; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 4).map(function (o) { return o.c; });
        r.duvidas.push({ nome: p.nome, cargo: p.cargo, p: p, opcoes: ops, escolha: '' });
        return;
      }
      r.achados++;
      lista.forEach(function (c) {
        var f = fx[k(c)] || {}, n = { funcao: R.norm(c.funcao), cod: Number(c.cod), admissao: p.admissao };
        if (!f.cpf && p.cpf) { n.cpf = p.cpf; r.cpfs++; }
        if (!f.admissao) r.novas++; else if (f.admissao !== p.admissao) r.mudam.push({ nome: c.nome, de: f.admissao, para: p.admissao });
        r.certos.push(n);
      });
    });
    return r;
  }
  // o que vai para a aba FICHAS: os certos e as dúvidas que a pessoa escolheu
  function fichasRh(r) {
    return r.certos.concat(r.duvidas.filter(function (d) { return d.escolha; }).map(function (d) {
      var x = d.escolha.split('|'); return { funcao: x[0], cod: Number(x[1]), admissao: d.p.admissao };
    }));
  }
  raiz.Cadastro = { CAMPOS: CAMPOS, DATAS: DATAS, ler: ler, valor: valor, cpfValido: cpfValido, lerRh: lerRh, casarRh: casarRh, fichasRh: fichasRh };
})(typeof window !== 'undefined' ? window : globalThis);
