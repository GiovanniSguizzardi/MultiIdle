// 📺 Assistindo (assistir.html): até 4 lives, da Twitch ou da Kick, pra juntar os pontos do canal e resgatar as horas de
// bônus do PokeIdle. Quem escolhe o canal e faz o login é a pessoa; aqui as lives só ficam abertas e voltam quando o app abre.
const { ipcRenderer } = require('electron');
const $ = (id) => document.getElementById(id);

const SITES = {
  twitch: { nome: 'Twitch', icone: '🟣', url: (c) => `https://www.twitch.tv/${c}`, valido: /^[a-z0-9_]{2,30}$/i },
  kick: { nome: 'Kick', icone: '🟢', url: (c) => `https://kick.com/${c}`, valido: /^[a-z0-9_-]{2,40}$/i },
};
// as 4 vagas e o site em que cada uma começa; o seletor da vaga troca (fica em salvo[id].site)
const VAGAS = { twitch1: 'twitch', twitch2: 'twitch', kick1: 'kick', kick2: 'kick' };
// ⛶ Tela cheia, pedida de dentro da página da live (assim o Esc sai). Na Twitch vai o player. A Kick sai da tela cheia
// sozinha se ela for pedida no player: vai a página inteira, e o CSS_KICK põe o player por cima de tudo.
// Se os sites mudarem essas classes, a página inteira fica em tela cheia.
const TELA_CHEIA = `(document.querySelector('.video-player') ?? document.documentElement).requestFullscreen()`;
const CSS_KICK = `
  html:fullscreen [class*="group/frame"]:has(#video-player) { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important;
    max-width: none !important; max-height: none !important; z-index: 2147483647 !important; background: #000 !important; }
  html:fullscreen #video-player { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; object-fit: contain !important; }`;
