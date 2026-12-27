// 💎 Preço: escolhe um pokémon de uma conta e mostra por quanto anunciar (a leitura do Mercado e a conta ficam no main.js).
const fmt = (n, c = 0) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: c });
const haQuanto = (t) => { const m = Math.max(0, Date.now() - t) / 6e4; return m < 60 ? `há ${Math.max(1, Math.floor(m))} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} dia(s)`; };
const OPCOES_PRECO = { rapido: ['Vender rápido', 'abaixo da maioria'], bom: ['Preço bom', 'valor e rapidez'], pressa: ['Sem pressa', 'pode demorar'] };
const MOTIVO_PRECO = { nivel: 'O Mercado só aceita este pokémon a partir do nível 50.', nota: 'O Mercado não aceita este pokémon: a nota é baixa demais pra anunciar.' };
let pcPorRotulo = new Map();
let pcUltimo = null;

const rotuloPk = (p) => `${p.nome} · Nv ${fmt(p.level)}${p.potencia ? ` · P${p.potencia}` : ''}${p.shiny ? ' · ✨' : ''} · #${p.id}`;
async function pcCarregarLista() {
  const lista = await ipcRenderer.invoke('preco-pokemons', Number($('pcConta').value));
  pcPorRotulo = new Map(lista.map((p) => [rotuloPk(p), p.id]));
  $('pcLista').innerHTML = lista.map((p) => `<option value="${escHtml(rotuloPk(p))}">`).join('');
  $('pcBusca').placeholder = lista.length ? `escolha um dos ${lista.length} pokémon da conta` : 'a conta não está no jogo';
}
$('btnPreco').onclick = () => {
  if (!alternarPainel('preco')) return;
  const antes = $('pcConta').value || '1'; // os nicks podem ter chegado desde a última vez
  $('pcConta').innerHTML = [1, 2, 3, 4].map((c) => `<option value="${c}">${escHtml(nomes[c])}</option>`).join('');
  $('pcConta').value = antes;
  pcCarregarLista();
};
$('pcConta').onchange = () => { $('pcBusca').value = ''; pcCarregarLista(); };
$('pcBusca').onkeydown = (e) => { if (e.key === 'Enter') $('pcAvaliar').click(); };

const linhaPc = (titulo, sub, p) => `<div class="pc-l vao"><span><b>${escHtml(titulo)}</b><br><span class="mu">${escHtml(sub)}</span></span><span><b>${fmt(p)}</b> <span class="mu">Gemas</span></span></div>`;
function pcPintar(r, opcao = 'bom') {
  const el = $('pcRes');
  if (r.erro) { el.innerHTML = `<p class="erro">Não deu pra ler o Mercado: ${escHtml(r.erro)}.</p>`; return; }
  const a = r.alvo;
  const atributos = [`Nv ${fmt(a.nv)}`, a.nota != null && `nota ${fmt(a.nota, 1)}`, a.pot && `P${a.pot}`, a.sh && 'Shiny', a.z && 'Z-Move', a.aoe && 'AoE'].filter(Boolean).join(', ');
  const base = `${r.poucas ? r.lidas ? 'Poucas vendas parecidas' : 'Nenhuma venda' : `${fmt(r.parecidas)} vendas parecidas`} ${r.corte ? `entre ${fmt(r.lidas)} vendas lidas` : 'nos últimos 30 dias'}`;
  let html = `<p><b>${escHtml(r.especie)}</b> <span class="mu">${escHtml(atributos)} · ${escHtml(base)}</span></p>`;
  if (MOTIVO_PRECO[r.motivo]) html += `<p class="erro">${MOTIVO_PRECO[r.motivo]}</p>`;
  if (r.preco == null) {
    html += r.lidas ? '<p><b>Sem vendas parecidas o bastante pra dar um preço confiável.</b> <span class="mu">Veja abaixo as que existem.</span></p>'
      : `<p><b>Ninguém vendeu esta espécie${a.sh ? ' shiny' : ''} em Gemas nos últimos 30 dias.</b></p>`;
  } else {
    const v = r.opcoes.find((o) => o[0] === opcao)?.[1] ?? r.preco;
    html += `<div class="linha" style="align-items:center"><span class="pc-preco">${fmt(v)} <small>Gemas</small></span><button id="pcCopiar" data-v="${v}">📋 Copiar preço</button></div>`;
    if (r.opcoes.length > 1) html += `<div class="pc-opcoes">${r.opcoes.map(([k, p]) => `<button data-op="${k}" aria-pressed="${k === opcao}"><span>${OPCOES_PRECO[k][0]}</span><b>${fmt(p)}</b><span class="mu">${OPCOES_PRECO[k][1]}</span></button>`).join('')}</div>`;
    const porque = r.poucas ? (r.parecidas > 1 ? `é o meio das ${r.parecidas} vendas mais próximas do seu; comece por ele e baixe se ninguém comprar` : 'é o valor da única venda próxima do seu')
      : `${fmt(r.acima)} de ${fmt(r.parecidas)} parecidos venderam por ${fmt(r.preco)} ou mais (o comum fica entre ${fmt(r.de)} e ${fmt(r.ate)})`;
    const ads = r.semAnuncios ? '. Os anúncios de agora não puderam ser lidos' : r.barato == null ? ', e nenhum parecido está à venda agora'
      : `, e o parecido mais barato à venda agora está por ${fmt(r.barato)}${v < r.barato ? ': o seu aparece antes' : v === r.barato ? ', o mesmo preço' : ': o seu aparece depois'}`;
    html += `<p><b>Por que:</b> <span class="mu">${escHtml(porque + ads)}.</span></p>`;
  }
  html += `<h3 class="contorno">Vendas mais parecidas</h3>${r.vendas.map((x) => linhaPc(x.dif, `vendido ${haQuanto(x.em)}`, x.p)).join('') || '<p class="mu">Nenhuma venda nos últimos 30 dias.</p>'}`;
  html += `<h3 class="contorno">Parecidos à venda agora</h3>${r.anuncios.map((x) => linhaPc(x.dif, `de ${x.vendedor || 'outro jogador'}`, x.p)).join('') || `<p class="mu">${r.semAnuncios ? 'Não deu pra ler os anúncios agora.' : 'Nenhum parecido à venda agora.'}</p>`}`;
  el.innerHTML = html;
}
$('pcRes').onclick = async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.op) return pcPintar(pcUltimo, b.dataset.op);
  if (b.id === 'pcCopiar') {
    await navigator.clipboard.writeText(b.dataset.v).catch(() => {});
    b.textContent = '✔ Copiado';
  }
};
$('pcAvaliar').onclick = async () => {
  const id = pcPorRotulo.get($('pcBusca').value);
  if (id == null) { $('pcRes').innerHTML = '<p class="erro">Escolha um pokémon da lista (digite o nome e clique na sugestão).</p>'; return; }
  $('pcAvaliar').disabled = true;
  $('pcRes').innerHTML = '<p class="mu">⟳ Lendo as vendas no Mercado… (leva uns segundos: um pedido por vez, pra não pesar no jogo)</p>';
  pcUltimo = await ipcRenderer.invoke('preco-avaliar', { conta: Number($('pcConta').value), id }).catch((err) => ({ erro: err.message }));
  $('pcAvaliar').disabled = false;
  pcPintar(pcUltimo);
};
