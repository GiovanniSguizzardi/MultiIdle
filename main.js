const { app, BrowserWindow, Tray, Menu, ipcMain, shell, powerSaveBlocker, session } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');

// Pasta dos dados (logins das 4 contas, zoom). Fixa no nome antigo: o instalador
// chama o app de "MultiIdle", e sem isto o Electron passaria a usar outra pasta e todos os logins sumiriam.
// MULTIIDLE_DADOS existe só pros testes rodarem numa pasta separada.
app.setPath('userData', process.env.MULTIIDLE_DADOS || path.join(app.getPath('appData'), 'multi-idle-by-gibas'));
const APP_ID = 'com.gibas.multiidle'; // o mesmo do instalador (package.json > build.appId)
// só uma instância: abrir o .bat de novo só traz a janela de volta (senão seriam 8 contas logadas).
// O return para aqui: a segunda cópia não registra nada.
if (!app.requestSingleInstanceLock()) { app.quit(); return; }
const { eventoParaAlerta, placarNovo, contar } = require('./alertas');
const { criarMesclador, resumir } = require('./estado');
const { empacotar, desempacotar, resumo, CHAVES_JOGO } = require('./migrar');
const { decidirRetry } = require('./retry');
const precificador = require('./precificador');
const automacao = require('./automacao');
const { avaliar, ofertaDoChat, ofertasDoResumo, textoDaOferta } = require('./precos');
const { GAME_URL, GAME_HOST, IDS, LS, LIMITES, protocoloMudou } = require('./protocolo');

// AFK com pouca CPU: janela minimizada/na bandeja/coberta PARA de desenhar (o Chromium sabe que está
// escondida), mas os relógios do jogo (ping de 25 s, vigia da conexão) seguem no ritmo normal — o farm é
// no servidor, a conta só precisa manter a conexão viva. Antes o app fingia "sempre visível" e o Chromium
// desenhava as 4 cenas sem parar, sem vsync, mesmo na bandeja (~60% de CPU).
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-features', 'IntensiveWakeUpThrottling'); // o freio extra depois de 5 min escondido
app.setAppUserModelId(APP_ID); // necessário pras notificações do Windows aparecerem (e bate com o atalho do instalador)

// O jogo derruba e reconecta sozinho com 30 s sem mensagem; 3 min sem nada = travou de verdade
const TRAVADO_MS = Number(process.env.MULTIIDLE_TRAVADO_MS) || 3 * 60 * 1000;
const CENTRO_MS = 60 * 1000; // parada no Centro Pokémon por mais que isso vira alerta (cura rápida não conta)

// Todos os pedidos de quadro do mesmo instante passam juntos (o jogo tem mais de um laço); os ids
// devolvidos são estáveis, então o cancelAnimationFrame do jogo continua funcionando.
const LIMITADOR_FPS = `(() => {
  if (window.__miFps) return; // já instalado nesta página
  const pedir = window.requestAnimationFrame.bind(window);
  const cancelar = window.cancelAnimationFrame.bind(window);
  // limite SEMPRE ativo: janela coberta/minimizada sem o freio do Chromium desenhava a 200+ fps
  const st = { alvo: 30, ult: -1e9, aberto: -1 };
  const pendentes = new Map();
  let seq = 0;
  window.__miFps = st;
  window.requestAnimationFrame = (cb) => {
    const id = ++seq;
    const passo = (t) => {
      if (t !== st.aberto) {
        if (t - st.ult < 1000 / st.alvo - 2) return pendentes.set(id, pedir(passo));
        st.ult = st.aberto = t;
      }
      pendentes.delete(id);
      cb(t);
    };
    pendentes.set(id, pedir(passo));
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (pendentes.has(id)) { cancelar(pendentes.get(id)); pendentes.delete(id); }
  };
})();`;

let win;
const enviar =(canal, dados) => win?.webContents.send(canal, dados);
// ---- aviso de preço bom no Mercado (regras no precos.js; quem compra é a pessoa, pelo jogo) ----
// Regras vêm do index.html; médias de 7 dias e nomes dos itens vêm do jogo e ficam salvos em disco.
let regrasPreco = [];
const mercado = { medias: {}, nomes: {} };
const arqMercado = () => path.join(app.getPath('userData'), 'mercado.json');
try { Object.assign(mercado, JSON.parse(require('fs').readFileSync(arqMercado(), 'utf8'))); } catch {}
let salvarMercadoTimer = null;
const salvarMercado = () => {
  clearTimeout(salvarMercadoTimer);
  salvarMercadoTimer = setTimeout(() => require('fs').writeFile(arqMercado(), JSON.stringify(mercado), () => {}), 2000);
};
const anunciosVistos = new Set(); // o mesmo alto-falante chega nas 4 contas: avisa uma vez
const resumosAvisados = new Map(); // item:moeda:preço do resumo -> quando avisou (não repete por 30 min)
function conferirOferta(conta, oferta) {
  const r = avaliar(oferta, regrasPreco, mercado.medias);
  if (!r) return;
  if (oferta.id != null) {
    if (anunciosVistos.has(oferta.id)) return;
    anunciosVistos.add(oferta.id);
    if (anunciosVistos.size > 2000) anunciosVistos.delete(anunciosVistos.values().next().value);
  } else {
    const chave = `${oferta.itemId}:${oferta.moeda}:${oferta.preco}`;
    if (Date.now() - (resumosAvisados.get(chave) ?? 0) < 30 * 60 * 1000) return;
    resumosAvisados.set(chave, Date.now());
    if (resumosAvisados.size > 500) for (const [k, em] of resumosAvisados) if (Date.now() - em > 30 * 60 * 1000) resumosAvisados.delete(k);
  }
  const onde = oferta.resumo ? 'menor preço no Mercado' : `anúncio #${oferta.id}`;
  alerta(conta, 'preco', `${textoDaOferta(oferta, mercado.nomes)} · ${r.motivo} · ${onde}`);
}
ipcMain.on('regras-preco', (_, r) => { regrasPreco = Array.isArray(r) ? r : []; });
ipcMain.handle('mercado-info', () => ({
  itens: Object.entries(mercado.nomes).map(([id, nome]) => ({ id: Number(id), nome })).sort((a, b) => a.nome.localeCompare(b.nome)),
  medias: Object.keys(mercado.medias).length,
}));

// ---- lives parceiras da Twitch (o bloco 'twitch' que o jogo manda no estado de cada conta) ----
// O MultiIdle só MOSTRA e abre a live no navegador da pessoa: quem assiste e resgata o bônus com os pontos do canal é ela.
const twitchPorConta = {};
ipcMain.handle('twitch-estado', () => twitchPorConta);
// só nome de canal da Twitch (letras, números, _): o que vai pro navegador é sempre twitch.tv/<canal>
const abrirLive = (canal) => /^[a-z0-9_]{2,30}$/i.test(String(canal)) && shell.openExternal(`https://www.twitch.tv/${canal}`);
ipcMain.on('abrir-live', (_, canal) => abrirLive(canal));
// "Abrir todas": uma aba por live, com um respiro entre elas (o navegador às vezes ignora aberturas coladas)
ipcMain.on('abrir-lives', (_, canais) => {
  if (!Array.isArray(canais)) return;
  canais.slice(0, 20).forEach((c, i) => setTimeout(() => abrirLive(c), i * 400));
});

