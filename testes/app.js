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
const servidorJogo = http.createServer((req, res) => {
  if (req.url.startsWith('/assets/items.json')) { // os preços da loja (🤖 Auto)
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ items: [{ id: 203, name: 'Hyper Potion', category: 'heal', npcPrice: 800 }, { id: 206, name: 'Max Revive', category: 'revive', npcPrice: 2500 }, { id: 70093, name: 'Mystery Egg P4', npcPrice: 0 }] }));
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(PAGINA);
});

const DADOS = fs.mkdtempSync(path.join(os.tmpdir(), 'multiidle-teste-'));

servidorJogo.listen(0, '127.0.0.1', () => {
  process.env.MULTIIDLE_GAME_URL = `http://127.0.0.1:${servidorJogo.address().port}/app`;
  process.env.MULTIIDLE_DADOS = DADOS;
  process.env.MULTIIDLE_TRAVADO_MS = '6000'; // o vigia passa a cada 3 s
  process.env.MULTIIDLE_MIN_MS = '1500';     // retry: espera 3 s, 4,5 s...
  process.env.MULTIIDLE_AUTO_MS = '1000';    // 🤖 Auto: uma volta por segundo
  iniciar();
});

function iniciar() {
  const electron = require('electron');
  const abertos = [];
  electron.shell.openExternal = async (u) => { abertos.push(u); }; // nada abre no navegador de verdade
  const { app, BrowserWindow, ipcMain, session } = electron;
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
    const conta = wc.session.storagePath?.match(/conta(\d)/);
    if (!conta) return; // as lives da janela 📺 Assistindo
    const c = Number(conta[1]);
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
    // janela escondida, minimizada ou coberta o app deixa em 1 fps (e o Windows nem desenha), de propósito.
    // Quem mede o desenho de verdade traz a janela pra frente, por cima das outras, só enquanto mede.
    const aVista = async () => { if (win.isMinimized()) win.restore(); win.setAlwaysOnTop(true); win.showInactive(); await espera(400); };
    const js = (s) => w.executeJavaScript(s);
    const log = () => js(`[...document.getElementById('log').children].map((d) => d.innerText).join(' // ')`);
    const welcome = (k, estado, extra = {}) => frame(k, { t: 'welcome', hunts: [], catalogoBolas: [{ id: 1, nome: 'Poké Ball', priceGold: 200, compravel: true }],
      mercado: { catalogo: [{ id: 81, nome: 'Fire Stone' }, { id: 82, nome: 'Pena' }] }, ...extra, estado: { cheio: true, pokemons: [], ...estado } });
    console.log('MultiIdle — teste do app');

    await teste('abre as 4 contas, cada uma na sua partição, sem erro de JavaScript', async () => {
      igual(Object.keys(wcs).sort(), ['1', '2', '3', '4'], 'contas abertas');
      ok(!errosJs.length, 'erros de JS: ' + errosJs.join(' | '));
    });

    await teste('shiny capturado vira alerta e entra no placar da conta', async () => {
      enviado(1, { t: 'hello', nick: 'AshTeste' });
      welcome(1, { level: 10, gold: 5000, balls: { 1: 500 }, huntSlug: 'rota-1', activeId: 7, pokemons: [{ id: 7, nome: 'Pikachu', level: 9, hp: 20, maxHp: 40, slot: 0 }] },
        { hunts: [{ slug: 'rota-1', nome: 'Rota 1', nivel: 1 }] });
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

    await teste('📋 Modo Painel: card com o resumo da conta e a tela dela a 1 fps', async () => {
      await js(`document.getElementById('btnPainel').click(); 1`);
      await espera(2500); // o resumo vem no máximo a cada 2 s
      const texto = await js(`document.querySelectorAll('.pane')[0].querySelector('.cartao').innerText`);
      ok(['Rota 1', 'Nv 10', 'Pikachu', '50% HP', '500'].every((x) => texto.includes(x)), 'card: ' + texto.replace(/\s+/g, ' '));
      igual(await wcs[1].executeJavaScript('window.__miFps.alvo'), 1, 'fps da conta em card');
      await js('janelaVisivel = true; 1'); // a regra do card, sem depender de a janela de teste estar à vista agora
      await js(`document.querySelector('.pane .cartao [data-c="ver"]').click(); 1`);
      await espera(300);
      ok((await wcs[1].executeJavaScript('window.__miFps.alvo')) > 1, '👁 Ver o jogo não devolveu o fps');
      await js(`document.getElementById('btnPainel').click(); 1`);
    });

    await teste('📺 Assistindo: 4 vagas com seletor Twitch/Kick, tela cheia, canais do jogo na lista, volta aberto', async () => {
      // Twitch e Kick de mentira: nada sai pra internet
      const lidas = [];
      for (const p of ['persist:twitch', 'persist:kick']) {
        session.fromPartition(p).protocol.handle('https', (req) => { lidas.push(req.url); return new Response('<title>live falsa</title>', { headers: { 'content-type': 'text/html' } }); });
      }
      welcome(2, { twitch: { vinculado: true, oficiais: [{ login: 'patopapao', nome: 'PatoPapao', aoVivo: true, ativo: true }] },
        kick: { oficiais: [{ slug: 'kickzinho', nome: 'Kickzinho', aoVivo: true, ativo: false }] } });
      await espera(300);
      await js(`document.getElementById('lvAssistir').click(); 1`);
      await espera(1500);
      const janela = () => BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('assistir.html'));
      ok(janela(), 'a janela não abriu');
      const aj = (s) => janela().webContents.executeJavaScript(s);
      const sites = () => aj(`[...document.querySelectorAll('.vaga select')].map((s) => s.value)`);
      igual(await sites(), ['twitch', 'twitch', 'kick', 'kick'], 'vagas');
      igual(await aj(`[...document.querySelectorAll('datalist option')].map((o) => o.value)`), ['patopapao', 'kickzinho'], 'canais na lista');
      const vaga = (i, s) => aj(`(() => { const v = document.querySelectorAll('.vaga')[${i}]; ${s} })()`);
      const assistir = (i, canal) => vaga(i, `v.querySelector('input').value = '${canal}'; v.querySelector('[data-v="assistir"]').click(); return v.querySelector('.erro').textContent;`);
      igual(await assistir(0, 'a b'), 'Nome de canal da Twitch inválido.', 'nome inválido');
      igual(await assistir(0, 'https://www.twitch.tv/patopapao?ref=x'), '', 'link colado');
      igual(await assistir(1, 'PatoPapao'), 'Esse canal já está em outra vaga.', 'mesmo canal em 2 vagas');
      igual(await assistir(2, 'kickzinho'), '', 'kick');
      await espera(1500);
      // a Twitch abre, grava 160p e recarrega uma vez (só ela)
      igual(lidas.sort(), ['https://kick.com/kickzinho', 'https://www.twitch.tv/patopapao', 'https://www.twitch.tv/patopapao'], 'páginas abertas');
      const tw = require('electron').webContents.getAllWebContents().find((x) => x.getURL().includes('twitch.tv'));
      igual(await tw.executeJavaScript(`localStorage.getItem('video-quality')`), '{"default":"160p30"}', 'Twitch em 160p');
      ok(await vaga(0, `return v.querySelector('webview').isAudioMuted()`), 'começa mudo');
      // seletor: a vaga 4 vira Twitch; a 3ª live da Twitch abre (sem limite por site); link da Kick colado troca a vaga 2 pra Kick
      const trocar = (i, site) => vaga(i, `const s = v.querySelector('select'); s.value = '${site}'; s.dispatchEvent(new Event('change'));`);
      await trocar(3, 'twitch');
      igual(await assistir(3, 'outro_canal'), '', 'vaga trocada pra Twitch');
      igual(await assistir(1, 'terceiro'), '', '3ª live da Twitch');
      igual(await aj(`document.querySelectorAll('webview[partition="persist:twitch"]').length`), 3, 'lives da Twitch abertas');
      igual(await assistir(1, 'https://kick.com/segundo'), '', 'link da Kick numa vaga da Twitch');
      igual(await sites(), ['twitch', 'kick', 'kick', 'twitch'], 'sites depois da troca');
      // trocar o site de uma vaga com live aberta fecha a live
      await trocar(2, 'twitch');
      igual(await vaga(2, `return v.querySelectorAll('webview').length`), 0, 'live da vaga trocada');
      // ⛶ da vaga põe a live em tela cheia (tw = a live da vaga 1)
      const ate = async (f, msg) => { for (let i = 0; i < 50; i++) { if (await f()) return; await espera(100); } throw new Error(msg); };
      await vaga(0, `v.querySelector('[data-v="cheia"]').click()`);
      await ate(() => janela().isFullScreen(), '⛶ não abriu a tela cheia');
      ok(await tw.executeJavaScript('!!document.fullscreenElement'), 'a tela cheia não é da live');
      await tw.executeJavaScript('document.exitFullscreen()');
      await ate(() => !janela().isFullScreen(), 'não saiu da tela cheia');
      ok(await vaga(2, `return v.querySelector('[data-v="cheia"]').disabled`), '⛶ ligado numa vaga sem live');
      // X só esconde: a janela e as lives continuam lá
      janela().close();
      await espera(500);
      ok(janela() && !janela().isVisible(), 'o X deveria esconder, não fechar');
      igual(await aj(`document.querySelectorAll('webview').length`), 3, 'lives rodando escondidas');
      // ⏹ Fechar as lives fecha de vez; abrir de novo: as lives voltam sozinhas
      await aj(`document.getElementById('fecharTudo').click(); 1`);
      await espera(800);
      ok(!janela(), '⏹ Fechar as lives não fechou');
      ipcMain.emit('assistir-abrir');
      await espera(1500);
      igual(await aj(`[...document.querySelectorAll('webview')].map((w) => w.getAttribute('src'))`), ['https://www.twitch.tv/patopapao', 'https://kick.com/segundo', 'https://www.twitch.tv/outro_canal'], 'lives de volta');
      igual(await sites(), ['twitch', 'kick', 'twitch', 'twitch'], 'sites lembrados');
      await aj(`document.getElementById('fecharTudo').click(); 1`);
    });

    await teste('🎯 HUNT ▶ Ir: manda a troca do jogo, espera ele confirmar e respeita as travas', async () => {
      const hunts = [{ slug: 'rota-1', nome: 'Rota 1', nivel: 1 }, { slug: 'rota-2', nome: 'Rota 2', nivel: 5 }, { slug: 'cume', nome: 'Cume', nivel: 99 }];
      welcome(3, { level: 10, huntSlug: 'rota-1' }, { hunts });
      vivas.add(3);
      await espera(300);
      const ir = (slug) => js(`require('electron').ipcRenderer.invoke('hunt-ir', { conta: 3, slug: '${slug}' })`);
      ok(/Nv 99/.test((await ir('cume')).erro), 'hunt trancada deveria ser recusada');
      const indo = ir('rota-2');
      await espera(500);
      igual(await wcs[3].executeJavaScript('window.__enviado'), ['{"t":"hunt.select","slug":"rota-2"}'], 'mensagem enviada ao jogo');
      frame(3, { t: 'estado', estado: { huntSlug: 'rota-2' } });
      igual(await indo, { ok: true }, 'troca confirmada');
      const recusa = ir('rota-1');
      await espera(300);
      frame(3, { t: 'erro', chave: 'hunt.trocaEspera', params: { s: 5 } });
      ok(/recusou/.test((await recusa).erro), 'erro do jogo vira recusa');
      frame(3, { t: 'estado', estado: { safari: { dentro: true } } });
      ok(/Safari/.test((await ir('rota-1')).erro), 'no Safari quem sai é a pessoa');
      igual((await wcs[3].executeJavaScript('window.__enviado')).length, 2, 'mensagens enviadas no total');
      vivas.delete(3);
    });

    await teste('🤖 Auto: desligado não faz nada; ligado repõe com ouro, choca ovo e troca de hunt, e confere se o jogo aceitou', async () => {
      const hunts = [{ slug: 'rota-1', nome: 'Rota 1', nivel: 1 }, { slug: 'rota-2', nome: 'Rota 2', nivel: 5 }];
      // o motor do 🎯 HUNT de mentira (o de verdade precisa dos arquivos do jogo)
      await wcs[4].executeJavaScript(`window.__enviado = []; window.__miHunt = { ranking: async () => ({ huntAtual: 'rota-1', linhas: [
        { slug: 'rota-1', nome: 'Rota 1', liberada: true, xpPokemonH: 100 }, { slug: 'rota-2', nome: 'Rota 2', liberada: true, xpPokemonH: 300 },
        { slug: 'cume', nome: 'Cume', liberada: true, xpPokemonH: 900, mortesH: 3 }] }) }; 1`);
      const eu = { level: 10, gold: 1e6, balls: { 1: 10 }, items: { 206: 0, 70093: 1 }, huntSlug: 'rota-1', activeId: 7,
        pokemons: [{ id: 7, nome: 'Pikachu', level: 9, hp: 40, maxHp: 40, slot: 0 }],
        chocadeira: { total: 2, ovos: [{ slot: 0, ovo: 'p2', inicio: 1, fim: 9e12 }] },
        automation: { autoBallSemParar: true, ballIds: [1], autoRevive: true, reviveIds: [206], autoPotion: false, potionIds: [203] } };
      welcome(4, eu, { hunts });
      vivas.add(4);
      const enviados = () => wcs[4].executeJavaScript('window.__enviado');
      await js(`document.getElementById('btnAuto').click(); 1`);
      await espera(2500);
      igual(await js(`[...document.querySelectorAll('#auto input[type=checkbox]')].filter((c) => c.checked).length`), 0, 'marcados por padrão');
      igual(await enviados(), [], 'desligado mandou algo pro jogo');
      await js(`(() => { const a = (p) => document.querySelector('#auto [data-a="' + p + '"]');
        for (const p of ['repor.revive.on', 'repor.pocao.on', 'repor.bola.on', 'ovos', 'hunt.contas.4']) a(p).checked = true;
        a('repor.bola.max').value = '3000'; a('repor.guardar').value = '1000';
        document.getElementById('auto').dispatchEvent(new Event('change')); })()`);
      const ate = async (f, msg) => { for (let i = 0; i < 80; i++) { const v = await f(); if (v) return v; await espera(100); } throw new Error(await msg()); };
      await ate(async () => (await enviados()).length >= 4, async () => 'não mandou as 4 ações: ' + JSON.stringify(await enviados()));
      igual((await enviados()).map((m) => JSON.parse(m)).sort((a, b) => a.t.localeCompare(b.t)), [
        { t: 'chocadeira.colocar', slot: 1, ovo: 'p4' }, { t: 'hunt.select', slug: 'rota-2' },
        { t: 'shop.buy', kind: 'item', id: 206, qty: 50 }, { t: 'shop.buy', kind: 'ball', id: 1, qty: 2990 }].sort((a, b) => a.t.localeCompare(b.t)), 'ações (poção não: a poção automática do jogo está desligada)');
      // o jogo aceita: estoque, chocadeira e hunt mudam
      frame(4, { t: 'estado', estado: { huntSlug: 'rota-2', gold: 277000, balls: { 1: 3000 }, items: { 206: 50, 70093: 0 },
        chocadeira: { total: 2, ovos: [...eu.chocadeira.ovos, { slot: 1, ovo: 'p4', inicio: 1, fim: 9e12 }] } } });
      await ate(async () => /Poké Ball: comprei 2\.990 por 598\.000 de ouro/.test(await log()), async () => 'faltou o aviso da compra de bolas: ' + await log());
      const l = await log();
      ok(['Max Revive acabou: comprei 50 por 125.000 de ouro', 'coloquei um Mystery Egg P4 na chocadeira 2', 'troquei de hunt pra Rota 2 (+200% de XP do pokémon)'].every((x) => l.includes(x)), 'avisos: ' + l);
      await espera(2000);
      igual((await enviados()).length, 4, 'repetiu ação já confirmada');
      // acabaram as bolas e o ouro: avisa uma vez só, e nunca gasta o guardado
      frame(4, { t: 'estado', estado: { gold: 1100, balls: { 1: 0 } } });
      await espera(2500);
      igual((await log()).split(' // ').filter((x) => x.includes('mas o ouro não dá (guardando 1.000)')).length, 1, 'aviso de ouro curto');
      igual((await enviados()).length, 4, 'gastou o ouro guardado');
      igual(await js(`require('electron').ipcRenderer.invoke('auto-salvar', {})`).then((c) => [c.repor.bola.on, c.ovos, c.hunt.contas[4]]), [false, false, false], 'desligar tudo');
      await espera(300); // o main grava o arquivo em segundo plano
      ok(JSON.parse(fs.readFileSync(path.join(DADOS, 'ajustes.json'), 'utf8')).auto, 'não salvou no ajustes.json');
      await js(`document.getElementById('auto').classList.remove('aberto'); 1`);
      vivas.delete(4);
    });

    await teste('💎 Preço: lê as vendas e os anúncios parecidos (só leitura) e sugere o preço em Gemas', async () => {
      const pikachu = { id: 7, nome: 'Pikachu', speciesId: 25, level: 100, potencia: 3, shiny: false, ivs: { hp: 20, atk: 20, def: 20, spAtk: 20, spDef: 20, speed: 20 } };
      welcome(4, { level: 10, pokemons: [pikachu, { id: 8, nome: 'Abra', speciesId: 63, level: 60, potencia: 1 }] });
      vivas.add(4);
      // o motor do jogo de mentira: nota 7 pra todo mundo
      await wcs[4].executeJavaScript(`window.__enviado = []; window.__miHunt = { notas: async (l) => l.map(() => [7, null]), nomeDaEspecie: async () => 'Pikachu' }; 1`);
      const dia = 864e5;
      const venda = (p, i, ficha = {}) => ({ tipo: 'pokemon', moeda: 'orb', bruto: p, em: new Date(Date.now() - i * dia).toISOString(), comprador: 'c' + i, ficha: { id: 100 + i, speciesId: 25, level: 100, potencia: 3, ...ficha } });
      const linhas = [1000, 1100, 1200, 1300, 1400, 1500].map(venda);
      linhas.push(venda(99999, 1, { speciesId: 26 }), { ...venda(1, 2), leilao: true }); // Raichu na busca e leilão: não contam
      let lidos = 0;
      const responder = setInterval(async () => {
        const msgs = (await wcs[4].executeJavaScript('window.__enviado').catch(() => [])).map((m) => JSON.parse(m));
        for (const m of msgs.slice(lidos)) {
          if (m.t === 'market.historicoGlobal') frame(4, { t: 'market', aba: 'historicoGlobal', seq: m.seq, pagina: m.pagina, temMais: false, linhas });
          if (m.t === 'market.listar') frame(4, { t: 'market', aba: 'vitrine', linhas: [{ tipo: 'pokemon', moeda: 'orb', preco: 1150, vendedor: 'Brock', ficha: { id: 99, speciesId: 25, level: 100, potencia: 3 } }] });
        }
        lidos = msgs.length;
      }, 100);
      try {
        await js(`document.getElementById('btnPreco').click(); document.getElementById('pcConta').value = '4'; document.getElementById('pcConta').onchange(); 1`);
        await espera(300);
        igual(await js(`[...document.querySelectorAll('#pcLista option')].map((o) => o.value)`), ['Abra · Nv 60 · P1 · #8', 'Pikachu · Nv 100 · P3 · #7'], 'pokémon da conta');
        await js(`document.getElementById('pcBusca').value = 'Pikachu · Nv 100 · P3 · #7'; document.getElementById('pcAvaliar').click(); 1`);
        let res = '';
        for (let i = 0; i < 80 && !/Gemas/.test(res); i++) { await espera(100); res = await js(`document.getElementById('pcRes').innerText`); }
        ok(/6 vendas parecidas/.test(res), 'vendas que contam: ' + res);
        ok(/Brock/.test(res) && /mais barato à venda agora está por 1\.150/.test(res), 'anúncio parecido: ' + res);
        const preco = Number(await js(`document.getElementById('pcCopiar').dataset.v`));
        ok(preco >= 1000 && preco < 1150, 'preço sugerido logo abaixo do anúncio: ' + preco);
        const msgs = (await wcs[4].executeJavaScript('window.__enviado')).map((m) => JSON.parse(m));
        igual(msgs.map((m) => m.t), ['market.historicoGlobal', 'market.listar'], 'só leitura do Mercado');
        ok(msgs[0].busca === 'Pikachu' && msgs[0].moeda === 'orb' && msgs[0].seq > 1e8 && msgs[1].especieId === 25, 'pedidos: ' + JSON.stringify(msgs));
      } finally { clearInterval(responder); }
      await js(`document.getElementById('preco').classList.remove('aberto'); 1`);
      vivas.delete(4);
    });

    await teste('limitador de FPS segura a cena da conta no alvo', async () => {
      await aVista();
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

    await teste('🔁 Migrar: código com senha leva as sessões e as configurações, e o import troca tudo', async () => {
      const prazo = (p) => Promise.race([p, espera(2000)]);
      // a conta 3 ficou recarregando no teste anterior (sessão sem welcome): sem sessão ela para
      for (let i = 0; i < 20 && (await prazo(wcs[3].executeJavaScript(`localStorage.removeItem('sessao'); 'ok'`).catch(() => null))) !== 'ok'; i++) await espera(500);
      vivas.clear();
      await espera(4000);
      await wcs[1].executeJavaScript(`localStorage.setItem('sessao', '{"nick":"AshTeste","token":"tok-1"}'); localStorage.setItem('id-dispositivo', 'disp-1'); localStorage.setItem('sessao-hunt:ash', 'fica'); 1`);
      await wcs[2].executeJavaScript(`localStorage.setItem('sessao', '{"nick":"Misty","token":"tok-2"}'); 1`);
      await wcs[4].executeJavaScript(`localStorage.removeItem('sessao'); 1`);
      await js(`localStorage.setItem('teste-migrar', 'antes'); document.getElementById('btnMigrar').click(); 1`);
      const gerar = (senha) => js(`document.getElementById('mgSenha').value = '${senha}'; document.getElementById('mgGerar').click(); 1`);
      const msgGerar = () => js(`document.getElementById('mgMsgGerar').innerText`);
      const ate = async (f, msg) => { for (let i = 0; i < 60; i++) { const v = await f(); if (v) return v; await espera(100); } throw new Error(msg); };
      await gerar('curta');
      ok(/pelo menos 8/.test(await ate(async () => !/Gerando/.test(await msgGerar()) && msgGerar(), 'sem resposta')), 'senha curta aceita');
      await gerar('senha-do-teste');
      const codigo = await ate(() => js(`document.getElementById('mgCodigo').value`), 'o código não saiu');
      ok(codigo.startsWith('MI1.') && !codigo.includes('tok-1'), 'código: ' + codigo.slice(0, 30));
      ok(/Conta 1: AshTeste/.test(await msgGerar()) && /Conta 2: Misty/.test(await msgGerar()) && !/Conta 3|Conta 4/.test(await msgGerar()), 'contas no código: ' + await msgGerar());
      // o PC "novo": outra sessão na conta 1 e outra configuração
      await wcs[1].executeJavaScript(`localStorage.setItem('sessao', '{"nick":"Outro","token":"tok-x"}'); localStorage.setItem('cfg-velha', '1'); 1`);
      await js(`localStorage.setItem('teste-migrar', 'depois'); 1`);
      const conferir = async (senha) => {
        await js(`document.getElementById('mgColar').value = ${JSON.stringify(codigo.replace(/(.{60})/g, '$1\n'))}; document.getElementById('mgSenha2').value = '${senha}'; document.getElementById('mgConferir').click(); 1`);
        return ate(async () => { const m = await js(`document.getElementById('mgMsg').innerText + document.getElementById('mgResumo').innerText`); return !/Abrindo/.test(m) && m; }, 'conferir não respondeu');
      };
      ok(/Senha errada/.test(await conferir('senha-errada')), 'senha errada aceita');
      ok(/Conta 1: AshTeste/.test(await conferir('senha-do-teste')), 'resumo do código');
      await js(`document.getElementById('mgImportar').click(); 1`);
      await ate(async () => /Pronto/.test(await prazo(js(`document.getElementById('mgMsg').innerText`)).catch(() => '')), 'o import não terminou');
      await espera(4000); // recarregou a janela e as contas
      const conta = (n) => require('electron').webContents.getAllWebContents().find((x) => x.getType() === 'webview' && x.session.storagePath?.includes('conta' + n) && !x.isDestroyed());
      const ls1 = await ate(() => prazo(conta(1)?.executeJavaScript(`JSON.stringify([localStorage.getItem('sessao'), localStorage.getItem('id-dispositivo'), localStorage.getItem('sessao-hunt:ash'), localStorage.getItem('cfg-velha')])`)).catch(() => null), 'conta 1 não voltou');
      igual(JSON.parse(ls1), ['{"nick":"AshTeste","token":"tok-1"}', 'disp-1', 'fica', null], 'conta 1 depois do import');
      igual(await js(`localStorage.getItem('teste-migrar')`), 'antes', 'configuração do MultiIdle');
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
