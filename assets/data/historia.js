/* Tema Aleatório — banco de temas: História (Brasil + mundo)
   Junta as duas categorias antigas numa só categoria "historia".
   Formato: [modo, profundidade, texto pt-BR, texto en].
   Deve ser carregado DEPOIS de extra.js. */
(function () {
  var bank = window.TOPIC_BANK = window.TOPIC_BANK || {};
  bank['historia'] = (bank['historia-br'] || []).concat(bank['historia-mundo'] || []);
})();