// ---- 📺 Assistindo: até 2 lives da Twitch e 2 da Kick numa janela própria, pra juntar os pontos do canal ----
// Quem escolhe os canais e faz o login é a pessoa; o MultiIdle só deixa as lives abertas (mudas, se ela quiser) e as
// reabre quando ele abre. Não resgata nada nem troca de live sozinho. Cada site tem o próprio perfil (persist:twitch, persist:kick).
const kickPorConta = {};
const SITE_LIVE = /^https:\/\/(www\.twitch\.tv|kick\.com)\/[a-z0-9_-]{2,40}$/i;
let janelaAssistir = null;
// Iframes que a live pode abrir: o próprio site, extensões da Twitch, captcha do login e o player de anúncio da Kick.
// O resto são iframes de anúncio e troca de cookies (~35 numa página da Twitch), cada site num processo à parte:
// medido, ~1 GB de RAM a mais com 3 lives. Não mexe no vídeo nem nos pontos.
const QUADROS_LIVE = /(^|\.)(twitch\.tv|ext-twitch\.tv|arkoselabs\.com|funcaptcha\.com|kick\.com|cloudflare\.com|hcaptcha\.com|imasdk\.googleapis\.com)$/i;
function abrirAssistir(mostrarJanela = true) {
  if (janelaAssistir) {
    if (mostrarJanela) { janelaAssistir.show(); janelaAssistir.focus(); }
    return;
  }
  for (const p of ['persist:twitch', 'persist:kick']) {
    session.fromPartition(p).webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (d, cb) => {
      let host = '';
      try { host = new URL(d.url).hostname; } catch {}
      cb({ cancel: d.resourceType === 'subFrame' && !QUADROS_LIVE.test(host) });
    });
  }
  janelaAssistir = new BrowserWindow({
    width: 1280, height: 780, title: 'MultiIdle — 📺 Assistindo', icon: `${__dirname}/icon.png`, show: mostrarJanela, autoHideMenuBar: true,
    // escondida ou minimizada a live continua rodando: é assim que os pontos entram com o MultiIdle na bandeja
    webPreferences: { webviewTag: true, nodeIntegration: true, contextIsolation: false, backgroundThrottling: false },
  });
  const wc = janelaAssistir.webContents;
  wc.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false;
    prefs.nodeIntegrationInSubFrames = false;
    prefs.contextIsolation = true;
    prefs.backgroundThrottling = false;
    if (!SITE_LIVE.test(String(params.src))) e.preventDefault(); // só twitch.tv/<canal> e kick.com/<canal>
  });
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.on('will-navigate', (e) => e.preventDefault());
  janelaAssistir.loadFile(path.join(__dirname, 'assistir.html'));
  ajustes.assistir = true;
  salvarAjustes();
  // X manda pra bandeja, igual à janela principal: as lives continuam e os pontos entram. Parar é no ⏹ Fechar as lives.
  janelaAssistir.on('close', (e) => {
    if (saindo || janelaAssistir.fecharDeVez) return;
    e.preventDefault();
    janelaAssistir.hide();
  });
  janelaAssistir.on('closed', () => {
    janelaAssistir = null;
    if (!saindo) { ajustes.assistir = false; salvarAjustes(); } // ⏹ Fechar as lives: não reabre; saindo do app: reabre na próxima
  });
}
ipcMain.on('assistir-abrir', () => abrirAssistir(true));
ipcMain.on('assistir-fechar', () => { if (janelaAssistir) { janelaAssistir.fecharDeVez = true; janelaAssistir.close(); } });
// os canais parceiros do PokeIdle (iguais pra todas as contas), ao vivo e com pontos ativos primeiro
ipcMain.handle('assistir-canais', () => {
  const lista = (blocos, chave) => {
    const vistos = new Map();
    for (const b of Object.values(blocos)) for (const c of b?.oficiais ?? []) if (c?.[chave]) vistos.set(String(c[chave]).toLowerCase(), c);
    return [...vistos.values()].map((c) => ({ canal: String(c[chave]), nome: c.nome || c[chave], aoVivo: !!c.aoVivo, ativo: !!c.ativo, espectadores: Number(c.espectadores) || 0 }))
      .sort((a, b) => b.aoVivo - a.aoVivo || b.ativo - a.ativo || b.espectadores - a.espectadores);
  };
  return { twitch: lista(twitchPorConta, 'login'), kick: lista(kickPorConta, 'slug') };
});

// ---- 🎯 HUNT: onde o pokémon em campo ganha mais XP (motor no hunt-motor.js, baseado no do Liang) ----
// O motor roda dentro da página do jogo da conta (importa as fórmulas do próprio pokeidle.io); daqui vão o
// estado da conta, as hunts e as constantes do welcome, e a tabela de ritmo dos mapas.
const MOTOR_HUNT = fs.readFileSync(path.join(__dirname, 'hunt-motor.js'), 'utf8');
const RITMO_URL = 'https://pokeidle-gg.pages.dev/data/jogo/ritmo-mapas.json';
const RITMO_SALVO = path.join(app.getPath('userData'), 'ritmo-mapas.json');
const lerRitmo = (arq) => { try { const r = JSON.parse(fs.readFileSync(arq, 'utf8')); return r?.mapas ? r : null; } catch { return null; } };
// a cópia que vem no app; a baixada (se for mais nova) vale por cima. Atualiza 1 vez por abertura, em segundo plano.
let ritmoMapas = [lerRitmo(path.join(__dirname, 'ritmo-mapas.json')), lerRitmo(RITMO_SALVO)]
  .filter(Boolean).sort((a, b) => String(b.geradoEm).localeCompare(String(a.geradoEm)))[0] ?? null;
function atualizarRitmo() {
  fetch(RITMO_URL, { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null)).then((r) => {
    if (!r?.mapas || String(r.geradoEm) < String(ritmoMapas?.geradoEm ?? '')) return;
    ritmoMapas = r;
    fs.writeFile(RITMO_SALVO, JSON.stringify(r), () => {});
  }).catch(() => {});
}
const infoPorConta = {};
ipcMain.handle('hunt', (_, { conta, comPocao }) => rankingHunt(conta, comPocao));
async function rankingHunt(conta, comPocao) {
  const info = infoPorConta[conta];
  const wc = wcPorConta[conta];
  if (!info || !wc || wc.isDestroyed()) return { ok: false, erro: 'conta não encontrada' };
  if (!info.logado || !info.huntCtx || !info.eu) return { ok: false, erro: 'a conta ainda não entrou no jogo' };
  const { pokemons, ...eu } = info.eu;
  const pk = (pokemons ?? []).find((p) => p.id === eu.activeId);
  if (!pk) return { ok: false, erro: 'nenhum pokémon em campo' };
  const entrada = { eu, pk, ...info.huntCtx, ritmo: ritmoMapas, comPocao: comPocao !== false };
  return noMotor(wc, `ranking(${JSON.stringify(entrada)})`);
}
// roda uma função do hunt-motor.js na página do jogo da conta (injeta o motor na primeira vez). Volta { ok, r } ou { ok: false, erro }
async function noMotor(wc, chamada) {
  try {
    const pronto = await wc.executeJavaScript(`location.host === '${GAME_HOST}' && !!window.__miHunt`);
    if (!pronto) await wc.executeJavaScript(MOTOR_HUNT);
    // a rejeição do executeJavaScript perde a mensagem: o erro volta como valor
    return await wc.executeJavaScript(`window.__miHunt.${chamada}
      .then((r) => ({ ok: true, r }), (e) => ({ ok: false, erro: String(e?.message ?? e) }))`);
  } catch (e) {
    return { ok: false, erro: 'não consegui calcular na página do jogo: ' + e.message };
  }
}

