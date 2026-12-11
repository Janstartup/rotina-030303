/* =====================================================================
   CONFIGURAÇÃO — é o único arquivo que você precisa editar.
   ===================================================================== */
window.CONFIG = {
  // 'demo'     = funciona só no seu navegador, com os dados de exemplo (para testar o visual)
  // 'planilha' = usa a Planilha Google + Apps Script (Parte 2)
  MODO: 'planilha',

  // Parte 2: cole aqui a URL do "App da Web" do Apps Script (termina em /exec)
  API_URL: 'https://script.google.com/macros/s/AKfycbxmvqLPJRxiLp9gOWBMpe3pFWVg5VYQ9bPrc92ZjaoUJC3zoCHcEQO0JYKzJeJK9jKq/exec',

  // Link do chat da Central de Mapas. O botão "Apontar divergência" da consulta
  // abre o chat já com a função, o código e o mapa preenchidos.
  CHAT_URL: 'https://jansaandrade.github.io/central-de-mapas/',

  // Mês de pagamento: começa no dia 26 e termina no dia 25 do mês seguinte
  // (ex.: competência de dezembro = 26/11 a 25/12).
  DIA_INICIO: 26,
  // Prazo para finalizar a competência (conferir e corrigir): dia 28.
  // Depois dele, só o Administrador altera (ou reabre para os gestores).
  DIA_PRAZO: 28,

  // Botão "Fazer login com o Google": Client ID criado no Google Cloud
  // (o mesmo valor vai na aba CONFIG da planilha, chave GOOGLE_CLIENT_ID).
  // Em branco = o botão não aparece.
  GOOGLE_CLIENT_ID: '330095122579-e2lbujkfg035bmihcp0o4giriohalte5.apps.googleusercontent.com',

  NOME_SISTEMA: 'ROTINA 03.03.03',
  SUBTITULO: 'CONTROLE DE OPERAÇÕES LOGÍSTICAS',

  // ----- visual -----
  // Logo da empresa: coloque o arquivo na pasta "img" e escreva o nome aqui
  // (ex.: 'img/logo.png'). Em branco = mostra o NOME_EMPRESA escrito.
  LOGO_URL: '',
  NOME_EMPRESA: '',
  FRASE_TOPO: 'Logística forte, um time ainda mais forte.',
  SLOGAN: 'Juntos pelo nosso propósito.'
};
