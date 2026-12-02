// Teste do app de verdade: abre o MultiIdle (Electron) numa pasta de dados temporária, com uma PÁGINA DE JOGO
// FALSA servida aqui mesmo (nunca toca o pokeidle.io nem as contas de ninguém), simula as mensagens do jogo e
// confere os comportamentos que já quebraram ou que custaram caro. Sai com código 1 se algum falhar.
//
//   npm run teste-app      (ou: node_modules\electron\dist\electron.exe testes\app.js)
//
// As mensagens do jogo entram pelo mesmo caminho do de verdade: o ouvinte do DevTools de cada conta
// (wc.debugger 'message'), igual ao que o Chromium entrega do WebSocket.
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

// ---- a página de jogo falsa: os ids que o MultiIdle lê e uma "conexão" que só guarda o que receberia ----
const PAGINA = `<!doctype html><meta charset="utf-8"><title>jogo falso</title>
<div id="sessao-tomada" class="modal hidden"></div>
<div id="alerta-conta" class="modal hidden"></div>
<div id="aviso-versao" class="hidden"><button id="aviso-versao-btn" onclick="location.reload()">Recarregar agora</button></div>
<script>
  window.__enviado = [];
  const fake = Object.create(WebSocket.prototype); // o main.js acha a conexão do jogo pelo protótipo
  Object.defineProperty(fake, 'readyState', { value: 1 });
  Object.defineProperty(fake, 'url', { value: 'ws://' + location.host + '/' });
  Object.defineProperty(fake, 'send', { value: (m) => window.__enviado.push(m) });
  window.__conexao = fake;
</script>`;
const ITENS = { items: [
  { id: 200, name: 'Small Potion', category: 'heal', npcPrice: 50, healAmount: 60 },
  { id: 201, name: 'Great Potion', category: 'heal', npcPrice: 150, healAmount: 150 },
  { id: 205, name: 'Revive', category: 'revive', npcPrice: 600, revivePct: 50 },
] };
const servidorJogo = http.createServer((req, res) => {
  if (req.url.startsWith('/assets/items.json')) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(ITENS)); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(PAGINA);
});

const DADOS = fs.mkdtempSync(path.join(os.tmpdir(), 'multiidle-teste-'));
fs.writeFileSync(path.join(DADOS, 'remoto.json'), JSON.stringify({ token: 'tokendeteste123', painel: true }));

servidorJogo.listen(0, '127.0.0.1', () => {
  process.env.MULTIIDLE_GAME_URL = `http://127.0.0.1:${servidorJogo.address().port}/app`;
  process.env.MULTIIDLE_DADOS = DADOS;
  process.env.MULTIIDLE_PORTA = String(17000 + (process.pid % 1000));
  process.env.MULTIIDLE_TRAVADO_MS = '6000'; // o vigia passa a cada 3 s
  process.env.MULTIIDLE_MIN_MS = '1500';     // retry: espera 3 s, 4,5 s...
  iniciar();
});