// "▶ Ir" do HUNT: manda pela conexão aberta da conta a MESMA mensagem do clique numa hunt do mapa do jogo
// ({t:'hunt.select'}, que o próprio jogo também manda pelo atalho ?hunt= da URL). Quem valida nível, combate e
// espera entre trocas é o servidor. Safari e Torre ficam com a pessoa: ali o jogo pede confirmação antes de sair.
async function enviarAoJogo(wc, msg) {
  const d = wc.debugger;
  let lista;
  try {
    const { result: proto } = await d.sendCommand('Runtime.evaluate', { expression: 'WebSocket.prototype' });
    ({ objects: lista } = await d.sendCommand('Runtime.queryObjects', { prototypeObjectId: proto.objectId }));
    const { result } = await d.sendCommand('Runtime.callFunctionOn', {
      objectId: lista.objectId, returnByValue: true, arguments: [{ value: JSON.stringify(msg) }],
      functionDeclaration: `function (msg) {
        const ws = this.find((w) => w.readyState === 1 && w.url.includes('${GAME_HOST}'));
        if (!ws) return false;
        ws.send(msg);
        return true;
      }`,
    });
    return result.value === true;
  } catch {
    return false;
  } finally {
    if (lista) d.sendCommand('Runtime.releaseObject', { objectId: lista.objectId }).catch(() => {});
  }
}
const fimTrocaHunt = (info, r) => {
  const e = info.esperaHunt;
  if (!e) return;
  clearTimeout(e.timer);
  info.esperaHunt = null;
  e.resolve(r);
};
ipcMain.handle('hunt-ir', (_, { conta, slug }) => trocarHunt(conta, slug));
async function trocarHunt(conta, slug) {
  const info = infoPorConta[conta];
  const wc = wcPorConta[conta];
  const eu = info?.eu;
  if (!info?.logado || !eu || !wc || wc.isDestroyed()) return { ok: false, erro: 'a conta não está no jogo' };
  const h = (info.huntCtx?.hunts ?? []).find((x) => x.slug === slug);
  if (!h) return { ok: false, erro: 'hunt desconhecida' };
  if (eu.huntSlug === slug && !eu.noCentro) return { ok: true };
  if ((Number(eu.level) || 0) < (Number(h.nivel) || 0)) return { ok: false, erro: `${h.nome ?? slug} precisa do treinador no Nv ${h.nivel}` };
  if (eu.safari?.dentro && !eu.noCentro) return { ok: false, erro: 'a conta está no Safari: saia pelo jogo (ele confirma antes, por causa do ticket)' };
  if (eu.torre && !eu.noCentro) return { ok: false, erro: 'a conta está na Torre: saia pelo jogo (ele confirma antes)' };
  if (info.esperaHunt) return { ok: false, erro: 'outra troca de hunt ainda em andamento' };
  const r = new Promise((resolve) => {
    info.esperaHunt = { slug, resolve, timer: setTimeout(() => fimTrocaHunt(info, { ok: false, erro: 'o jogo não trocou de hunt (em combate ou na espera entre trocas?). Tente de novo em alguns segundos' }), 8000) };
  });
  if (!(await enviarAoJogo(wc, { t: 'hunt.select', slug }))) fimTrocaHunt(info, { ok: false, erro: 'a conta está sem conexão com o jogo' });
  return r;
}

// ---- 🤖 Automação (decisões no automacao.js): repor com ouro, chocar ovos, trocar de hunt. Tudo começa desligado. ----
// A cada volta, por conta: confere o que foi mandado antes (o jogo aceitou = o estoque/chocadeira/hunt mudou),
// depois manda o que falta. Recusa ou silêncio do jogo: espera 15 min pra tentar aquilo de novo e avisa uma vez.
const AUTO_MS = Number(process.env.MULTIIDLE_AUTO_MS) || 30 * 1000;
const CONFIRMA_MS = Math.max(AUTO_MS * 2, 10 * 1000);
const ESPERA_FALHA = 15 * 60 * 1000;
const HUNT_A_CADA = Number(process.env.MULTIIDLE_AUTO_HUNT_MS) || 15 * 60 * 1000;
const num = (n) => Math.round(n).toLocaleString('pt-BR');
// preço de poção/revive na loja: o items.json do próprio jogo (o das bolas vem no welcome). Lido 1 vez por abertura.
let precosItens = null;
let precosPedido = null; // um download só, mesmo com as 4 contas pedindo juntas
let precosFalhou = 0;
function lerPrecosItens() {
  if (precosItens || Date.now() - precosFalhou < 10 * 60 * 1000) return precosItens; // sem internet: tenta de 10 em 10 min
  return (precosPedido ??= fetch(new URL('/assets/items.json', GAME_URL), { signal: AbortSignal.timeout(15000) }).then((r) => r.json())
    .then((j) => { precosItens = Object.fromEntries(j.items.filter((i) => i.npcPrice > 0).map((i) => [i.id, { nome: i.name, preco: Number(i.npcPrice) }])); return precosItens; })
    .catch(() => { precosFalhou = Date.now(); return null; })
    .finally(() => { precosPedido = null; }));
}
const autoPorConta = {};
async function automatizar(conta) {
  const info = infoPorConta[conta];
  const wc = wcPorConta[conta];
  const cfg = ajustes.auto;
  const s = (autoPorConta[conta] ??= { pend: {}, ate: {}, avisou: {}, rodando: false });
  if (s.rodando || !info?.logado || info.bloqueio || !info.eu || !wc || wc.isDestroyed()) return;
  s.rodando = true;
  try {
    const agora = Date.now();
    const avisar = (k, texto) => { if (s.avisou[k] !== texto) alerta(conta, 'auto', texto); s.avisou[k] = texto; };
    for (const [k, p] of Object.entries(s.pend)) {
      if (p.confirmou(info.eu)) { delete s.pend[k]; delete s.avisou[k]; alerta(conta, 'auto', p.ok); }
      else if (agora - p.em > CONFIRMA_MS) { delete s.pend[k]; s.ate[k] = agora + ESPERA_FALHA; avisar(k, `${p.falha}; tento de novo em 15 min`); }
    }
    const livre = (k) => !s.pend[k] && !(s.ate[k] > agora);
    const mandar = async (k, msg, p) => { if (await enviarAoJogo(wc, msg)) s.pend[k] = { em: agora, ...p }; };

    const eu = info.eu;
    if (['bola', 'pocao', 'revive'].some((t) => cfg.repor[t].on)) {
      const { compras, semOuro } = automacao.compras(eu, { bolas: info.precosBolas, itens: await lerPrecosItens() }, cfg.repor);
      for (const c of compras) {
        const k = `${c.kind}:${c.id}`;
        if (!livre(k)) continue;
        const estoque = (e) => Number((c.kind === 'ball' ? e?.balls : e?.items)?.[c.id]) || 0;
        const tinha = estoque(eu);
        await mandar(k, { t: 'shop.buy', kind: c.kind, id: c.id, qty: c.qty }, {
          confirmou: (e) => estoque(e) > tinha,
          ok: `${tinha ? `restavam ${num(tinha)} ${c.nome}` : `${c.nome} acabou`}: comprei ${num(c.qty)} por ${num(c.custo)} de ouro`,
          falha: `o jogo não confirmou a compra de ${num(c.qty)} ${c.nome}`,
        });
      }
      for (const k of Object.keys(s.avisou)) if (k.startsWith('ouro:') && !semOuro.includes(k.slice(5))) delete s.avisou[k];
      for (const nome of semOuro) avisar(`ouro:${nome}`, `${nome} acabando, mas o ouro não dá (guardando ${num(cfg.repor.guardar)}); compro quando juntar`);
    }

    const ovo = cfg.ovos && livre('ovo') && automacao.ovoParaChocar(eu);
    if (ovo) {
      await mandar('ovo', { t: 'chocadeira.colocar', slot: ovo.slot, ovo: ovo.ovo }, {
        confirmou: (e) => (e?.chocadeira?.ovos ?? []).some((o) => Number(o?.slot) === ovo.slot),
        ok: `coloquei um ${ovo.nome} na chocadeira ${ovo.slot + 1}`,
        falha: `o jogo não aceitou o ${ovo.nome} na chocadeira`,
      });
    }

    // hunt: só com a conta caçando num mapa comum (Centro, Safari, Torre, boss, casa: quem decide é a pessoa)
    const cacando = eu.huntSlug && !eu.noCentro && !eu.safari?.dentro && !eu.torre && !eu.boss?.arena && !eu.mistico && !eu.casa?.dentro;
    if (cfg.hunt.contas[conta] && cacando && livre('hunt') && !info.esperaHunt) {
      s.ate.hunt = agora + HUNT_A_CADA;
      const r = await rankingHunt(conta, !!eu.automation?.autoPotion);
      const m = r.ok ? automacao.melhorHunt(r.r, cfg.hunt.objetivo) : null;
      if (!r.ok) avisar('hunt', `não consegui calcular a melhor hunt (${r.erro})`);
      if (m) {
        const t = await trocarHunt(conta, m.slug);
        const ganho = Number.isFinite(m.ganho) ? ` (+${Math.round(m.ganho * 100)}% de ${cfg.hunt.objetivo === 'xpPokemonH' ? 'XP do pokémon' : 'XP do treinador'})` : '';
        if (t.ok) { delete s.avisou.hunt; alerta(conta, 'auto', `troquei de hunt pra ${m.nome}${ganho}`); }
        else avisar('hunt', `não troquei pra ${m.nome}: ${t.erro}`);
      }
    }
  } finally { s.rodando = false; }
}
setInterval(() => { for (const c of Object.keys(infoPorConta)) automatizar(Number(c)).catch(() => {}); }, AUTO_MS);
ipcMain.handle('auto-ler', () => ajustes.auto);
ipcMain.handle('auto-salvar', (_, c) => {
  ajustes.auto = automacao.normalizar(c);
  salvarAjustes();
  for (const s of Object.values(autoPorConta)) { s.ate = {}; s.avisou = {}; } // mexeu na configuração: vale na próxima volta
  return ajustes.auto;
});

