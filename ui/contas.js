// As 4 contas: painel de cada uma (zoom, Eco, mudo, foco), layouts, divisórias, nick/placar e ações vindas do main.js.

for (let i = 1; i <= 4; i++) {
  const pane = document.createElement('div');
  pane.className = 'pane madeira';
  pane.innerHTML = `
    <div class="bar">
      <span class="contorno nome">Conta ${i}</span><span class="aviso-centro" title="A conta está no Centro Pokémon: não está caçando">🏥 NO CENTRO</span><span class="placar" title="Desde que o app abriu: capturas · shinies · abates · desmaios"></span><span class="desemp" title="Quanto esta conta está gastando: CPU em % do PC e memória. Atualiza a cada 5 s."></span>
      <button data-a="cartao" title="Voltar pro card desta conta (📋 Modo Painel)">📋</button>
      <button data-a="grande" title="Deixar esta conta grande">⭐</button>
      <button data-a="hunt" class="btn-hunt" title="🎯 HUNT: onde o pokémon em campo desta conta ganha mais XP por hora">HUNT</button>
      <button data-a="zout" title="Diminuir zoom">−</button>
      <button data-a="zreset" title="Zoom padrão (100%)">100%</button>
      <button data-a="zin" title="Aumentar zoom">+</button>
      <button data-a="eco" title="Modo Economia do jogo: para de desenhar a cena (bem mais leve); o farm continua">🍃</button>
      <button data-a="mute">🔊</button>
      <button data-a="reload">⟳</button>
      <button data-a="max" title="Focar esta conta (Ctrl+${i}); no foco o zoom fica em 100%">⛶</button>
    </div>
    <div class="tela vao"><webview src="${GAME_URL}" partition="persist:conta${i}"
             allowpopups></webview>
      <div class="hunt madeira oculto">
        <div class="hunt-topo"><span class="contorno hunt-titulo">🎯 HUNT</span><span class="hunt-sub"></span>
          <button data-h="atualizar" title="Calcular de novo">⟳</button><button data-h="fechar" title="Fechar">✕</button></div>
        <div class="hunt-corpo"></div>
      </div></div>`;
  grid.appendChild(pane);

  const wv = pane.querySelector('webview');
  const zLabel = pane.querySelector('[data-a="zreset"]');
  // zoom salvo da conta; no foco (⛶ / Ctrl+N) ela fica em 100% e o − / + só valem até sair do foco
  let zoom = Number(localStorage.getItem('zoom' + i)) || 1;
  let zoomFoco = null; // null = sem foco
  const aplicarZoom = () => {
    const z = zoomFoco ?? zoom;
    zLabel.textContent = Math.round(z * 100) + '%';
    try { wv.setZoomFactor(z); } catch {} // antes do dom-ready a webview não aceita; o dom-ready reaplica
  };
  const setZoom = (z) => {
    z = Math.round(Math.min(3, Math.max(0.25, z)) * 100) / 100;
    if (zoomFoco != null) zoomFoco = z;
    else { zoom = z; localStorage.setItem('zoom' + i, zoom); }
    aplicarZoom();
  };
  pane.setFoco = (on) => { zoomFoco = on ? 1 : null; aplicarZoom(); };
  pane.zoomSalvo = () => zoom;
  pane.zoomAtual = () => zoomFoco ?? zoom;
  const botaoMudo = pane.querySelector('[data-a="mute"]');
  const setMudo = (m) => {
    wv.setAudioMuted(m);
    botaoMudo.textContent = m ? '🔇' : '🔊';
    localStorage.setItem('mudo' + i, m ? '1' : '0');
  };
  wv.addEventListener('dom-ready', () => {
    aplicarZoom(); // reaplica a cada carregamento
    setMudo(localStorage.getItem('mudo' + i) === '1');
    aplicarFps();
    lerEco(pane);
  });

  pane.querySelector('.bar').onclick = (e) => {
    const a = e.target.dataset.a;
    if (a === 'zin') setZoom(zoom + 0.1);
    if (a === 'zout') setZoom(zoom - 0.1);
    if (a === 'zreset') setZoom(1);
    if (a === 'grande') setGrande(i);
    if (a === 'eco') setEco(pane, !pane.eco);
    if (a === 'reload') wv.reload();
    if (a === 'hunt') alternarHunt(pane, i);
    if (a === 'mute') setMudo(!wv.isAudioMuted());
    if (a === 'cartao') { pane.classList.remove('ver'); aplicarFps(); pintarCartao(pane); }
    if (a === 'max') focar(pane.classList.contains('max') ? 0 : i);
  };
}

