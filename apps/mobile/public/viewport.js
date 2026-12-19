// iPhone, app instalado na Tela de Início: o Safari dá à página uma altura menor que a tela
// (falta a altura da barra de status), e sobra uma faixa vazia embaixo. Aqui a página passa a
// ocupar a tela inteira. Fora do modo instalado nada muda.
(function () {
  var standalone = window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  if (!standalone) return;
  function fit() {
    var s = window.screen, w = window.innerWidth, h = window.innerHeight;
    var portrait = w < h;
    var full = portrait ? Math.max(s.width, s.height) : Math.min(s.width, s.height);
    var fullW = portrait ? Math.min(s.width, s.height) : Math.max(s.width, s.height);
    // Só corrige quando a largura é a da tela (sem divisão de tela) e falta altura.
    var fix = Math.abs(w - fullW) < 2 && full > h && full - h < 120;
    document.documentElement.style.setProperty('--app-h', (fix ? full : h) + 'px');
  }
  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 300); });
})();
