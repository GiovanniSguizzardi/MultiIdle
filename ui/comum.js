// Peças usadas por todas as telas: módulos, atalho $ e escape de HTML.

const { GAME_URL, GAME_HOST, LS, LIMITES } = require('./protocolo');
const grid = document.getElementById('grid');
const { ipcRenderer } = require('electron');
const { TIPOS } = require('./alertas');
const $ = (id) => document.getElementById(id);
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// os painéis da direita abrem no mesmo canto: abrir um fecha os outros. Volta se ficou aberto.
const PAINEIS_DIREITA = ['lives', 'precos', 'migrar', 'auto', 'preco'];
function alternarPainel(id) {
  const abriu = $(id).classList.toggle('aberto');
  if (abriu) for (const p of PAINEIS_DIREITA) if (p !== id) $(p).classList.remove('aberto');
  return abriu;
}
