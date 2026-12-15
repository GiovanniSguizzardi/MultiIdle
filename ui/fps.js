// Limite de FPS da cena (o limitador roda dentro de cada página do jogo, ver main.js).

const OPCOES_FPS = [60, 30, 20, 10];
let fpsEscolhido = Number(localStorage.getItem('fps')) || 10; // medido no jogo de verdade, 4 contas à vista: 30 fps ~52% de CPU, 10 fps ~4%
let janelaVisivel = true;
function fpsDaConta(pane) {
  if (!janelaVisivel) return 1; // minimizada ou na bandeja: ninguém vendo
  if (grid.classList.contains('solo') && !pane.classList.contains('max')) return 1; // escondida atrás do ⛶
  if (grid.classList.contains('painel') && !pane.classList.contains('ver')) return 1; // 📋 Modo Painel: o card cobre a tela
  return fpsEscolhido;
}
function aplicarFps() {
  $('btnFps').textContent = `🎞️ ${fpsEscolhido} fps`;
  document.querySelectorAll('.pane').forEach((pane) => {
    // antes do dom-ready a webview ainda não aceita executeJavaScript; ela recebe o ajuste quando carregar
    try { pane.querySelector('webview').executeJavaScript(`window.__miFps && (window.__miFps.alvo = ${fpsDaConta(pane)})`).catch(() => {}); } catch {}
  });
}
$('btnFps').onclick = () => {
  fpsEscolhido = OPCOES_FPS[(OPCOES_FPS.indexOf(fpsEscolhido) + 1) % OPCOES_FPS.length];
  localStorage.setItem('fps', fpsEscolhido);
  aplicarFps();
};
ipcRenderer.on('janela-visivel', (_, v) => { janelaVisivel = v; aplicarFps(); });
aplicarFps();