// foco numa conta (⛶ ou Ctrl+1..4): ela ocupa a tela com zoom 100%; i = 0 tira o foco.
// Quem sai do foco volta pro zoom salvo dela.
function focar(i) {
  document.querySelectorAll('.pane').forEach((p, j) => {
    const on = j === i - 1;
    if (p.classList.contains('max') === on) return;
    const trocar = () => {
      p.lugar ??= document.createElement('div');
      if (on) {
        p.lugar.className = 'lugar' + (p.classList.contains('grande') ? ' grande' : '');
        p.before(p.lugar);
      } else p.lugar.remove();
      p.classList.toggle('max', on);
      p.setFoco(on);
      aplicarFps(); // a troca oculta acontece um instante depois: o fps segue o estado novo
    };
    // zoom salvo ≠ 100%: a conta muda de tamanho E de zoom, e o jogo faria dois ajustes seguidos
    // (aparecia cortado por um instante). Oculta só a tela dela até ele terminar.
    if (p.zoomSalvo() !== 1) trocarOculta(p, trocar); else trocar();
  });
  grid.classList.toggle('solo', i > 0);
  aplicarFps();
  if (i) document.querySelectorAll('.pane')[i - 1].querySelector('webview').focus(); // o teclado vai pra conta focada
}
// Oculta a tela, troca, e mostra assim que a largura da página do jogo mudou e parou de mudar (~0,1 s;
// no máximo ~0,6 s). Não dá pra calcular a largura final: o jogo aplica uma escala própria em tela grande.
async function trocarOculta(p, trocar) {
  const wv = p.querySelector('webview');
  const vez = p.troca = (p.troca ?? 0) + 1; // trocas rápidas seguidas: só a última revela
  const largura = () => wv.executeJavaScript('innerWidth').catch(() => null);
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  wv.classList.add('ajustando');
  const antes = await largura();
  trocar();
  let ultima = antes;
  for (let t = 0; t < 20 && p.troca === vez && antes != null; t++) {
    await espera(25);
    const w = await largura();
    if (w == null || (w !== antes && w === ultima)) break; // mudou e ficou igual em duas leituras
    ultima = w;
  }
  await espera(30); // um quadro pro jogo se desenhar no tamanho novo
  if (p.troca === vez) wv.classList.remove('ajustando');
}

// Modo Economia do próprio jogo (preferência 'cfg-economia' do preferencias.mjs dele). Ligado, a cena
// para de ser desenhada e o servidor para de mandar o campo; o farm continua. O jogo aplica a
// preferência ao carregar, então: grava e recarrega a conta.
const ECO_JS = (on) => `location.host === '${GAME_HOST}' && (localStorage.setItem('${LS.economia}', '${on ? 1 : 0}'), true)`;
async function lerEco(pane) {
  const wv = pane.querySelector('webview');
  pane.eco = await wv.executeJavaScript(`localStorage.getItem('${LS.economia}') === '1'`).catch(() => false);
  pane.querySelector('[data-a="eco"]').classList.toggle('ativo', pane.eco);
  const todas = [...document.querySelectorAll('.pane')].every(p => p.eco);
  document.getElementById('ecoTodas').classList.toggle('ativo', todas);
}
async function setEco(pane, on) {
  const wv = pane.querySelector('webview');
  if (await wv.executeJavaScript(ECO_JS(on)).catch(() => false)) wv.reload(); // dom-ready chama lerEco
}
document.getElementById('ecoTodas').onclick = () => {
  const panes = [...document.querySelectorAll('.pane')];
  const ligar = !panes.every(p => p.eco);
  panes.filter(p => !!p.eco !== ligar).forEach(p => setEco(p, ligar));
};