function iniciar() {
  const electron = require('electron');
  const abertos = [];
  electron.shell.openExternal = async (u) => { abertos.push(u); }; // nada abre no navegador de verdade
  const { app, BrowserWindow, ipcMain } = electron;
  let regrasNoMain = null;
  ipcMain.on('regras-preco', (_, r) => { regrasNoMain = r; });

  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const wcs = {};
  const navegacoes = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const errosJs = [];
  const frame = (k, d) => wcs[k].debugger.emit('message', {}, 'Network.webSocketFrameReceived', { response: { payloadData: JSON.stringify(d) } });
  const enviado = (k, d) => wcs[k].debugger.emit('message', {}, 'Network.webSocketFrameSent', { response: { payloadData: JSON.stringify(d) } });
  // contas "vivas": o jogo manda estado o tempo todo; sem isto o vigia acharia que travou
  const vivas = new Set();
  setInterval(() => { for (const k of vivas) frame(k, { t: 'estado', estado: {} }); }, 1000);

  const resultados = [];
  async function teste(nome, fn) {
    try { await fn(); resultados.push([true, nome]); console.log(`  ✅ ${nome}`); }
    catch (e) { resultados.push([false, nome]); console.log(`  ❌ ${nome}\n       ${e.message}`); }
  }
  const igual = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: esperado ${JSON.stringify(b)}, veio ${JSON.stringify(a)}`); };
  const ok = (v, msg) => { if (!v) throw new Error(msg); };

  app.on('web-contents-created', (_, wc) => {
    wc.on('console-message', (e) => { if (/Uncaught/.test(e.message)) errosJs.push(`${wc.getURL().slice(0, 50)}: ${e.message}`); });
    if (wc.getType() !== 'webview') return;
    const c = Number(wc.session.storagePath.match(/conta(\d)/)[1]);
    wc.on('did-navigate', () => { navegacoes[c]++; });
    wc.on('did-finish-load', () => {
      if (wcs[c]) return;
      wcs[c] = wc;
      if (Object.keys(wcs).length === 4) { clearTimeout(limite); setTimeout(rodar, 1500); }
    });
  });
  const limite = setTimeout(() => { console.log('❌ o app não abriu as 4 contas em 60 s'); app.exit(1); }, 60000);

  async function rodar() {
    const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().endsWith('index.html'));
    const w = win.webContents;
    const js = (s) => w.executeJavaScript(s);
    const log = () => js(`[...document.getElementById('log').children].map((d) => d.innerText).join(' // ')`);
    const base = `http://127.0.0.1:${process.env.MULTIIDLE_PORTA}`;
    const welcome = (k, estado, extra = {}) => frame(k, { t: 'welcome', hunts: [], catalogoBolas: [{ id: 1, nome: 'Poké Ball', priceGold: 200, compravel: true }],
      mercado: { catalogo: [{ id: 81, nome: 'Fire Stone' }, { id: 82, nome: 'Pena' }] }, ...extra, estado: { cheio: true, pokemons: [], ...estado } });
    console.log('MultiIdle — teste do app');

    await teste('abre as 4 contas, cada uma na sua partição, sem erro de JavaScript', async () => {
      igual(Object.keys(wcs).sort(), ['1', '2', '3', '4'], 'contas abertas');
      ok(!errosJs.length, 'erros de JS: ' + errosJs.join(' | '));
    });

    await teste('shiny capturado vira alerta e entra no placar da conta', async () => {
      enviado(1, { t: 'hello', nick: 'AshTeste' });
      welcome(1, { level: 10, gold: 5000, balls: { 1: 500 }, items: { 200: 8, 205: 1 } });
      vivas.add(1);
      frame(1, { t: 'batalha', ev: [{ k: 'capturado', pokemon: { nome: 'Pikachu', level: 5, shiny: true } }, { k: 'morte', quem: 'selvagem', xpTreinador: 10 }] });
      await espera(400);
      ok((await log()).includes('Shiny capturado: Pikachu Nv 5'), 'alerta de shiny não apareceu');
      igual(await js(`document.querySelectorAll('.pane')[0].querySelector('.placar').textContent.trim()`), '🎯 1  ✨ 1  ⚔️ 1  💀 0', 'placar');
      igual(await js(`document.querySelectorAll('.pane')[0].querySelector('.nome').textContent`), 'AshTeste', 'nick');
    });

    await teste('preço bom: regra criada pela tela avisa uma vez só (ignora histórico do chat)', async () => {
      await js(`regrasPreco = []; document.getElementById('btnPrecos').click(); 1`);
      await espera(400);
      const erro = await js(`(() => { const $ = (id) => document.getElementById(id);
        $('rTipo').value = 'item'; $('rTipo').onchange(); $('rAlvo').value = 'Fire Stone'; $('rMoeda').value = 'gold';
        $('rCond').value = 'max'; $('rCond').onchange(); $('rValor').value = '500'; $('rAdd').click(); return $('rErro').textContent; })()`);
      igual(erro, '', 'erro ao criar regra');
      const anuncio = { t: 'chat', anuncioChat: { id: 9001, tipo: 'item', itemId: 81, nome: 'Fire Stone', qtd: 2, preco: 450, moeda: 'gold' } };
      frame(1, anuncio); frame(2, anuncio);
      frame(1, { t: 'chat', anuncioChat: { id: 9002, tipo: 'item', itemId: 81, preco: 900, moeda: 'gold', qtd: 1 } });
      frame(1, { t: 'chat.historico', msgs: [{ anuncioChat: { id: 9003, tipo: 'item', itemId: 81, preco: 1, moeda: 'gold', qtd: 1 } }] });
      await espera(400);
      const avisos = (await log()).split(' // ').filter((l) => l.includes('Preço bom'));
      igual(avisos.length, 1, 'quantidade de avisos de preço');
      ok(avisos[0].includes('Fire Stone por 450 coins'), 'texto do aviso: ' + avisos[0]);
    });

    await teste('editar regra de preço troca no mesmo lugar e não deixa duplicar', async () => {
      await js(`(() => { const $ = (id) => document.getElementById(id);
        $('rTipo').value = 'item'; $('rTipo').onchange(); $('rAlvo').value = 'Pena'; $('rCond').value = 'max'; $('rCond').onchange();
        $('rValor').value = '30'; $('rAdd').click(); })()`);
      await js(`document.querySelectorAll('#regras button[title="Editar regra"]')[1].click()`);
      igual(await js(`document.getElementById('rTitulo').textContent`), 'Editando regra', 'título em edição');
      const dup = await js(`(() => { const $ = (id) => document.getElementById(id); $('rAlvo').value = 'Fire Stone'; $('rValor').value = '500'; $('rAdd').click(); return $('rErro').textContent; })()`);
      igual(dup, 'Essa regra já existe.', 'duplicada');
      await js(`(() => { const $ = (id) => document.getElementById(id); $('rAlvo').value = 'Pena'; $('rCond').value = 'pct'; $('rCond').onchange(); $('rValor').value = '60'; $('rAdd').click(); })()`);
      await espera(200);
      igual(regrasNoMain, [{ tipo: 'item', alvo: 81, moeda: 'gold', max: 500 }, { tipo: 'item', alvo: 82, moeda: 'gold', pctMedia: 60 }], 'regras que chegaram ao main');
      await js(`document.getElementById('precos').classList.remove('aberto'); 1`);
    });

    await teste('📺 Lives: canal com pontos ativos, ponto vermelho e abrir no navegador', async () => {
      const oficiais = [{ login: 'patopapao', nome: 'PatoPapao', aoVivo: true, espectadores: 1234, ativo: true }, { login: 'clovao', aoVivo: false, ativo: true }];
      welcome(2, { twitch: { vinculado: true, login: 'misty_tv', pct: 15, bonus: {}, oficiais } });
      vivas.add(2);
      await espera(300);
      await js(`document.getElementById('btnLives').click(); 1`);
      await espera(300);
      ok(await js(`!document.getElementById('livesPonto').classList.contains('oculto')`), 'ponto vermelho apagado');
      await js(`document.querySelector('#lvLista [data-canal="patopapao"]').click()`);
      ipcMain.emit('abrir-live', {}, 'evil.com/x?a=1');
      await espera(300);
      igual(abertos, ['https://www.twitch.tv/patopapao'], 'links abertos');
      await js(`document.getElementById('lives').classList.remove('aberto'); 1`);
    });

    await teste('painel do celular: senha, estoque de poções e compra pela conexão do jogo', async () => {
      igual((await fetch(`${base}/api/estado`)).status, 403, 'sem senha');
      const est = await (await fetch(`${base}/api/estado?t=tokendeteste123`)).json();
      const c1 = est.contas.find((c) => c.conta === 1);
      igual([c1.estoque.bolas.total, c1.estoque.pocoes.total, c1.estoque.revives.total], [500, 8, 1], 'estoque');
      const post = (corpo) => fetch(`${base}/api/comprar?t=tokendeteste123`, { method: 'POST', body: JSON.stringify(corpo) }).then(async (r) => [r.status, await r.json()]);
      igual((await post({ conta: 1, kind: 'ball', id: 99, qty: 1 }))[0], 400, 'item fora da loja');
      igual((await post({ conta: 1, kind: 'ball', id: 1, qty: 9999 }))[1].erro, 'ouro insuficiente', 'ouro');
      const compra = post({ conta: 1, kind: 'ball', id: 1, qty: 10 });
      await espera(500);
      igual(await wcs[1].executeJavaScript('window.__enviado'), ['{"t":"shop.buy","kind":"ball","id":1,"qty":10}'], 'mensagem enviada ao jogo');
      frame(1, { t: 'batalha', ev: [{ k: 'compra', nome: 'Poké Ball', qtd: 10, gasto: 2000 }] });
      igual((await compra)[1], { ok: true, nome: 'Poké Ball', qtd: 10, gasto: 2000 }, 'resposta da compra');
    });

    await teste('limitador de FPS segura a cena da conta no alvo', async () => {
      // janela coberta por outra o Windows nem desenha (0 fps, de propósito): por cima só durante a medição
      win.setAlwaysOnTop(true);
      win.showInactive();
      await espera(300);
      const fps = await wcs[3].executeJavaScript(`new Promise((ok) => { window.__miFps.alvo = 10; let n = 0, fim = false;
        const l = () => { if (fim) return; n++; requestAnimationFrame(l); }; requestAnimationFrame(l);
        setTimeout(() => { fim = true; ok(n / 2); }, 2000); })`);
      win.setAlwaysOnTop(false);
      ok(fps >= 8 && fps <= 11, `fps com alvo 10: ${fps}`);
    });

    await teste('"Recarregar agora" do jogo é apertado sozinho', async () => {
      welcome(4, {});
      vivas.add(4);
      const antes = navegacoes[4];
      await wcs[4].executeJavaScript(`document.getElementById('aviso-versao').className = ''; 1`);
      await espera(4000);
      ok(navegacoes[4] > antes, 'a conta não recarregou');
      ok((await log()).includes('cliquei em "Recarregar agora"'), 'faltou o alerta');
      vivas.delete(4);
    });

    await teste('sessão tomada: a conta fica pausada e o MultiIdle NÃO a toma de volta', async () => {
      vivas.delete(1); // a conexão foi tomada: o jogo para de mandar mensagens
      await wcs[1].executeJavaScript(`document.getElementById('sessao-tomada').className = 'modal'; 1`);
      const antes = navegacoes[1];
      await espera(9000); // passa do tempo de "travou" (6 s)
      igual(navegacoes[1] - antes, 0, 'recarregamentos da conta tomada');
      ok((await log()).includes('Conta pausada'), 'faltou o alerta de pausada');
    });

    await teste('conta presa carregando (com sessão salva) é recarregada sozinha', async () => {
      await wcs[3].executeJavaScript(`localStorage.setItem('sessao', '{"teste":1}'); 1`);
      wcs[3].reload(); // a partir daqui ela "carrega" e nunca recebe o welcome
      const antes = navegacoes[3];
      await espera(9000);
      ok(navegacoes[3] - antes >= 2, `recarregamentos: ${navegacoes[3] - antes}`);
      ok((await log()).includes('presa carregando'), 'faltou o alerta de retry');
    });

    await teste('nenhum erro de JavaScript durante os testes', async () => ok(!errosJs.length, errosJs.join(' | ')));

    const falhas = resultados.filter(([passou]) => !passou).length;
    console.log(falhas ? `\n${falhas} de ${resultados.length} testes FALHARAM` : `\nok — ${resultados.length} testes do app passaram`);
    servidorJogo.close();
    // a pasta temporária fica presa pelo próprio Electron até ele sair: limpa o que der (o Windows limpa o resto)
    try { fs.rmSync(DADOS, { recursive: true, force: true }); } catch {}
    app.exit(falhas ? 1 : 0);
  }

  require('../main.js');
}
