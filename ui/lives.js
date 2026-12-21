// 📺 Lives parceiras da Twitch (bloco 'twitch' do estado de cada conta, vindo do main.js).

// Mesmo desenho da tela da Twitch do PokeIdle. Clicar abre a live no navegador da pessoa: quem assiste é ela.
const GLIFO_TWITCH = `<svg class="tw-glifo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z"/></svg>`;
const GLIFO_ESPECTADOR = `<svg class="tw-espect-ico" viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" d="M10 2.5a3.8 3.8 0 1 1 0 7.6 3.8 3.8 0 0 1 0-7.6zM3 17c0-3.2 3.1-5.1 7-5.1s7 1.9 7 5.1v.8H3z"/></svg>`;
const pctTxt = (v) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const twitchDe = {}; // conta -> bloco twitch do jogo (null = fora do jogo)
// Desde 04/11/2026 o bônus não é mais automático pelo chat: são HORAS resgatadas com os pontos do canal.
// O bloco traz { vinculado, login, pct, bonus: { xp|captura|shiny: fim }, oficiais: [{ login, nome, aoVivo, espectadores, ativo }] }.
const TIPOS_BONUS = [['xp', 'XP'], ['captura', 'Captura'], ['shiny', 'Lure']];
const vinculada = (tw) => !!(tw && (tw.vinculado ?? !!tw.login));
const bonusAtivos = (tw) => TIPOS_BONUS.map(([tp, nome]) => ({ nome, ate: Number(tw?.bonus?.[tp]) || 0 })).filter((b) => b.ate > Date.now());
const tempoRestante = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m}min`; };

function dadosLives() {
  const base = Object.values(twitchDe).find((tw) => tw); // os canais oficiais são os mesmos pra todas as contas
  if (!base) return null;
  const canais = (base.oficiais ?? []).map((o) => ({ ...o, aoVivo: !!o.aoVivo, espectadores: Number(o.espectadores) || 0 }));
  canais.sort((a, b) => Number(b.aoVivo) - Number(a.aoVivo) || b.espectadores - a.espectadores);
  // contas vinculadas sem nenhum bônus rodando: são elas que o ponto vermelho chama pra live
  const semBonus = Object.entries(twitchDe).filter(([, tw]) => vinculada(tw) && !bonusAtivos(tw).length).map(([c]) => Number(c));
  return { canais, semBonus };
}

function linhaCanal(c, semBonus) {
  const chama = c.aoVivo && c.ativo && semBonus.length > 0;
  const selo = c.ativo
    ? `<span class="tw-canal-bonus" title="O streamer ativou as recompensas: resgate as horas de bônus com os pontos do canal"><i class="tw-bonus-brilho" aria-hidden="true"></i>⚡ <b>Pontos ativos</b></span>`
    : '<span class="tw-canal-falta">em breve</span>';
  const classes = ['tw-canal', c.aoVivo && 'ao-vivo', c.ativo && 'com-bonus', chama && 'tw-falta-eu'].filter(Boolean).join(' ');
  const dica = `Abrir twitch.tv/${c.login} no navegador${chama ? ` · sem bônus rodando: ${semBonus.map((i) => nomes[i]).join(', ')}` : ''}`;
  return `<button type="button" class="${classes}" data-canal="${escHtml(c.login)}" title="${escHtml(dica)}">
    ${chama ? '<i class="tw-ponto" aria-hidden="true"></i>' : ''}${GLIFO_TWITCH}
    <span class="tw-canal-nome">${escHtml(c.nome || c.login)}</span>${selo}
    ${c.aoVivo ? `<span class="tw-canal-espect" title="${(c.espectadores).toLocaleString('pt-BR')} espectadores">${GLIFO_ESPECTADOR}${c.espectadores.toLocaleString('pt-BR')}</span>` : ''}
    <span class="tw-canal-selo">${c.aoVivo ? '<i class="tw-verde" aria-hidden="true"></i>Ao vivo' : 'Offline'}</span>
  </button>`;
}

function pintarLives() {
  const d = dadosLives();
  const noAr = d ? d.canais.filter((c) => c.aoVivo && c.ativo).length : 0;
  // o bônus de cada conta, no alto do painel
  $('lvContas').innerHTML = [1, 2, 3, 4].map((i) => {
    const tw = twitchDe[i];
    const ativos = bonusAtivos(tw);
    const [classe, texto] = !tw ? ['apagado', 'fora do jogo']
      : !vinculada(tw) ? ['apagado', 'Twitch não vinculada (vincule no PokeIdle)']
      : ativos.length ? ['ok', `⚡ +${pctTxt(tw.pct)}% · ${ativos.map((b) => `${b.nome} ${tempoRestante(b.ate - Date.now())}`).join(' · ')}`]
      : noAr ? ['vivo', 'sem bônus · live no ar, resgate lá']
      : ['apagado', 'sem bônus · nenhuma live no ar'];
    return `<div><span>${escHtml(nomes[i])}</span><span class="${classe}">${escHtml(texto)}</span></div>`;
  }).join('');
  if (!d) {
    $('lvLista').innerHTML = '<div class="tw-ninguem">Entre no jogo com alguma conta pra ver as lives oficiais.</div>';
    $('lvTodas').classList.add('oculto');
    $('livesPonto').classList.add('oculto');
    return;
  }
  const aoVivo = d.canais.filter((c) => c.aoVivo);
  $('lvTodas').classList.toggle('oculto', !aoVivo.length);
  $('lvTodas').textContent = `▶ Abrir todas as lives ao vivo (${aoVivo.length})`;
  $('lvTodas').dataset.canais = aoVivo.map((c) => c.login).join(',');
  const offline = d.canais.filter((c) => !c.aoVivo);
  const offlineAberto = $('lvOffline')?.open ?? false;
  $('lvLista').innerHTML = `<div class="tw-canais">
    ${aoVivo.map((c) => linhaCanal(c, d.semBonus)).join('') || '<div class="tw-ninguem">Nenhuma live oficial no ar agora.</div>'}
    ${offline.length ? `<details id="lvOffline"${offlineAberto ? ' open' : ''}><summary>Offline (${offline.length}) ▾</summary>
      <div class="tw-canais">${offline.map((c) => linhaCanal(c, d.semBonus)).join('')}</div></details>` : ''}
  </div>`;
  // ponto vermelho no botão: live com pontos ativos no ar e alguma conta vinculada sem bônus rodando
  $('livesPonto').classList.toggle('oculto', !$('lvLista').querySelector('.tw-falta-eu'));
}
// o tempo dos bônus anda sozinho (e um bônus que acaba muda o ponto vermelho): repinta a cada 30 s
setInterval(pintarLives, 30000);

$('lvLista').onclick = (e) => {
  const linha = e.target.closest('[data-canal]');
  if (linha) ipcRenderer.send('abrir-live', linha.dataset.canal);
};
$('lvAssistir').onclick = () => ipcRenderer.send('assistir-abrir');
$('lvTodas').onclick = () => ipcRenderer.send('abrir-lives', $('lvTodas').dataset.canais.split(',').filter(Boolean));
$('btnLives').onclick = () => {
  if (!$('lives').classList.toggle('aberto')) return;
  $('precos').classList.remove('aberto');
  $('migrar').classList.remove('aberto');
  pintarLives();
};
ipcRenderer.on('twitch', (_, { conta, twitch }) => { twitchDe[conta] = twitch; pintarLives(); });
ipcRenderer.invoke('twitch-estado').then((todos) => { Object.assign(twitchDe, todos); pintarLives(); });
