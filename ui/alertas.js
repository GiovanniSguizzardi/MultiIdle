// Alertas: quais tipos ficam ligados, histórico do 🔔, sons e o aviso de cada evento.

const ligados = {
  ...Object.fromEntries(Object.keys(TIPOS).map(k => [k, k !== 'fugiu'])), // "fugiu" vem desligado: é muito frequente
  ...JSON.parse(localStorage.getItem('alertasLigados') ?? '{}'), // tipo novo que não estava salvo pega o padrão
};
const enviarPrefs = () => ipcRenderer.send('prefs', { ligados });
$('tipos').innerHTML = Object.entries(TIPOS).map(([k, nome]) => `<span>${nome}</span>
    <input type="checkbox" data-k="${k}" ${ligados[k] ? 'checked' : ''} title="Alertar no PC (e no painel do celular)">`).join('');
$('tipos').onchange = (e) => {
  ligados[e.target.dataset.k] = e.target.checked;
  localStorage.setItem('alertasLigados', JSON.stringify(ligados));
  enviarPrefs();
};

let naoLidos = 0;
$('sino').onclick = () => {
  $('painel').classList.toggle('aberto');
  naoLidos = 0;
  $('naoLidos').textContent = '';
};
$('limpar').onclick = () => { $('log').innerHTML = ''; };

// sons sintetizados (sem arquivo de áudio). VOLUME é o botão de ajuste.
// nota: [frequência Hz, início s, duração s, forma da onda]
const VOLUME = 0.25;
const SONS = {
  // arpejo "brilhante"
  shiny: [1319, 1568, 2093, 2637, 3136].map((f, n) => [f, n * 0.08, 0.6, 'triangle']),
  // "ding-ding-ding" subindo: preço bom no Mercado
  preco: [[1760, 0, 0.18, 'sine'], [2349, 0.12, 0.25, 'sine'], [2793, 0.24, 0.45, 'sine']],
  // caixa registradora: "ka-" "ching" (dois toques curtos e um sino)
  venda: [[1047, 0, 0.08, 'square'], [1568, 0.07, 0.09, 'square'], [2093, 0.17, 0.8, 'triangle'], [2637, 0.17, 0.8, 'triangle'], [3520, 0.2, 0.5, 'sine']],
};
let audio;
function tocar(som, vezes = 1, intervalo = 0.7) {
  audio ??= new AudioContext();
  const t0 = audio.currentTime;
  for (let v = 0; v < vezes; v++) {
    for (const [freq, ini, dur, onda] of SONS[som]) {
      const t = t0 + v * intervalo + ini;
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = onda;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(onda === 'square' ? VOLUME * 0.4 : VOLUME, t + 0.015); // quadrada soa mais alta
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }
}
for (const [id, chave] of [['somShiny', 'somShiny'], ['somVenda', 'somVenda'], ['somPreco', 'somPreco']]) {
  $(id).checked = localStorage.getItem(chave) !== '0';
  $(id).onchange = (e) => localStorage.setItem(chave, e.target.checked ? '1' : '0');
}
$('testarSom').onclick = (e) => { e.preventDefault(); tocar('shiny', 2); };
$('testarVenda').onclick = (e) => { e.preventDefault(); tocar('venda', 2, 1.1); };
$('testarPreco').onclick = (e) => { e.preventDefault(); tocar('preco', 2, 0.9); };

ipcRenderer.on('alerta', (_, a) => {
  if (!ligados[a.tipo]) return;
  if ($('somShiny').checked && a.tipo === 'shinyCap') tocar('shiny', 2); // capturado: toca duas vezes
  if ($('somShiny').checked && a.tipo === 'shinyVisto') tocar('shiny');
  if ($('somVenda').checked && a.tipo === 'vendido') tocar('venda', 2, 1.1);
  if ($('somPreco').checked && a.tipo === 'preco') tocar('preco', 2, 0.9);
  const linha = `${nomes[a.conta]} · ${TIPOS[a.tipo]}${a.texto ? ': ' + a.texto : ''}`;
  const hora = new Date(a.em).toLocaleTimeString();
  const div = document.createElement('div');
  div.innerHTML = `<time>${hora}</time>`;
  div.append(linha); // texto vem do servidor do jogo: append (não innerHTML) pra não injetar HTML
  $('log').prepend(div);
  while ($('log').children.length > 200) $('log').lastChild.remove();
  $('ultimo').textContent = `${hora} — ${linha}`;
  if (!$('painel').classList.contains('aberto')) $('naoLidos').textContent = `(${++naoLidos})`;
  const pAlerta = panes[a.conta - 1];
  if (pAlerta) { pAlerta.classList.remove('alerta'); void pAlerta.offsetWidth; pAlerta.classList.add('alerta'); } // reinicia o pisca
  // notificação do Windows só pra Pokémon desmaiado; o resto fica no histórico, no som e no celular
  if (a.tipo === 'desmaiou') new Notification(`MultiIdle — ${nomes[a.conta]}`, { body: `${TIPOS[a.tipo]}${a.texto ? ': ' + a.texto : ''}` });
});
