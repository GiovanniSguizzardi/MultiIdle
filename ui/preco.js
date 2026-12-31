// 💎 Preço: 🏷️ Vender = por quanto anunciar um pokémon seu; 🛒 Comprar = se o preço de um anúncio que a conta viu no
// Mercado está no valor real. A leitura do Mercado e a conta ficam no main.js / precificador.js.
const fmt = (n, c = 0) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: c });
const haQuanto = (t) => { const m = Math.max(0, Date.now() - t) / 6e4; return m < 60 ? `há ${Math.max(1, Math.floor(m))} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} dia(s)`; };
const OPCOES_PRECO = { rapido: ['Vender rápido', 'abaixo da maioria'], bom: ['Preço bom', 'valor e rapidez'], pressa: ['Sem pressa', 'pode demorar'] };
const MOTIVO_PRECO = { nivel: 'O Mercado só aceita este pokémon a partir do nível 50.', nota: 'O Mercado não aceita este pokémon: a nota é baixa demais pra anunciar.' };
const VEREDITO = { barato: '🟢 Abaixo do comum', justo: '🟡 Preço justo', caro: '🔴 Caro' };
const NOME_MOEDA = { orb: 'Gemas', gold: 'Coins' };
let pcPorRotulo = new Map(); // rótulo da lista -> id do pokémon (vender) ou chave do anúncio (comprar)
let pcUltimo = null;
let pcMoeda = localStorage.getItem('pcMoeda') === 'gold' ? 'gold' : 'orb';
let pcModo = localStorage.getItem('pcModo') === 'comprar' ? 'comprar' : 'vender';

const marcar = (caixa, chave, valor) => { for (const b of $(caixa).querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset[chave] === valor); };
function pintarModo() {
  marcar('pcModos', 'modo', pcModo);
  marcar('pcMoedas', 'moeda', pcMoeda);
  $('pcMoedas').classList.toggle('oculto', pcModo === 'comprar'); // no anúncio, a moeda é a dele
}
pintarModo();
$('pcModos').onclick = (e) => {
  const b = e.target.closest('button[data-modo]');
  if (!b || b.dataset.modo === pcModo) return;
  pcModo = b.dataset.modo;
  localStorage.setItem('pcModo', pcModo);
  pintarModo();
  $('pcBusca').value = '';
  $('pcRes').innerHTML = '';
  pcCarregarLista();
};
$('pcMoedas').onclick = (e) => {
  const b = e.target.closest('button[data-moeda]');
  if (!b || b.dataset.moeda === pcMoeda) return;
  pcMoeda = b.dataset.moeda;
  localStorage.setItem('pcMoeda', pcMoeda);
  pintarModo();
  if (pcPorRotulo.has($('pcBusca').value) && !$('pcAvaliar').disabled) $('pcAvaliar').click(); // já tinha um escolhido: avalia de novo na moeda nova
};

const atributosPk = (p) => `${p.nome} · Nv ${fmt(p.level)}${p.potencia ? ` · P${p.potencia}` : ''}${p.shiny ? ' · ✨' : ''}`;
const rotuloPk = (p) => `${atributosPk(p)} · #${p.id}`;
const rotuloAnuncio = (a) => `${atributosPk(a)} · ${fmt(a.preco)} ${NOME_MOEDA[a.moeda]}${a.vendedor ? ` · de ${a.vendedor}` : ''}`;
async function pcCarregarLista() {
  const conta = Number($('pcConta').value);
  if (pcModo === 'comprar') {
    const lista = await ipcRenderer.invoke('preco-vistos', conta);
    pcPorRotulo = new Map(lista.map((a) => [rotuloAnuncio(a), a.chave]));
    $('pcBusca').placeholder = lista.length ? `escolha um dos ${lista.length} anúncios que você viu nesta conta` : 'abra o Mercado do jogo nesta conta e veja os pokémon à venda';
  } else {
    const lista = await ipcRenderer.invoke('preco-pokemons', conta);
    pcPorRotulo = new Map(lista.map((p) => [rotuloPk(p), p.id]));
    $('pcBusca').placeholder = lista.length ? `escolha um dos ${lista.length} pokémon da conta` : 'a conta não está no jogo';
  }
  $('pcLista').innerHTML = [...pcPorRotulo.keys()].map((r) => `<option value="${escHtml(r)}">`).join('');
}
$('btnPreco').onclick = () => {
  if (!alternarPainel('preco')) return;
  const antes = $('pcConta').value || '1'; // os nicks podem ter chegado desde a última vez
  $('pcConta').innerHTML = [1, 2, 3, 4].map((c) => `<option value="${c}">${escHtml(nomes[c])}</option>`).join('');
  $('pcConta').value = antes;
  pcCarregarLista();
};
$('pcConta').onchange = () => { $('pcBusca').value = ''; pcCarregarLista(); };
$('pcBusca').onfocus = () => { if (pcModo === 'comprar') pcCarregarLista(); }; // anúncios novos que a pessoa viu no jogo
$('pcBusca').onkeydown = (e) => { if (e.key === 'Enter') $('pcAvaliar').click(); };

