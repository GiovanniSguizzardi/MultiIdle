// 📋 Modo Painel: no lugar da tela do jogo, um card por conta (onde está, treinador, equipe com HP, bolas, HUNT,
// último alerta). As contas em card caem pra 1 fps (ver fpsDaConta): fica leve como na bandeja, mas dá pra ver tudo.
// O resumo vem do main.js (estado.js > resumir), no máximo a cada 2 s.

const pctTexto = (v) => `${Math.floor(v)}%`;
const barra = (pct, classe = '') => `<span class="ct-barra ${classe}"><i style="width:${Math.max(0, Math.min(100, pct)).toFixed(1)}%"></i></span>`;
const corHp = (pct) => (pct > 50 ? 'hp-ok' : pct > 20 ? 'hp-medio' : 'hp-baixo');

function huntDoCartao(pane) {
  const h = pane.hunt;
  const d = h?.dados;
  if (h?.calculando && !d) return '<span class="ct-dim"><span class="hunt-giro">⟳</span> calculando a melhor hunt…</span>';
  if (!d) return `<button data-c="hunt">🎯 Ver a melhor hunt</button>${h?.erro ? ` <span class="ct-erro">${escHtml(h.erro)}</span>` : ''}`;
  const atual = d.linhas.find((l) => l.slug === d.huntAtual);
  const melhor = d.linhas.find((l) => l.liberada && !l.inviavel); // já vem em ordem de XP/h do pokémon
  const agora = atual ? `<b>${xpCurto(atual.xpPokemonH)} XP/h</b> aqui` : 'fora de hunt';
  const melhorTxt = !melhor ? '' : melhor === atual ? ' · <span class="ct-verde">✓ na melhor hunt</span>'
    : ` · melhor: <b>${escHtml(melhor.nome)}</b> ${xpCurto(melhor.xpPokemonH)} XP/h ${botaoIr(melhor, d, '▶ Ir')}`;
  return `🎯 ${agora}${melhorTxt}${h.erro ? `<div class="ct-erro">${escHtml(h.erro)}</div>` : ''}`;
}

function pintarCartao(pane) {
  if (!pane?.cartao || !grid.classList.contains('painel')) return;
  const r = pane.resumo;
  const estado = pane.bloqueio ? '<div class="ct-aviso">⏸️ Conta pausada: veja o aviso na tela dela (👁 Ver o jogo)</div>'
    : !r ? '<div class="ct-aviso ct-dim">⏳ Carregando ou fora do jogo</div>' : '';
  const ultimo = pane.ultimoAlerta ? `<div class="ct-alerta">🔔 ${escHtml(pane.ultimoAlerta.hora)} · ${escHtml(pane.ultimoAlerta.texto)}</div>` : '';
  pane.cartao.innerHTML = `
    <div class="ct-topo">
      <span class="ct-local ${r?.cacando ? 'cacando' : ''}">${r ? `${r.icone} ${escHtml(r.local)}` : '—'}</span>
      <button data-c="ver" title="Mostrar a tela do jogo desta conta (o 📋 na barra dela volta pro card)">👁 Ver o jogo</button>
    </div>
    ${estado}
    ${r ? `
    <div class="ct-treinador">
      <span>Treinador <b>Nv ${r.level}</b></span>${barra(r.xpPct, 'xp')}<span class="ct-dim">${pctTexto(r.xpPct)}</span>
      <span title="Ouro">💰 ${r.gold.toLocaleString('pt-BR')}</span>
      <span class="${r.bolas < LIMITES.bolas ? 'ct-pouco' : ''}" title="Pokébolas (todas)">⚪ ${r.bolas.toLocaleString('pt-BR')}</span>
    </div>
    <div class="ct-equipe">${r.equipe.map((p) => `
      <div class="ct-pk ${p.ativo ? 'ativo' : ''}">
        <span class="ct-pk-nome">${p.shiny ? '✨' : ''}${escHtml(p.nome)} <small>Nv ${p.level}</small>${p.ativo ? ' <small class="ct-verde">em campo</small>' : ''}</span>
        ${barra(p.hpPct, corHp(p.hpPct))}<small class="ct-dim">${pctTexto(p.hpPct)} HP</small>
        ${p.ativo ? `${barra(p.xpPct, 'xp')}<small class="ct-dim">${pctTexto(p.xpPct)} XP</small>` : ''}
      </div>`).join('') || '<div class="ct-dim">Equipe vazia</div>'}
    </div>
    <div class="ct-hunt">${huntDoCartao(pane)}</div>` : ''}
    ${ultimo}`;
}

panes.forEach((pane, j) => {
  const i = j + 1;
  pane.cartao = document.createElement('div');
  pane.cartao.className = 'cartao';
  pane.querySelector('.tela').append(pane.cartao);
  pane.cartao.onclick = (e) => {
    const b = e.target.closest('[data-c], [data-ir]');
    if (!b) return;
    if (b.dataset.ir) return irPraHunt(pane, i, b);
    if (b.dataset.c === 'hunt') return alternarHunt(pane, i);
    if (b.dataset.c === 'ver') { pane.classList.add('ver'); aplicarFps(); }
  };
});
ipcRenderer.on('resumo', (_, { conta, r, bloqueio }) => {
  const pane = panes[conta - 1];
  if (!pane) return;
  pane.resumo = r;
  pane.bloqueio = bloqueio;
  pintarCartao(pane);
});

// Com o painel ligado, o HUNT das contas caçando se recalcula sozinho a cada 5 min (a conta roda na página do jogo, ~0,1 s)
let huntPainelTimer = null;
const calcularHuntsDoPainel = () => panes.forEach((p, j) => { if (p.resumo?.cacando) calcularHunt(p, j + 1); });
function setModoPainel(on) {
  grid.classList.toggle('painel', on);
  $('btnPainel').classList.toggle('ativo', on);
  try { localStorage.setItem('modoPainel', on ? '1' : '0'); } catch {}
  if (!on) panes.forEach((p) => p.classList.remove('ver'));
  aplicarFps();
  panes.forEach(pintarCartao);
  clearInterval(huntPainelTimer);
  if (on) { setTimeout(calcularHuntsDoPainel, 3000); huntPainelTimer = setInterval(calcularHuntsDoPainel, 5 * 60 * 1000); }
}
$('btnPainel').onclick = () => setModoPainel(!grid.classList.contains('painel'));
setModoPainel(localStorage.getItem('modoPainel') === '1');
