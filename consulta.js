/* =====================================================================
   Consulta do colaborador — só leitura, sem login.
   ===================================================================== */
(function () {
  'use strict';
  var R = window.Regras, C = window.CONFIG;
  function $(s) { return document.querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var ultimo = null, escolhida = null;

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.js-titulo').forEach(function (e) { e.textContent = C.NOME_SISTEMA; });
    document.querySelectorAll('.js-subtitulo').forEach(function (e) { e.textContent = C.SUBTITULO; });
    var comp = R.competencia(R.hojeISO(), C.DIA_INICIO || 26);
    var p = R.periodoDaCompetencia(comp, C.DIA_INICIO || 26);
    var prazo = R.prazoDaCompetencia(comp, C.DIA_PRAZO || 28);
    $('#de').value = p.de; $('#ate').value = p.ate;
    $('#prazo').textContent = 'Mês de pagamento de ' + R.nomeCompetencia(comp) + ': mapas de ' + R.dataBR(p.de) + ' a ' + R.dataBR(p.ate) +
      '. Prazo para apontar divergência: até ' + R.dataBR(prazo) + '.';
    var params = new URLSearchParams(location.search);
    if (params.get('q')) { $('#termo').value = params.get('q'); consultar(); }
    $('#formConsulta').addEventListener('submit', function (ev) { ev.preventDefault(); consultar(); });
  });

  function consultar() {
    var termo = $('#termo').value.trim();
    if (!termo) return;
    if (!/^\d+$/.test(termo) && termo.length < 3) { mostrar('<p>Digite pelo menos 3 letras do nome, ou o código.</p>'); return; }
    mostrar('<p>Consultando…</p>');
    Api.consultaPublica(termo, $('#de').value || '0000-00-00', $('#ate').value || '9999-12-31').then(function (res) {
      ultimo = res; escolhida = res.pessoas.length === 1 ? res.pessoas[0].chave : null;
      desenhar();
    }).catch(function (e) { mostrar('<p style="color:#e02424">' + esc(e.message) + '</p>'); });
  }

  function mostrar(html) { var r = $('#resultado'); r.innerHTML = html; r.hidden = false; }

  function desenhar() {
    var res = ultimo;
    if (!res.pessoas.length) {
      mostrar('<h3>Resultado</h3><p>Nenhum mapa encontrado para "' + esc($('#termo').value) + '" no período. Confira o código, ou aponte no chat se você trabalhou e não aparece.</p>' + botaoChat(null, null));
      return;
    }
    if (!escolhida) {
      mostrar('<h3>Encontramos mais de uma pessoa</h3><p class="sub">Escolha o seu nome:</p><div class="escolher">' +
        res.pessoas.map(function (p) {
          return '<button class="btn" data-p="' + esc(p.chave) + '">' + (p.cod != null ? p.cod + ' · ' : '') + esc(p.nome) + ' <small>(' + p.funcao.toLowerCase() + ')</small></button>';
        }).join('') + '</div>');
      document.querySelectorAll('[data-p]').forEach(function (b) {
        b.addEventListener('click', function () { escolhida = b.dataset.p; desenhar(); });
      });
      return;
    }
    var p = res.pessoas.filter(function (x) { return x.chave === escolhida; })[0];
    var mapas = res.mapas.filter(function (m) { return m.pessoa === escolhida; });
    var nVer = mapas.filter(function (m) { return m.emVerificacao; }).length;
    var h = '<h3>Resultado encontrado</h3><div class="pessoa"><div class="pessoa-topo"><b>' + esc(p.nome) + '</b>' +
      '<span class="selo' + (nVer ? ' alerta' : '') + '">' + mapas.length + ' mapa(s)' + (nVer ? ' · ' + nVer + ' em verificação' : '') + '</span></div>' +
      '<small>' + esc(p.funcao) + (p.cod != null ? ' · Código ' + esc(p.cod) : '') + '</small>';
    mapas.forEach(function (m) {
      h += '<div class="mapa' + (m.emVerificacao ? ' verificar' : '') + '">';
      if (m.emVerificacao) {
        h += '<div class="aviso-ver"><b>Em verificação</b> — o Excel e o formulário não batem nesse mapa.' +
          (m.apenasNoFormulario ? '<div>Seu nome está só no <b>formulário</b>.</div>' : '') +
          (m.ajudantesFormulario ? '<div>Excel: ' + esc(m.ajudantes.join(', ') || '—') + '<br>Formulário: ' + esc(m.ajudantesFormulario.join(', ') || '—') + '</div>' : '') +
          '</div>';
      }
      h += '<table>' +
        '<tr><th>Data</th><td>' + R.dataBR(m.data) + '</td></tr>' +
        '<tr><th>Mapa</th><td>' + esc(m.mapa) + '</td></tr>' +
        '<tr><th>Placa</th><td>' + esc(m.placa) + '</td></tr>' +
        '<tr><th>Motorista</th><td>' + esc(m.motorista) + (m.motorista2 ? ' / ' + esc(m.motorista2) : '') +
        (m.motoristaFormulario && R.norm(m.motoristaFormulario) !== R.norm(m.motorista) ? '<br><small style="color:#e02424">formulário: ' + esc(m.motoristaFormulario) + '</small>' : '') + '</td></tr>' +
        '<tr><th>Ajudante(s)</th><td>' + esc(m.ajudantes.join(', ') || '—') + '</td></tr>' +
        '<tr><th>Situação</th><td>' + (m.promax === 'OK' ? '✔ Conferido no PROMAX' : 'Aguardando conferência') + '</td></tr>' +
        '</table>' + botaoChat(m, p) + '</div>';
    });
    h += '</div><div class="rodape-card">' +
      '<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="#217346" stroke-width="2"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>' +
      'Consulta sem permissão para alterar a escala.</div>' +
      (C.CHAT_URL ? '' : '<p class="sub" style="margin-top:8px">Algum mapa errado ou faltando? Aponte no chat de solicitações.</p>');
    if (res.pessoas.length > 1) h += '<p><a href="#" id="trocar">Não é você? Escolher outro nome</a></p>';
    mostrar(h);
    var t = document.getElementById('trocar');
    if (t) t.addEventListener('click', function (ev) { ev.preventDefault(); escolhida = null; desenhar(); });
  }

  function botaoChat(m, p) {
    if (!C.CHAT_URL) return '';
    var q = new URLSearchParams();
    if (m) { q.set('mapa', m.mapa); q.set('data', R.dataBR(m.data)); }
    if (p) { q.set('funcao', p.funcao); if (p.cod != null) q.set('codigo', p.cod); q.set('nome', p.nome); }
    q.set('assunto', 'divergencia');
    var url = C.CHAT_URL + (C.CHAT_URL.indexOf('?') >= 0 ? '&' : '?') + q.toString();
    return '<a class="btn btn-chat" href="' + esc(url) + '" target="_blank" rel="noopener">' + (m ? 'Apontar divergência neste mapa' : 'Falar no chat') + '</a>';
  }
})();