// ---- 💎 Preço (contas no precificador.js): por quanto anunciar um pokémon da conta, em Gemas ----
// Lê, pela conexão da conta, o histórico de vendas de 30 dias (a tabela de preços do próprio Mercado) e os anúncios
// parecidos de agora. SÓ LEITURA: daqui não sai compra, venda nem anúncio. Um pedido por vez, com pausa entre eles.
// O histórico vai com um seq bem longe do do jogo: a tela do jogo ignora a resposta. A vitrine não tem seq: com o
// Mercado aberto na conta, ele mostra a busca do 💎 até a pessoa mexer nos filtros.
const LEITURAS_VENDAS = [['recentes', 9], ['nivel', 3], ['nota', 3]]; // espécie muito vendida enche as recentes de fracos
const LINHAS_POR_LEITURA = 260;
const PAUSA_MERCADO = 450;
let seqMercado = 9e8;
const vendasGuardadas = new Map(); // "espécie|shiny" -> { em, linhas, corte } por 10 min
let filaMercado = Promise.resolve();
const naFilaMercado = (f) => { const p = filaMercado.catch(() => {}).then(f); filaMercado = p; return p; };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
function perguntarAoJogo(conta, msg, casa, ms = 12000) {
  const info = infoPorConta[conta];
  const wc = wcPorConta[conta];
  return new Promise((resolve) => {
    if (!info?.logado || !wc || wc.isDestroyed()) return resolve({ erro: 'a conta não está no jogo' });
    const e = { casa, resolve, timer: setTimeout(() => { info.perguntas.delete(e); resolve({ erro: 'o jogo não respondeu' }); }, ms) };
    (info.perguntas ??= new Set()).add(e);
    enviarAoJogo(wc, msg).then((foi) => { if (!foi) { clearTimeout(e.timer); info.perguntas.delete(e); resolve({ erro: 'a conta está sem conexão com o jogo' }); } });
  });
}
const fichaCurta = (f) => ({ speciesId: f.speciesId, level: f.level, potencia: f.potencia, quality: f.quality ?? f.qualidade, shiny: !!f.shiny, ivs: f.ivs, iv: f.iv ?? f.ivTotal, refino: f.refino });
async function notasNoJogo(wc, fichas) {
  if (!fichas.length) return [];
  const r = await noMotor(wc, `notas(${JSON.stringify(fichas.map(fichaCurta))})`);
  return r.ok ? r.r : fichas.map(() => [null, null]);
}
async function lerVendas(conta, especieId, nome, shiny) {
  const chave = `${especieId}|${shiny ? 1 : 0}`;
  const g = vendasGuardadas.get(chave);
  if (g && Date.now() - g.em < 10 * 60 * 1000) return g;
  const vistas = new Set();
  const achadas = [];
  let pedidos = 0;
  let corte = false;
  leitura: for (const [ordem, maxPaginas] of LEITURAS_VENDAS) {
    const antes = achadas.length;
    let fim = false;
    for (let pagina = 0; pagina < maxPaginas && achadas.length - antes < LINHAS_POR_LEITURA && !fim; pagina++) {
      if (pedidos++) await dormir(PAUSA_MERCADO);
      const seq = ++seqMercado;
      const r = await perguntarAoJogo(conta, { t: 'market.historicoGlobal', pagina, seq, tipo: 'pokemon', moeda: 'orb', busca: nome, ordem, ...(shiny ? { soShiny: 1 } : {}) },
        (m) => m.t === 'market' && m.aba === 'historicoGlobal' && m.seq === seq);
      if (r.erro) { if (pedidos === 1) return { erro: r.erro }; corte = true; break leitura; } // o que já veio serve
      const linhas = Array.isArray(r.linhas) ? r.linhas : [];
      let novas = 0;
      for (const x of linhas) {
        const k = `${x.em}|${x.bruto}|${x.pokemonId ?? x.ficha?.id ?? ''}|${x.comprador ?? ''}`;
        if (vistas.has(k)) continue;
        vistas.add(k);
        novas++;
        if (precificador.vendaServe(x, especieId, shiny)) achadas.push([x.ficha, Number(x.bruto), Number(new Date(x.em)) || Date.now()]);
      }
      fim = !linhas.length || r.temMais === false || (ordem === 'recentes' && !novas);
    }
    if (fim) break; // leu tudo o que tem
    corte = true;
  }
  const notas = await notasNoJogo(wcPorConta[conta], achadas.map((x) => x[0]));
  const v = { em: Date.now(), corte, linhas: achadas.map(([f, p, em], i) => ({ em, p, ...precificador.linhaCurta(f, notas[i]?.[0]) })) };
  vendasGuardadas.set(chave, v);
  return v;
}
async function lerAnuncios(conta, pk, nota) {
  const nv = Number(pk.level) || 1;
  // só a vizinhança dele: os mais baratos da espécie inteira quase nunca são parecidos
  const faixas = { nivelMin: Math.max(1, Math.floor(nv * 0.7)), nivelMax: Math.ceil(nv * 1.42),
    ...(nota != null ? { notaMin: Math.max(0, nota - 0.8).toFixed(1), notaMax: Math.min(10, nota + 0.9).toFixed(1) } : {}) };
  const r = await perguntarAoJogo(conta, { t: 'market.listar', tipo: 'pokemon', moeda: 'orb', busca: '', ordem: 'baratos', criterios: [], elementos: [], tiposUnidos: true,
    categoria: '', soShiny: !!pk.shiny, soP5: false, soMega: false, soLendario: false, soTmElemental: false, soTmAoe: false, semOutland: false, ...faixas, pagina: 0,
    especieId: Number(pk.speciesId) }, (m) => m.t === 'market' && m.aba === 'vitrine');
  if (r.erro) return null;
  const l = (r.linhas ?? []).filter((a) => a.tipo === 'pokemon' && a.ficha && Number(a.ficha.speciesId) === Number(pk.speciesId) && a.moeda === 'orb' && a.preco > 0 && a.ficha.id !== pk.id).slice(0, 40);
  const notas = await notasNoJogo(wcPorConta[conta], l.map((a) => a.ficha));
  return l.map((a, i) => ({ p: Number(a.preco), vendedor: String(a.vendedor ?? ''), ...precificador.linhaCurta(a.ficha, notas[i]?.[0]) }));
}
ipcMain.handle('preco-pokemons', (_, conta) => (infoPorConta[conta]?.logado ? (infoPorConta[conta].eu?.pokemons ?? []) : [])
  .map((p) => ({ id: p.id, nome: p.nome, level: p.level, shiny: !!p.shiny, potencia: p.potencia }))
  .sort((a, b) => String(a.nome).localeCompare(String(b.nome)) || b.level - a.level));
