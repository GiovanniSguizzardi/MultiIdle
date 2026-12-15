// Peças usadas por todas as telas: módulos, atalho $ e escape de HTML.

const { GAME_URL, GAME_HOST, LS, LIMITES } = require('./protocolo');
const grid = document.getElementById('grid');
const { ipcRenderer } = require('electron');
const { TIPOS } = require('./alertas');
const $ = (id) => document.getElementById(id);
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
