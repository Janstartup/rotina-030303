/* =====================================================================
   CONSULTA DOS PUXADORES — o puxador entra com o CPF e vê as puxadas
   do mês de pagamento (26 a 25): data, motorista da entrega, mapa e placa.
   Não mostra valores em dinheiro. Uma confirmação por mês.
   ===================================================================== */
(function () {
  'use strict';
  var R = window.Regras, CHAVE = 'pux_cpf';
  var S = { cpf: '', comp: '', dados: null, escolha: '', certeza: false };
  var DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  function $(s) { return document.querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function aviso(msg, tipo) {
    var a = $('#aviso'); a.textContent = msg; a.className = 'aviso ' + (tipo || ''); a.hidden = false;
    clearTimeout(aviso.t); aviso.t = setTimeout(function () { a.hidden = true; }, 4000);
  }
  function mascaraCpf(v) {
    var d = String(v).replace(/\D/g, '').slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
  }
  function lerSessao() { try { return sessionStorage.getItem(CHAVE) || ''; } catch (e) { return ''; } }
  function gravarSessao(v) { try { if (v) sessionStorage.setItem(CHAVE, v); else sessionStorage.removeItem(CHAVE); } catch (e) { /* sem armazenamento */ } }
  function horaBR(s) { s = String(s || ''); return s ? R.dataBR(s.slice(0, 10)) + ' às ' + s.slice(11, 16) : ''; }

  // ---------- entrar ----------
  function telaEntrar(msg) {
    $('#app').innerHTML = '<section class="card entrar"><h2>Suas puxadas do mês</h2>' +
      '<p class="sub">Digite o seu CPF para ver quantas puxadas você já fez no mês.</p>' +
      '<form id="fEntrar"><label for="cpf">CPF</label><input id="cpf" inputmode="numeric" autocomplete="off" placeholder="000.000.000-00" maxlength="14">' +
      '<button class="btn principal" type="submit">Entrar</button></form>' +
      (msg ? '<div class="erro-msg">' + esc(msg) + '</div>' : '') + '</section>';
    var i = $('#cpf');
    i.addEventListener('input', function () { i.value = mascaraCpf(i.value); });
    i.focus();
    $('#fEntrar').addEventListener('submit', function (e) {
      e.preventDefault();
      var cpf = i.value.replace(/\D/g, '');
      if (cpf.length !== 11) { telaEntrar('Digite o CPF completo (11 números).'); return; }
      carregar(cpf, '');
    });
  }

  function carregar(cpf, comp) {
    $('#app').innerHTML = '<p style="text-align:center;color:#5f6368">Carregando…</p>';
    Api.puxadorConsulta(cpf, comp).then(function (d) {
      S.cpf = cpf; S.comp = d.comp; S.dados = d; S.escolha = ''; S.certeza = false;
      gravarSessao(cpf);
      desenhar();
    }).catch(function (e) { gravarSessao(''); telaEntrar(e.message); });
  }

  // ---------- consulta ----------
  function desenhar() {
    var d = S.dados, p = d.puxador, n = d.viagens.length;
    var opts = d.comps.map(function (c) { return '<option value="' + c + '"' + (c === d.comp ? ' selected' : '') + '>' + esc(R.rotuloMes(c, (window.CONFIG || {}).DIA_INICIO || 26)) + '</option>'; }).join('');
    var lista = d.viagens.map(function (v) {
      var dt = new Date(v.data + 'T12:00:00');
      return '<div class="viagem"><div class="v-data"><b>' + v.data.slice(8, 10) + '/' + v.data.slice(5, 7) + '</b><small>' + DIAS[dt.getDay()] + '</small></div>' +
        '<div class="v-mot">' + esc(v.motorista || 'motorista não informado') + '</div>' +
        '<div class="v-info">Mapa <b>' + esc(v.mapa || '—') + '</b> · Placa <span class="placa">' + esc(v.placa || '—') + '</span></div>' +
        (v.obs ? '<div class="v-obs">📝 ' + esc(v.obs) + '</div>' : '') + '</div>';
    }).join('');
    $('#app').innerHTML =
      '<section class="card"><div class="quem"><div><h2>' + esc(p.nome) + '</h2><div class="etiquetas">' +
      '<span class="etq">PROMAX ' + esc(p.promax || '—') + '</span><span class="etq">' + esc(p.cidade || '—') + '</span></div></div>' +
      '<button class="btn sair" id="btnSair">Sair</button></div>' +
      '<label class="mes">Mês dos mapas (começa e termina)<select id="selComp">' + opts + '</select></label>' +
      '<div class="total"><b>' + n + '</b><span>' + (n === 1 ? 'viagem' : 'viagens') + '</span></div>' +
      '<div class="periodo">De ' + R.dataBR(d.de) + ' a ' + R.dataBR(d.ate) + '</div></section>' +
      '<section class="card"><h2 style="font-size:18px">Suas viagens</h2>' +
      (lista || '<div class="nenhuma">Nenhuma puxada lançada neste mês ainda.</div>') + '</section>' +
      '<section class="card conf" id="conf"></section>' +
      '<p style="text-align:center;font-size:13px;color:#6b7280">Falta alguma viagem? Avise na confirmação do mês ou fale com o administrador.</p>';
    $('#btnSair').addEventListener('click', function () { gravarSessao(''); S = { cpf: '', comp: '', dados: null }; telaEntrar(); });
    $('#selComp').addEventListener('change', function () { carregar(S.cpf, this.value); });
    desenharConfirmacao();
  }

  function desenharConfirmacao() {
    var d = S.dados, box = $('#conf'), c = d.confirmacao, mes = R.nomeCompetencia(d.comp);
    if (c) {
      var ok = c.situacao === 'CONFIRMADO';
      box.innerHTML = '<h2>Confirmação de ' + esc(mes) + '</h2><div class="enviado ' + (ok ? 'ok' : 'dif') + '"><b>' +
        (ok ? '✔ Você confirmou suas viagens' : '⚠ Você informou que tem diferença') + '</b>' +
        '<p>Enviado em ' + esc(horaBR(c.enviado_em)) + ' · ' + esc(c.viagens) + ' viagem(ns) na hora do envio.</p>' +
        (c.obs ? '<p>Sua observação: “' + esc(c.obs) + '”</p>' : '') + '</div>';
      return;
    }
    if (!d.podeConfirmar) {
      box.innerHTML = '<h2>Confirmação de ' + esc(mes) + '</h2><p class="nota">O prazo para confirmar este mês terminou. Se precisar, fale com o administrador.</p>';
      return;
    }
    box.innerHTML = '<h2>Confirme suas viagens de ' + esc(mes) + '</h2>' +
      '<p class="nota" style="margin-top:0">Confira a lista acima. Você só pode enviar <b>1 vez por mês</b> — envie no fim do mês, depois da última viagem (até ' + R.dataBR(d.prazo) + ').</p>' +
      '<div class="opcoes"><label class="opcao ok' + (S.escolha === 'CONFIRMADO' ? ' marcada' : '') + '"><input type="radio" name="sit" value="CONFIRMADO"' + (S.escolha === 'CONFIRMADO' ? ' checked' : '') + '> Está tudo certo</label>' +
      '<label class="opcao dif' + (S.escolha === 'DIVERGENCIA' ? ' marcada' : '') + '"><input type="radio" name="sit" value="DIVERGENCIA"' + (S.escolha === 'DIVERGENCIA' ? ' checked' : '') + '> Falta viagem ou tem erro</label></div>' +
      '<label style="font-size:14px;font-weight:700;color:#374151">Observação' + (S.escolha === 'DIVERGENCIA' ? ' (obrigatória)' : ' (opcional)') + '</label>' +
      '<textarea id="obs" maxlength="500" placeholder="Ex.: falta a viagem do dia 03/12, mapa 314100">' + esc(S.obsTxt || '') + '</textarea>' +
      (S.certeza ? '<div class="certeza"><b>Tem certeza?</b> Depois de enviar não dá para mudar este mês.' +
        '<div class="linha-btn"><button class="btn" id="btnVoltar">Voltar</button><button class="btn principal" id="btnSim">Sim, enviar</button></div></div>'
        : '<button class="btn principal" id="btnEnviar">Enviar confirmação</button>');
    Array.prototype.forEach.call(box.querySelectorAll('input[name=sit]'), function (r) {
      r.addEventListener('change', function () { S.escolha = r.value; S.obsTxt = $('#obs').value; S.certeza = false; desenharConfirmacao(); });
    });
    $('#obs').addEventListener('input', function () { S.obsTxt = this.value; });
    if ($('#btnEnviar')) $('#btnEnviar').addEventListener('click', function () {
      if (!S.escolha) { aviso('Escolha "Está tudo certo" ou "Falta viagem ou tem erro".', 'erro'); return; }
      if (S.escolha === 'DIVERGENCIA' && String(S.obsTxt || '').trim().length < 5) { aviso('Escreva na observação o que está diferente.', 'erro'); return; }
      S.certeza = true; desenharConfirmacao();
    });
    if ($('#btnVoltar')) $('#btnVoltar').addEventListener('click', function () { S.certeza = false; desenharConfirmacao(); });
    if ($('#btnSim')) $('#btnSim').addEventListener('click', function () {
      var b = this; b.disabled = true; b.textContent = 'Enviando…';
      Api.puxadorConfirmar(S.cpf, S.comp, S.escolha, S.obsTxt || '').then(function (c) {
        S.dados.confirmacao = c; S.dados.podeConfirmar = false; S.certeza = false;
        desenharConfirmacao(); aviso('Confirmação enviada. Obrigado!', 'ok');
      }).catch(function (e) { b.disabled = false; b.textContent = 'Sim, enviar'; aviso(e.message, 'erro'); });
    });
  }

  var salvo = lerSessao();
  if (salvo) carregar(salvo, ''); else telaEntrar();
})();