ipcMain.handle('preco-avaliar', (_, { conta, id }) => naFilaMercado(async () => {
  const pk = (infoPorConta[conta]?.eu?.pokemons ?? []).find((p) => p.id === id);
  const wc = wcPorConta[conta];
  if (!pk || !wc || wc.isDestroyed()) return { erro: 'pokémon não encontrado na conta' };
  const nome = await noMotor(wc, `nomeDaEspecie(${Number(pk.speciesId)})`);
  if (!nome.ok || !nome.r) return { erro: nome.erro ?? 'espécie desconhecida' };
  const [[nota, motivo]] = await notasNoJogo(wc, [pk]);
  const v = await lerVendas(conta, Number(pk.speciesId), nome.r, !!pk.shiny);
  if (v.erro) return { erro: v.erro };
  const anuncios = await lerAnuncios(conta, pk, nota);
  const alvo = precificador.linhaCurta(pk, nota);
  const r = precificador.precificar(alvo, v.linhas, anuncios ?? []);
  const dif = (x) => precificador.diferenca(alvo, x);
  return {
    especie: nome.r, alvo, motivo, corte: v.corte, lidas: r.todas.length, parecidas: r.usa.length,
    preco: r.preco, de: r.de, ate: r.ate, opcoes: r.opcoes, poucas: r.poucas, barato: r.barato, semAnuncios: !anuncios,
    acima: r.preco == null ? 0 : r.usa.filter((x) => x.p >= r.preco).length,
    vendas: r.todas.filter((x) => Number.isFinite(x.d)).slice(0, 5).map((x) => ({ p: x.p, em: x.em, dif: dif(x) })),
    anuncios: r.ads.slice(0, 4).map((x) => ({ p: x.p, vendedor: x.vendedor, dif: dif(x) })),
  };
}));

// Ctrl+1..4 foca a conta (o mesmo que o ⛶). Vem de qualquer lugar da janela, inclusive de dentro de
// uma conta: por isso é lido aqui, antes da página do jogo receber a tecla.
function atalhoFoco(e, input) {
  if (input.type !== 'keyDown' || !input.control || input.alt || input.shift || input.meta) return;
  const n = input.code?.match(/^(?:Digit|Numpad)([1-4])$/)?.[1];
  if (!n) return;
  e.preventDefault();
  enviar('foco', Number(n));
}

// ---- desempenho: CPU e memória de cada conta e do MultiIdle inteiro ----
// O Chromium já mede isso sozinho; ler a tabela custa menos de 1 ms. Só lê com a janela aberta na tela
// (minimizado ou na bandeja não faz nada).
const wcPorConta = {};

// 🔁 Migrar (migrar.js). Exportar lê a sessão de cada conta direto da página do jogo. Importar só grava se todas
// as contas do código estiverem com o jogo aberto neste PC (tudo ou nada); depois o index.html recarrega tudo.
// conta no meio de um recarregamento pode nunca responder: 3 s e ela conta como fora do jogo
const lerConta = (wc, js) => Promise.race([wc.executeJavaScript(js).catch(() => null), new Promise((r) => setTimeout(r, 3000, null))]);
const noJogo = (js) => `location.host === ${JSON.stringify(GAME_HOST)} ? (${js}) : null`;
ipcMain.handle('migrar-exportar', async (_, { senha, appLs }) => {
  try {
    const contas = {};
    for (const [conta, wc] of Object.entries(wcPorConta)) {
      if (wc.isDestroyed()) continue;
      const ls = JSON.parse((await lerConta(wc, noJogo(`JSON.stringify(Object.fromEntries(Object.entries(localStorage).filter(([k]) => ${CHAVES_JOGO}.test(k))))`))) ?? 'null');
      if (ls?.sessao) contas[conta] = ls;
    }
    if (!Object.keys(contas).length) return { erro: 'Nenhuma conta está logada no jogo pra levar.' };
    const dados = { v: 1, criado: new Date().toISOString(), versao: app.getVersion(), contas, app: appLs ?? {}, ajustes: { semDormir: ajustes.semDormir, auto: ajustes.auto } };
    return { codigo: await empacotar(dados, senha), ...resumo(dados) };
  } catch (e) { return { erro: e.message }; }
});
ipcMain.handle('migrar-conferir', async (_, { codigo, senha }) => {
  try { return resumo(await desempacotar(codigo, senha)); } catch (e) { return { erro: e.message }; }
});
ipcMain.handle('migrar-importar', async (_, { codigo, senha }) => {
  try {
    const dados = await desempacotar(codigo, senha);
    const alvos = Object.keys(dados.contas ?? {}).map(Number).filter((c) => c >= 1 && c <= 4);
    for (const c of alvos) {
      const wc = wcPorConta[c];
      if (!wc || wc.isDestroyed() || !(await lerConta(wc, noJogo('true')))) return { erro: `A conta ${c} ainda não abriu o jogo neste PC. Espere ela carregar e tente de novo.` };
    }
    for (const c of alvos) {
      const ls = Object.fromEntries(Object.entries(dados.contas[c]).filter(([k, v]) => CHAVES_JOGO.test(k) && typeof v === 'string'));
      await wcPorConta[c].executeJavaScript(noJogo(`(() => {
        for (const k of Object.keys(localStorage)) if (${CHAVES_JOGO}.test(k)) localStorage.removeItem(k);
        for (const [k, v] of Object.entries(${JSON.stringify(ls)})) localStorage.setItem(k, v);
        return true;
      })()`));
    }
    if (dados.ajustes?.auto) { ajustes.auto = automacao.normalizar(dados.ajustes.auto); salvarAjustes(); }
    if (typeof dados.ajustes?.semDormir === 'boolean') {
      ajustes.semDormir = dados.ajustes.semDormir;
      salvarAjustes();
      aplicarSemDormir();
      if (tray) montarMenuBandeja();
    }
    return { ok: true, contas: alvos, app: dados.app ?? {} };
  } catch (e) { return { erro: e.message }; }
});
// o index.html já gravou as configurações: a janela das lives relê as dela
ipcMain.on('migrar-pronto', () => janelaAssistir?.webContents.reload());
const NUCLEOS = require('os').cpus().length;
function medirDesempenho() {
  if (!win?.isVisible() || win.isMinimized()) return;
  const metricas = app.getAppMetrics();
  const porPid = new Map(metricas.map((m) => [m.pid, m]));
  // CPU em % do PC inteiro (igual ao Gerenciador de Tarefas); memória em MB
  const medida = (m) => ({ cpu: (m?.cpu.percentCPUUsage ?? 0) / NUCLEOS, mem: (m?.memory.workingSetSize ?? 0) / 1024 });
  const contas = {};
  for (const [c, wc] of Object.entries(wcPorConta)) if (!wc.isDestroyed()) contas[c] = medida(porPid.get(wc.getOSProcessId()));
  const total = { cpu: 0, mem: 0 };
  for (const m of metricas) { const x = medida(m); total.cpu += x.cpu; total.mem += x.mem; }
  enviar('desempenho', { contas, total });
}