// layouts (salvos entre aberturas)
const LAYOUTS = ['g22', 'l13', 'l14'];
let layout = localStorage.getItem('layout') || 'g22';
const setLayout = (l) => {
  layout = l;
  grid.classList.remove(...LAYOUTS);
  grid.classList.add(l);
  document.querySelectorAll('#layouts button').forEach(b => b.classList.toggle('ativo', b.dataset.l === l));
  localStorage.setItem('layout', l);
};
function setGrande(i) {
  document.querySelectorAll('.pane').forEach((p, j) => { p.classList.toggle('grande', j === i - 1); p.lugar?.classList.toggle('grande', j === i - 1); });
  localStorage.setItem('grande', i);
}
document.getElementById('layouts').onclick = (e) => { if (e.target.dataset.l) setLayout(e.target.dataset.l); };
setLayout(layout);
setGrande(Number(localStorage.getItem('grande')) || 1);

// divisórias arrastáveis; tamanho salvo entre aberturas. No 1+3 a vertical tem posição própria (x3).
const PADRAO = { x: '50%', y: '50%', x3: '65%' };
for (const k in PADRAO) {
  const v = localStorage.getItem(k);
  if (v) grid.style.setProperty('--' + k, v);
}
const chave = (s) => s.id === 'sy' ? 'y' : layout === 'l13' ? 'x3' : 'x';
let drag = null;
document.querySelectorAll('.split').forEach(s => s.onmousedown = () => { drag = chave(s); document.body.classList.add('dragging'); });
window.onmousemove = (e) => {
  if (!drag) return;
  const r = grid.getBoundingClientRect();
  const pct = drag === 'y' ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
  grid.style.setProperty('--' + drag, Math.min(90, Math.max(10, pct * 100)) + '%');
};
window.onmouseup = () => {
  if (!drag) return;
  localStorage.setItem(drag, grid.style.getPropertyValue('--' + drag));
  drag = null;
  document.body.classList.remove('dragging');
};
// duplo clique numa divisória volta ao padrão
document.querySelectorAll('.split').forEach(s => s.ondblclick = () => {
  const k = chave(s);
  grid.style.setProperty('--' + k, PADRAO[k]);
  localStorage.setItem(k, PADRAO[k]);
});

const panes = [...document.querySelectorAll('.pane')];
const nomes = [null, 'Conta 1', 'Conta 2', 'Conta 3', 'Conta 4'];
// nick e placar de cada conta, vindos do main.js
ipcRenderer.on('conta', (_, c) => {
  const pane = panes[c.conta - 1];
  if (!pane) return;
  if (c.nick) nomes[c.conta] = c.nick;
  pane.querySelector('.nome').textContent = nomes[c.conta];
  if ($('lives').classList.contains('aberto')) pintarLives();
  const p = c.placar;
  pane.querySelector('.placar').textContent = `🎯 ${p.capturas}  ✨ ${p.shinies}  ⚔️ ${p.abates}  💀 ${p.desmaios}`;
});
panes.forEach(p => {
  const limpa = () => p.classList.remove('alerta');
  p.querySelector('.bar').addEventListener('click', limpa);
  p.querySelector('webview').addEventListener('focus', limpa);
});

// Ctrl+1..4 (lido no main.js, funciona mesmo com o teclado dentro de uma conta): de novo na mesma conta tira o foco
ipcRenderer.on('foco', (_, n) => focar(panes[n - 1]?.classList.contains('max') ? 0 : n));
// desempenho (medido no main.js a cada 5 s, só com a janela aberta)
const fmtCpu = (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)}%`;
const fmtMem = (mb) => mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`;
ipcRenderer.on('desempenho', (_, d) => {
  $('desempTotal').textContent = `⚙️ ${fmtCpu(d.total.cpu)} · ${fmtMem(d.total.mem)}`;
  panes.forEach((p, j) => {
    const m = d.contas[j + 1];
    p.querySelector('.desemp').textContent = m ? `⚙️ ${fmtCpu(m.cpu)} · ${fmtMem(m.mem)}` : '';
  });
});
// conta no Centro Pokémon (não está caçando): fica vermelha até sair
ipcRenderer.on('centro', (_, { conta, centro }) => panes[conta - 1]?.classList.toggle('centro', centro));