const salvo = (() => { try { return JSON.parse(localStorage.getItem('assistir') ?? '{}'); } catch { return {}; } })();
const salvar = () => { try { localStorage.setItem('assistir', JSON.stringify(salvo)); } catch {} };
// sem o "Electron/…" no user agent: no login, Twitch e Kick estranham navegador que não conhecem
const UA = navigator.userAgent.replace(/ (Electron|multi-idle-by-gibas|MultiIdle)\/\S+/g, '');
// aceita o nome do canal ou o link colado (twitch.tv/canal, kick.com/canal)
const siteDoLink = (v) => (/^\s*(https?:\/\/)?(www\.)?twitch\.tv\//i.test(v) ? 'twitch' : /^\s*(https?:\/\/)?(www\.)?kick\.com\//i.test(v) ? 'kick' : null);
const limparCanal = (v) => String(v ?? '').trim().replace(/^(https?:\/\/)?(www\.)?(twitch\.tv|kick\.com)\//i, '').split(/[/?#\s]/)[0];

for (const [id, siteInicial] of Object.entries(VAGAS)) {
  let site = SITES[salvo[id]?.site] ? salvo[id].site : siteInicial;
  const vaga = document.createElement('div');
  vaga.className = 'vaga madeira';
  vaga.innerHTML = `
    <div class="bar">
      <select class="site" aria-label="Site desta vaga" title="Twitch ou Kick nesta vaga (até 2 de cada). Trocar fecha a live que estiver aberta nela.">
        ${Object.entries(SITES).map(([k, s]) => `<option value="${k}">${s.icone} ${s.nome}</option>`).join('')}
      </select>
      <input placeholder="canal: escolha da lista ou digite" spellcheck="false">
      <button data-v="assistir">▶ Assistir</button>
      <button data-v="som" title="Som desta live"></button>
      <button data-v="cheia" title="Tela cheia (Esc para sair)" aria-label="Tela cheia">⛶</button>
      <button data-v="parar" title="Fechar esta live">⏹</button>
      <div class="erro"></div>
    </div>
    <div class="tela vao"></div>`;
  $('vagas').append(vaga);
  const seletor = vaga.querySelector('select');
  const input = vaga.querySelector('input');
  const tela = vaga.querySelector('.tela');
  const erro = vaga.querySelector('.erro');
  const botaoSom = vaga.querySelector('[data-v="som"]');
  const botaoCheia = vaga.querySelector('[data-v="cheia"]');
  let wv = null;

  const comSom = () => salvo[id]?.som === true; // começa mudo
  const pintarBotoes = () => { botaoSom.textContent = comSom() ? '🔊' : '🔇'; botaoSom.disabled = botaoCheia.disabled = !wv; };
  const usarSite = (novo) => { site = novo; seletor.value = novo; input.setAttribute('list', `lista-${novo}`); };
  usarSite(site);
  const vazia = () => {
    const { nome } = SITES[site];
    tela.innerHTML = `<div class="vazia">Escolha um canal acima e clique em ▶ Assistir.<br>Primeira vez? Depois que a live abrir, entre na sua conta da ${nome} nela: o login fica salvo pra todas as vagas da ${nome}.</div>`;
  };

  function assistir(valor) {
    const canal = limparCanal(valor);
    const novo = siteDoLink(valor) ?? site; // link colado do outro site: a vaga troca sozinha
    const s = SITES[novo];
    erro.textContent = '';
    if (!s.valido.test(canal)) return (erro.textContent = `Nome de canal da ${s.nome} inválido.`);
    const outras = Object.keys(VAGAS).filter((o) => o !== id && salvo[o]?.canal && (salvo[o].site ?? VAGAS[o]) === novo);
    if (outras.some((o) => salvo[o].canal.toLowerCase() === canal.toLowerCase())) return (erro.textContent = 'Esse canal já está em outra vaga.');
    usarSite(novo);
    salvo[id] = { site, canal, som: comSom() };
    salvar();
    input.value = canal;
    tela.innerHTML = '';
    wv = document.createElement('webview');
    wv.setAttribute('partition', `persist:${site}`);
    wv.setAttribute('useragent', UA);
    wv.setAttribute('src', s.url(canal));
    wv.addEventListener('dom-ready', () => {
      wv?.setAudioMuted(!comSom());
      if (site === 'kick') wv?.insertCSS(CSS_KICK).catch(() => {});
      // Twitch: começa em 160p; se a pessoa trocar no player, vale a escolha dela. Os pontos entram igual, e cada
      // live baixa ~0,1 GB por hora em vez de ~2,7 GB em 1080p (bitrates típicos). As vagas da Twitch dividem o mesmo
      // localStorage: recarrega toda página que abriu antes da qualidade ser gravada (mi-160p = quando gravou).
      if (site === 'twitch') wv?.executeJavaScript(`(() => {
        if (!localStorage.getItem('video-quality')) {
          localStorage.setItem('video-quality', '{"default":"160p30"}');
          localStorage.setItem('mi-160p', Date.now());
        }
        return performance.timeOrigin < Number(localStorage.getItem('mi-160p') || 0);
      })()`).then((recarregar) => { if (recarregar) wv?.reload(); }).catch(() => {});
    });
    tela.append(wv);
    pintarBotoes();
  }
  function parar() {
    wv?.remove();
    wv = null;
    salvo[id] = { site }; // a vaga lembra o site escolhido
    salvar();
    input.value = '';
    erro.textContent = '';
    vazia();
    pintarBotoes();
  }

  vaga.querySelector('.bar').onclick = (e) => {
    const v = e.target.dataset.v;
    if (v === 'assistir') assistir(input.value);
    if (v === 'parar') parar();
    if (v === 'cheia') wv?.executeJavaScript(TELA_CHEIA, true).catch(() => { erro.textContent = 'A live não deixou abrir em tela cheia. Espere ela carregar e tente de novo.'; });
    if (v === 'som' && wv) {
      salvo[id].som = !comSom();
      salvar();
      wv.setAudioMuted(!comSom());
      pintarBotoes();
    }
  };
  seletor.onchange = () => { usarSite(seletor.value); parar(); };
  input.onkeydown = (e) => { if (e.key === 'Enter') assistir(input.value); };

  if (salvo[id]?.canal) assistir(salvo[id].canal); // volta a assistir o que estava aberto
  else { vazia(); pintarBotoes(); }
}

// os canais parceiros do PokeIdle (vêm das contas logadas), ao vivo e com pontos ativos primeiro
async function pintarCanais() {
  const canais = await ipcRenderer.invoke('assistir-canais').catch(() => null);
  if (!canais) return;
  for (const site of Object.keys(SITES)) {
    const lista = $(`lista-${site}`);
    lista.innerHTML = '';
    for (const c of canais[site]) {
      const o = document.createElement('option');
      o.value = c.canal;
      o.label = `${c.aoVivo ? '🔴 ao vivo' : 'offline'}${c.ativo ? ' · ⚡ pontos ativos' : ''} · ${c.nome}`;
      lista.append(o);
    }
  }
}
$('atualizar').onclick = pintarCanais;
$('fecharTudo').onclick = () => ipcRenderer.send('assistir-fechar');
pintarCanais();
setInterval(pintarCanais, 60000);