const alerta = (conta, tipo, texto) => enviar('alerta', { conta, tipo, texto, em: Date.now() });

// Escuta o WebSocket de cada conta pelo protocolo do DevTools, sem mexer na página do jogo
app.on('web-contents-created', (_, wc) => {
  if (wc.getType() !== 'webview') return;
  const conta = Number(wc.session.storagePath?.match(/conta(\d+)/)?.[1]);
  if (!conta) { // 📺 Assistindo (Twitch/Kick): não é conta do jogo. Links de aba nova vão pro navegador da pessoa.
    wc.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
    return;
  }
  // logado: só vigia depois do 'welcome' (na tela de login não chega nada mesmo)
  const info = { conta, nick: null, placar: placarNovo(), logado: false, ultimaMsg: Date.now(), ultimoReconhecido: Date.now() };
  wcPorConta[conta] = wc;
  infoPorConta[conta] = info;
  const atualizar = () => enviar('conta', { conta, nick: info.nick, placar: info.placar });
  // 📋 Modo Painel: o card da conta. O estado chega várias vezes por segundo: manda no máximo a cada 2 s, e só se mudou.
  let resumoTimer = null;
  let ultimoResumo = '';
  const mandarResumo = () => {
    resumoTimer ??= setTimeout(() => {
      resumoTimer = null;
      const r = JSON.stringify({ r: info.logado ? resumir(info.eu, info.huntCtx?.hunts) : null, bloqueio: info.bloqueio ?? null });
      if (r !== ultimoResumo) { ultimoResumo = r; enviar('resumo', { conta, ...JSON.parse(r) }); }
    }, 2000);
  };
  // links que o jogo abre em aba nova (Discord, termos, ChatGPT...) vão pro navegador da pessoa, nunca numa
  // janela do Electron. O login com Google/Discord é por redirecionamento na própria conta, não passa aqui.
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('before-input-event', atalhoFoco);
  let ultimoShiny = 0;
  // aviso de bolas acabando: uma vez ao cruzar o limite, e só rearma quando reabastecer
  let avisouBolas = false;
  const conferirBolas = () => {
    if (!info.eu?.balls) return;
    const total = Object.values(info.eu.balls).reduce((s, q) => s + (Number(q) || 0), 0);
    if (total < LIMITES.bolas && !avisouBolas) alerta(conta, 'poucasBolas', `restam ${total}`);
    avisouBolas = total < LIMITES.bolas;
  };
  // Centro Pokémon: conta lá dentro não está caçando. A tela da conta fica vermelha na hora; o alerta
  // vem se ela ficar mais de 1 min (o vigia confere), pra não avisar a cada cura rápida.
  const setCentro = (v) => {
    if (!!info.centroDesde === v) return;
    info.centroDesde = v ? Date.now() : null;
    info.avisouCentro = false;
    enviar('centro', { conta, centro: v });
  };

  // Estado do carregamento, pro retry de conta presa (regra no retry.js). 'desde' = última navegação.
  const carga = { desde: Date.now(), tentativas: 0, falhou: false, quadros: 0 };
  info.carga = carga;
  // página nova: até o próximo welcome não se sabe onde a conta está
  wc.on('did-navigate', () => { carga.desde = Date.now(); carga.falhou = false; carga.quadros = 0; setCentro(false); mandarResumo(); });
  wc.on('did-fail-load', (_e, codigo, _desc, _url, principal) => {
    if (principal && codigo !== -3) carga.falhou = true; // -3 = navegação cancelada (normal num reload)
  });

  const recarregar = (motivo) => {
    if (wc.isDestroyed()) return;
    info.logado = false; // a partir daqui quem vigia é o retry de carregamento
    alerta(conta, 'travou', motivo);
    wc.reload();
  };
  let ultimoCliqueVersao = 0;
  // uma volta do vigia por vez: limpar cache + recarregar pode passar do intervalo, e duas voltas juntas
  // contariam a mesma tentativa de retry duas vezes
  let vigiando = false;
  const vigia = setInterval(async () => {
    if (vigiando || wc.isDestroyed()) return;
    vigiando = true;
    try { await vigiar(); } finally { vigiando = false; }
  }, Math.min(30000, TRAVADO_MS / 2));
  async function vigiar() {
    // O jogo mostra um aviso e PARA de reconectar quando a conta foi aberta em outro aparelho/aba (fechamento
    // 4001, "#sessao-tomada") ou foi bloqueada (ban, rede cheia: "#alerta-conta"). Pelo jogo, "tomar a conta
    // tem de ser sempre um gesto de alguém": aqui o MultiIdle só avisa e espera, sem recarregar.
    // Na mesma leitura: quais ids que o MultiIdle usa sumiram da página (sinal de que o jogo mudou).
    const pagina = await wc.executeJavaScript(`(() => {
      const ids = ${JSON.stringify(IDS)};
      const visivel = (id) => { const e = document.getElementById(id); return !!e && !e.classList.contains('hidden'); };
      return {
        bloqueio: visivel(ids.sessaoTomada) ? 'tomada' : visivel(ids.alertaConta) ? 'conta' : null,
        faltam: location.host === '${GAME_HOST}' ? Object.values(ids).filter((id) => !document.getElementById(id)) : [],
      };
    })()`).catch(() => null);
    const bloqueio = pagina?.bloqueio;
    if (bloqueio) {
      if (info.bloqueio !== bloqueio) {
        alerta(conta, 'pausada', bloqueio === 'tomada'
          ? 'a conta foi aberta em outro aparelho ou aba; clique em "Jogar aqui" nela pra voltar'
          : 'o jogo mostrou um aviso na conta (veja na tela dela)');
      }
      info.bloqueio = bloqueio;
      mandarResumo();
      return;
    }
    // detector de "o jogo mudou": avisa uma vez (rearma quando um welcome é reconhecido de novo)
    const eu = info.eu;
    const mudou = protocoloMudou({ logado: info.logado, cacando: !!eu?.huntSlug && !eu.noCentro && !eu.casa?.dentro, quadros: carga.quadros,
      desde: carga.desde, ultimaMsg: info.ultimaMsg, ultimoReconhecido: info.ultimoReconhecido, agora: Date.now() })
      ?? (info.logado && pagina?.faltam.length ? `a página do jogo não tem mais: #${pagina.faltam.join(', #')}` : null);
    if (mudou && !info.avisouProtocolo) {
      info.avisouProtocolo = true;
      alerta(conta, 'protocolo', `${mudou}; alguns alertas podem parar de funcionar até o MultiIdle ser atualizado`);
    }
    if (info.logado && info.centroDesde && !info.avisouCentro && Date.now() - info.centroDesde > CENTRO_MS) {
      info.avisouCentro = true;
      alerta(conta, 'centro', 'está no Centro Pokémon e não está caçando');
    }
    if (info.logado && Date.now() - info.ultimaMsg > TRAVADO_MS) return recarregar('3 min sem resposta do jogo');
    // Conta presa carregando/reconectando (ex.: depois de um hotfix): tenta de novo, esperando cada vez mais
    if (!info.logado) {
      const temSessao = await wc.executeJavaScript(`location.host === '${GAME_HOST}' && !!localStorage.getItem('${LS.sessao}')`).catch(() => false);
      const r = decidirRetry({ logado: info.logado, desde: carga.desde, temSessao, falhou: carga.falhou, tentativas: carga.tentativas, agora: Date.now() });
      if (r) {
        carga.tentativas = r.tentativa;
        if (r.tentativa === 1 || r.tentativa % 3 === 0) alerta(conta, 'travou', `presa carregando, tentativa ${r.tentativa}${r.limparCache ? ' (limpando cache)' : ''}`);
        if (r.limparCache) await wc.session.clearCache().catch(() => {});
        carga.desde = Date.now(); // conta a próxima espera a partir de agora, mesmo se a navegação nem começar
        wc.loadURL(GAME_URL).catch(() => {}); // vai direto no jogo (se tinha caído numa página de erro, sai dela); se falhar, o did-fail-load marca e a próxima tentativa vem
      }
      return;
    }
    // Versão nova do jogo (deploy/hotfix): aperta o "Recarregar agora" do próprio jogo (#aviso-versao-btn).
    // No máximo 1 vez a cada 5 min: durante o deploy o servidor pode oscilar entre versões e virar um ciclo.
    if (Date.now() - ultimoCliqueVersao < 5 * 60 * 1000) return;
    const clicou = await wc.executeJavaScript(`(() => {
      const aviso = document.getElementById('${IDS.avisoVersao}');
      const btn = document.getElementById('${IDS.avisoVersaoBtn}');
      if (!aviso || aviso.classList.contains('hidden') || !btn || btn.disabled) return false;
      btn.click();
      return true;
    })()`).catch(() => false);
    if (clicou) {
      ultimoCliqueVersao = Date.now();
      info.logado = false;
      alerta(conta, 'atualizou', 'cliquei em "Recarregar agora"');
    }
  }
  wc.on('destroyed', () => clearInterval(vigia));
  // Página do jogo fechando sozinha: recarrega, mas se fechar 3 vezes em 10 min, para e avisa (sem laço infinito)
  const quedas = [];
  wc.on('render-process-gone', () => {
    const agora = Date.now();
    while (quedas.length && agora - quedas[0] > 10 * 60 * 1000) quedas.shift();
    quedas.push(agora);
    if (quedas.length > 3) {
      if (quedas.length === 4) alerta(conta, 'pausada', 'a página do jogo fechou 4 vezes em 10 min; parei de recarregar (clique em ⟳ nela pra tentar de novo)');
      return;
    }
    setTimeout(() => recarregar('a página do jogo fechou'), quedas.length * 5000);
  });

  try { wc.debugger.attach('1.3'); } catch { return; }
  // Limitador de FPS: roda antes dos scripts do jogo em toda página. Só segura o ritmo do
  // requestAnimationFrame (a cena do jogo é desenhada por ele e anima por tempo, então não fica lenta);
  // o farm é no servidor. O index.html ajusta window.__miFps.alvo por conta.
  wc.debugger.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: LIMITADOR_FPS }).catch(() => {});
  // a primeira página já estava carregando quando o registro acima entrou: instala nela também
  wc.on('dom-ready', () => wc.executeJavaScript(LIMITADOR_FPS).catch(() => {}));
  // buffers mínimos: só queremos os frames do WebSocket, não guardar cópia de tudo que a página baixa
  wc.debugger.sendCommand('Network.enable', { maxTotalBufferSize: 1024, maxResourceBufferSize: 1024 }).catch(() => {});
  wc.debugger.on('message', (_, method, p) => {
    // o 'hello' que o jogo manda ao conectar traz o nick da conta
    if (method === 'Network.webSocketFrameSent') {
      const d = p.response.payloadData;
      if (!d.includes('"hello"')) return;
      try {
        const nick = JSON.parse(d).nick;
        if (nick && nick !== info.nick) { info.nick = nick; atualizar(); }
      } catch {}
      return;
    }
    if (method !== 'Network.webSocketFrameReceived') return;
    const d = p.response.payloadData;
    if (d.length < 100 && d.includes('"pong"')) return; // o próprio jogo não conta pong como sinal de vida
    info.ultimaMsg = Date.now();
    carga.quadros++;
    const ehWelcome = d.includes('"t":"welcome"');
    if (ehWelcome) { info.logado = true; info.bloqueio = null; info.avisouProtocolo = false; carga.tentativas = 0; carga.falhou = false; } // entrou: zera o retry
    // filtro barato antes do JSON.parse: só interessam batalha, estado, welcome e mercado (e erro, com troca de hunt esperando)
    const ehErro = info.esperaHunt && d.includes('"t":"erro"');
    // alto-falante do Mercado (chat ao vivo) e vitrine de itens (resumo + médias) alimentam o aviso de preço
    const ehMercado = d.includes('"anuncioChat"') || (d.includes('"t":"market"') && (d.includes('"aba":"itens"') || info.perguntas?.size > 0));
    if (!ehWelcome && !ehErro && !ehMercado && !d.includes('"batalha"') && !d.includes('"t":"estado"')) return;
    let m;
    try { m = JSON.parse(d); } catch { return; }
    // o motivo traduzido o jogo já mostra como aviso na tela da conta
    for (const e of info.perguntas ?? []) if (e.casa(m)) { info.perguntas.delete(e); clearTimeout(e.timer); e.resolve(m); } // 💎 Preço
    if (m.t === 'erro') return fimTrocaHunt(info, { ok: false, erro: 'o jogo recusou a troca: veja o aviso na tela da conta' });
    // só o chat AO VIVO ('chat'); o 'chat.historico' do login traz anúncios velhos
    if (m.t === 'chat') { const o = ofertaDoChat(m.anuncioChat); if (o) conferirOferta(conta, o); return; }
    if (m.t === 'market' && m.aba === 'itens') {
      if (m.medias) { Object.assign(mercado.medias, m.medias); salvarMercado(); }
      for (const o of ofertasDoResumo(m.resumo, mercado.nomes)) conferirOferta(conta, o);
      return;
    }
    if (m.t === 'welcome' || m.t === 'estado') {
      info.ultimoReconhecido = Date.now();
      if (m.t === 'welcome') {
        info.mesclar = criarMesclador(); // conexão nova = quadro novo
        const catalogo = m.mercado?.catalogo ?? [];
        if (catalogo.length) { mercado.nomes = Object.fromEntries(catalogo.map((i) => [i.id, i.nome])); salvarMercado(); }
        // o que o 🎯 HUNT precisa do welcome: as hunts (espécies e pontos de spawn) e as constantes do servidor
        info.precosBolas = Object.fromEntries((m.catalogoBolas ?? []).filter((b) => b.compravel && b.priceGold > 0).map((b) => [b.id, { nome: b.nome, preco: Number(b.priceGold) }]));
        info.huntCtx = {
          hunts: m.hunts ?? [],
          consts: { tabelaTipos: m.tabelaTipos, ampliacaoHunt: m.ampliacaoHunt, multHpSelvagem: m.multHpSelvagem, multDanoSelvagem: m.multDanoSelvagem, tiposBoost: m.tiposBoost },
        };
      }
      info.eu = info.mesclar?.(m.estado) ?? info.eu;
      if (info.esperaHunt && info.eu?.huntSlug === info.esperaHunt.slug) fimTrocaHunt(info, { ok: true });
      conferirBolas();
      mandarResumo();
      setCentro(!!info.eu?.noCentro);
      kickPorConta[conta] = info.eu?.kick ?? null; // a lista de canais da Kick (pro 📺 Assistindo)
      const tw = info.eu?.twitch ?? null;
      const assinatura = JSON.stringify(tw);
      if (assinatura !== info.twitchAssinatura) {
        info.twitchAssinatura = assinatura;
        twitchPorConta[conta] = tw;
        enviar('twitch', { conta, twitch: tw });
      }
      return;
    }
    if (m.t !== 'batalha') return;
    info.ultimoReconhecido = Date.now();
    let mudou = false;
    for (const e of m.ev ?? []) {
      mudou = contar(info.placar, e) || mudou;
      const a = eventoParaAlerta(e);
      if (!a) continue;
      // cada bola jogada num shiny gera evento; avisa uma vez só por encontro
      if (a[0] === 'shinyVisto') {
        if (Date.now() - ultimoShiny < 60000) continue;
        ultimoShiny = Date.now();
      }
      alerta(conta, ...a);
    }
    if (mudou) atualizar();
  });
});