const linhaPc = (titulo, sub, p, moeda) => `<div class="pc-l vao"><span><b>${escHtml(titulo)}</b><br><span class="mu">${escHtml(sub)}</span></span><span><b>${fmt(p)}</b> <span class="mu">${moeda}</span></span></div>`;
const pct = (d) => `${fmt(Math.abs(d) * 100)}%`;
function pcPintar(r, opcao = 'bom') {
  const el = $('pcRes');
  if (r.erro) { el.innerHTML = `<p class="erro">Não deu pra ler o Mercado: ${escHtml(r.erro)}.</p>`; return; }
  const a = r.alvo;
  const c = r.compra;
  const moeda = NOME_MOEDA[r.moeda] ?? 'Gemas';
  const chips = [`Nv ${fmt(a.nv)}`, a.nota != null && `Nota ${fmt(a.nota, 1)}`, a.pot && `P${a.pot}`, a.sh && '✨ Shiny', a.z && 'Z-Move', a.aoe && 'AoE'].filter(Boolean);
  const base = `${r.poucas ? r.lidas ? 'Poucas vendas parecidas' : 'Nenhuma venda' : `${fmt(r.parecidas)} vendas parecidas`} ${r.corte ? `entre ${fmt(r.lidas)} vendas lidas` : 'nos últimos 30 dias'}, em ${moeda}`;
  const partes = [];
  partes.push(`<div class="pc-bloco vao"><div class="pc-nome">${escHtml(r.especie)}</div><div class="pc-chips">${chips.map((x) => `<span>${escHtml(x)}</span>`).join('')}</div><p class="mu">${escHtml(base)}</p></div>`);
  if (MOTIVO_PRECO[r.motivo]) partes.push(`<p class="erro">${MOTIVO_PRECO[r.motivo]}</p>`);
  if (c) {
    // 🛒 o preço pedido no anúncio, com o veredito do lado
    const selo = c.k ? `<div class="pc-selo">${VEREDITO[c.k]}<small>${Math.abs(c.dif) < 0.005 ? 'igual ao preço justo' : `${pct(c.dif)} ${c.dif > 0 ? 'acima' : 'abaixo'} do preço justo`}</small></div>` : '';
    partes.push(`<div class="pc-bloco vao pc-destaque${c.k ? ` pc-v-${c.k}` : ''}"><div><div class="pc-rot">Pedindo${c.vendedor ? ` · ${escHtml(c.vendedor)}` : ''}</div><div class="pc-preco">${fmt(c.preco)} <small>${moeda}</small></div></div>${selo}</div>`);
  }
  if (r.preco == null) {
    partes.push(r.lidas ? '<p><b>Sem vendas parecidas o bastante pra dar um preço confiável.</b><br><span class="mu">Veja abaixo as que existem.</span></p>'
      : `<p><b>Ninguém vendeu esta espécie${a.sh ? ' shiny' : ''} em ${moeda} nos últimos 30 dias.</b></p>`);
  } else if (c) {
    const porque = r.poucas ? `Poucas vendas parecidas: o preço justo de ${fmt(r.preco)} é o meio das ${r.parecidas} mais próximas. Use como referência, não como certeza.`
      : `O preço justo é ${fmt(r.preco)}: ${fmt(r.acima)} de ${fmt(r.parecidas)} parecidos venderam por ele ou mais. O comum fica entre ${fmt(r.de)} e ${fmt(r.ate)}.`;
    const ads = r.semAnuncios ? 'Os outros anúncios de agora não puderam ser lidos.' : c.maisBarato ? `Tem um parecido mais barato à venda agora: ${fmt(r.barato)}.` : 'Nenhum parecido mais barato à venda agora.';
    partes.push(`<div class="pc-bloco vao"><h3 class="contorno">Por que</h3><p class="mu">${escHtml(porque)}</p><p class="mu">${escHtml(ads)}</p></div>`);
  } else {
    const v = r.opcoes.find((o) => o[0] === opcao)?.[1] ?? r.preco;
    partes.push(`<div class="pc-bloco vao pc-destaque"><div><div class="pc-rot">Anuncie por</div><div class="pc-preco">${fmt(v)} <small>${moeda}</small></div></div><button id="pcCopiar" data-v="${v}">📋 Copiar preço</button></div>`);
    if (r.opcoes.length > 1) partes.push(`<div class="pc-opcoes">${r.opcoes.map(([k, p]) => `<button data-op="${k}" aria-pressed="${k === opcao}"><span>${OPCOES_PRECO[k][0]}</span><b>${fmt(p)}</b><span class="mu">${OPCOES_PRECO[k][1]}</span></button>`).join('')}</div>`);
    const porque = r.poucas ? (r.parecidas > 1 ? `É o meio das ${r.parecidas} vendas mais próximas do seu: comece por ele e baixe se ninguém comprar.` : 'É o valor da única venda próxima do seu.')
      : `${fmt(r.acima)} de ${fmt(r.parecidas)} parecidos venderam por ${fmt(r.preco)} ou mais. O comum fica entre ${fmt(r.de)} e ${fmt(r.ate)}.`;
    const ads = r.semAnuncios ? 'Os anúncios de agora não puderam ser lidos.' : r.barato == null ? 'Nenhum parecido está à venda agora.'
      : `O parecido mais barato à venda agora está por ${fmt(r.barato)}${v < r.barato ? ': o seu aparece antes.' : v === r.barato ? ', o mesmo preço.' : ': o seu aparece depois.'}`;
    partes.push(`<div class="pc-bloco vao"><h3 class="contorno">Por que esse preço</h3><p class="mu">${escHtml(porque)}</p><p class="mu">${escHtml(ads)}</p></div>`);
  }
  const quem = c ? 'deste' : 'do seu';
  partes.push(`<div><h3 class="contorno">Vendas mais parecidas</h3><div class="pc-lista">${r.vendas.map((x) => linhaPc(c ? x.dif.replace('Igual ao seu', 'Igual a este') : x.dif, `vendido ${haQuanto(x.em)}`, x.p, moeda)).join('') || '<p class="mu">Nenhuma venda nos últimos 30 dias.</p>'}</div></div>`);
  partes.push(`<div><h3 class="contorno">${c ? 'Outros parecidos à venda agora' : 'Parecidos à venda agora'}</h3><div class="pc-lista">${r.anuncios.map((x) => linhaPc(c ? x.dif.replace('Igual ao seu', 'Igual a este') : x.dif, `de ${x.vendedor || 'outro jogador'}`, x.p, moeda)).join('') || `<p class="mu">${r.semAnuncios ? 'Não deu pra ler os anúncios agora.' : `Nenhum parecido ${quem} à venda agora.`}</p>`}</div></div>`);
  el.innerHTML = partes.join('');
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
  const comprar = pcModo === 'comprar';
  if (id == null) { $('pcRes').innerHTML = `<p class="erro">Escolha ${comprar ? 'um anúncio' : 'um pokémon'} da lista (digite o nome e clique na sugestão).</p>`; return; }
  $('pcAvaliar').disabled = true;
  $('pcRes').innerHTML = `<p class="mu">⟳ Lendo as vendas${comprar ? '' : ` em ${NOME_MOEDA[pcMoeda]}`} no Mercado… (leva uns segundos: um pedido por vez, pra não pesar no jogo)</p>`;
  const conta = Number($('pcConta').value);
  pcUltimo = await (comprar ? ipcRenderer.invoke('preco-avaliar-anuncio', { conta, chave: id }) : ipcRenderer.invoke('preco-avaliar', { conta, id, moeda: pcMoeda }))
    .catch((err) => ({ erro: err.message }));
  $('pcAvaliar').disabled = false;
  pcPintar(pcUltimo);
};
