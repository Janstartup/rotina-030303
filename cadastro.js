/* =====================================================================
   CADASTRO DE COLABORADORES — leitura dos relatórios do Promax (sem tela)
     01.20.01.47 → motoristas      01.20.01.48 → ajudantes
   Acha as colunas pelo cabeçalho, em qualquer ordem.
   CPF, RG, CNH e celular nunca ficam guardados no navegador: vão para a
   aba FICHAS da planilha e só Administrador e Gestor conseguem ler.
   ===================================================================== */
(function (raiz) {
  'use strict';
  var R = raiz.Regras;
  var CAMPOS = [
    ['cpf', 'CPF'], ['rg', 'RG'], ['cnh', 'CNH'], ['cnh_validade', 'Validade da CNH'], ['admissao', 'Admissão'], ['inativacao', 'Inativação'],
    ['celular', 'Celular'], ['supervisor', 'Supervisor de rota'], ['jornada', 'Jornada'], ['tipo', 'Tipo'], ['cluster', 'Cluster'], ['padronizada', 'Equipe padronizada']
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
  raiz.Cadastro = { CAMPOS: CAMPOS, DATAS: DATAS, ler: ler, valor: valor, cpfValido: cpfValido };
})(typeof window !== 'undefined' ? window : globalThis);