app.on('second-instance', () => mostrar());

let tray;
let saindo = false;
const mostrar = () => { win?.show(); win?.focus(); };

// ---- AFK sem parar: o PC não dorme e o MultiIdle pode abrir junto com o Windows ----
// Escolhas guardadas em ajustes.json (pasta de dados). "Iniciar com o Windows" fica no próprio Windows.
const ARQ_AJUSTES = path.join(app.getPath('userData'), 'ajustes.json');
const ajustes = { semDormir: true };
try { Object.assign(ajustes, JSON.parse(fs.readFileSync(ARQ_AJUSTES, 'utf8'))); } catch {}
ajustes.auto = automacao.normalizar(ajustes.auto); // 🤖: o que não estiver salvo começa desligado
const salvarAjustes = () => fs.writeFile(ARQ_AJUSTES, JSON.stringify(ajustes), () => {});
// 'prevent-app-suspension': o Windows não suspende o PC, mas a TELA ainda pode apagar (economiza energia)
let bloqueioSono = null;
function aplicarSemDormir() {
  if (ajustes.semDormir && bloqueioSono == null) bloqueioSono = powerSaveBlocker.start('prevent-app-suspension');
  if (!ajustes.semDormir && bloqueioSono != null) { powerSaveBlocker.stop(bloqueioSono); bloqueioSono = null; }
}
// aberto pelo Windows (Iniciar com o Windows): começa escondido na bandeja
const ABRIR_NA_BANDEJA = process.argv.includes('--bandeja');
// o Electron só sabe fazer isso no Windows (e no Mac); no Linux o item fica desligado
const PODE_INICIAR = app.isPackaged && process.platform === 'win32';
const iniciaComWindows = () => PODE_INICIAR && app.getLoginItemSettings({ args: ['--bandeja'] }).openAtLogin;
function setIniciarComWindows(ligar) {
  app.setLoginItemSettings({ openAtLogin: ligar, args: ['--bandeja'] });
}
function montarMenuBandeja() {
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Abrir MultiIdle', click: mostrar },
    { label: '📺 Assistindo (lives da Twitch e Kick)', click: () => abrirAssistir(true) },
    { label: `Procurar atualização (v${app.getVersion()})`, click: () => checarUpdate(true) },
    { type: 'separator' },
    { label: 'Impedir o PC de dormir', type: 'checkbox', checked: ajustes.semDormir,
      click: (i) => { ajustes.semDormir = i.checked; salvarAjustes(); aplicarSemDormir(); } },
    { label: process.platform !== 'win32' ? 'Iniciar com o Windows (só no Windows)' : app.isPackaged ? 'Iniciar com o Windows (na bandeja)' : 'Iniciar com o Windows (só no app instalado)',
      type: 'checkbox', checked: !!iniciaComWindows(), enabled: PODE_INICIAR,
      click: (i) => { setIniciarComWindows(i.checked); montarMenuBandeja(); } },
    { type: 'separator' },
    { label: 'Sair (para o AFK)', click: () => { saindo = true; app.quit(); } },
  ]));
}

app.whenReady().then(() => {
  atualizarRitmo();
  const icone = `${__dirname}/icon.png`;
  win = new BrowserWindow({
    width: 1600,
    height: 900,
    title: 'MultiIdle by Gibas',
    icon: icone,
    show: !ABRIR_NA_BANDEJA,
    autoHideMenuBar: true,
    // a janela principal só carrega o index.html local; as webviews do jogo não herdam isso
    webPreferences: { webviewTag: true, nodeIntegration: true, contextIsolation: false },
  });
  // Trava das contas: toda webview é uma página do jogo, sem acesso ao Node nem script extra, venha o
  // pedido de onde vier (o index.html só cria essas 4, mas um HTML injetado não conseguiria criar outra).
  win.webContents.on('will-attach-webview', (e, prefs, params) => {
    delete prefs.preload;
    prefs.nodeIntegration = false;
    prefs.nodeIntegrationInSubFrames = false;
    prefs.contextIsolation = true;
    if (!String(params.src).startsWith(GAME_URL)) e.preventDefault();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); // a janela principal nunca abre outra
  win.webContents.on('will-navigate', (e) => e.preventDefault()); // e nunca sai do index.html
  win.webContents.on('before-input-event', atalhoFoco);
  win.loadFile(`${__dirname}/index.html`);
  // janela minimizada/na bandeja = ninguém vendo: o index.html baixa as contas pra 1 quadro por segundo
  const visibilidade = () => enviar('janela-visivel', win.isVisible() && !win.isMinimized());
  for (const ev of ['hide', 'show', 'minimize', 'restore']) win.on(ev, visibilidade);
  win.webContents.once('did-finish-load', visibilidade); // aberto direto na bandeja: avisa logo que está escondido
  aplicarSemDormir();
  if (ajustes.assistir) abrirAssistir(false); // tinha lives abertas quando o MultiIdle fechou: volta a assistir, em segundo plano
  iniciarUpdates();
  setInterval(medirDesempenho, 5000);

  // fechar (X) esconde na bandeja; as contas continuam rodando. Sair de verdade é pelo menu da bandeja.
  win.on('close', (e) => {
    if (saindo) return;
    e.preventDefault();
    win.hide();
  });

  tray = new Tray(icone);
  tray.setToolTip('MultiIdle by Gibas');
  montarMenuBandeja();
  tray.on('click', mostrar);
});

app.on('before-quit', () => { saindo = true; });

// ---- atualização automática (GitHub Releases, ver package.json > build.publish) ----
// Só no app instalado: rodando pelo MultiIdle.bat (desenvolvimento) não há o que atualizar.
// Baixa sozinho em segundo plano; instala quando a pessoa clica "Atualizar" ou na próxima vez que sair.
let update = { estado: 'nada', versao: null };
const avisarUpdate = (u) => { update = { ...update, ...u }; enviar('update', update); };
function checarUpdate(manual = false) {
  if (!app.isPackaged) return manual && avisarUpdate({ estado: 'dev' });
  update.manual = manual; // erro de checagem automática fica quieto; só a pedida mostra
  if (manual) avisarUpdate({ estado: 'procurando' });
  autoUpdater.checkForUpdates().catch((e) => avisarUpdate({ estado: 'erro', erro: e.message }));
}
function iniciarUpdates() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-available', (i) => avisarUpdate({ estado: 'baixando', versao: i.version, pct: 0 }));
  autoUpdater.on('update-not-available', () => avisarUpdate({ estado: 'em-dia' }));
  autoUpdater.on('download-progress', (p) => avisarUpdate({ estado: 'baixando', pct: Math.round(p.percent) }));
  // sem notificação do Windows: o botão dourado "Atualizar" no topo já avisa
  autoUpdater.on('update-downloaded', (i) => avisarUpdate({ estado: 'pronto', versao: i.version }));
  autoUpdater.on('error', (e) => avisarUpdate({ estado: 'erro', erro: e.message }));
  ipcMain.handle('update-info', () => ({ ...update, atual: app.getVersion(), instalado: app.isPackaged }));
  ipcMain.on('update-checar', () => checarUpdate(true));
  ipcMain.on('update-instalar', () => {
    saindo = true;
    autoUpdater.quitAndInstall(true, true); // instala calado e abre o MultiIdle de novo
  });
  checarUpdate();
  setInterval(checarUpdate, 3 * 3600 * 1000);
}
app.on('window-all-closed', () => app.quit());
