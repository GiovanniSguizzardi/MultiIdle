// 🤖 Automação: as decisões (o que comprar, que ovo chocar, se vale trocar de hunt). Não fala com o jogo: quem manda as
// mensagens e confere se o jogo aceitou é o main.js. Tudo começa desligado. Só gasta OURO (nunca diamante).
// Ideias da reposição e da chocadeira vindas do Z Deck (github.com/dgomes04/z-deck, MIT, (c) 2026 dgomes04);
// o código aqui é escrito do zero, pelo estado que o MultiIdle já lê do WebSocket.

const PADRAO = {
  repor: {
    guardar: 100000, // ouro que nunca é gasto
    bola: { on: false, min: 500, max: 3000 },
    pocao: { on: false, min: 50, max: 300 },
    revive: { on: false, min: 10, max: 50 },
  },
  ovos: false,
  hunt: { contas: { 1: false, 2: false, 3: false, 4: false }, objetivo: 'xpPokemonH' },
};
const OBJETIVOS = ['xpPokemonH', 'xpTreinadorH'];
const MAX_COMPRA = 9999; // o mesmo limite do botão Comprar do jogo
// ovos do jogo (shared/chocadeira.mjs): o raro primeiro
const OVOS = [['shiny', 70094, 'Shiny Egg'], ['p4', 70093, 'Mystery Egg P4'], ['p3', 70092, 'Mystery Egg P3'], ['p2', 70091, 'Mystery Egg P2']];
const GANHO_MIN_HUNT = 0.1; // só troca de hunt se a melhor render 10% a mais que a atual

// o que veio da tela (ou do ajustes.json) vira uma configuração válida: número fora da faixa vira o padrão
function normalizar(c) {
  const n = (v, pad, max = 1e12) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Math.min(max, Math.floor(Number(v))) : pad);
  const r = c?.repor ?? {};
  const out = { repor: { guardar: n(r.guardar, PADRAO.repor.guardar) }, ovos: c?.ovos === true, hunt: { contas: {}, objetivo: PADRAO.hunt.objetivo } };
  for (const tipo of ['bola', 'pocao', 'revive']) {
    const p = PADRAO.repor[tipo];
    const min = n(r[tipo]?.min, p.min, MAX_COMPRA);
    out.repor[tipo] = { on: r[tipo]?.on === true, min, max: Math.max(min + 1, n(r[tipo]?.max, p.max, MAX_COMPRA)) };
  }
  for (const k of [1, 2, 3, 4]) out.hunt.contas[k] = c?.hunt?.contas?.[k] === true;
  if (OBJETIVOS.includes(c?.hunt?.objetivo)) out.hunt.objetivo = c.hunt.objetivo;
  return out;
}

// Compras de reposição pra uma conta. Só o que a automação do PRÓPRIO jogo usa: as bolas marcadas no auto-bola
// (com ele ligado), as poções/revives marcados na poção/revive automática. Ordem: revive, poção, bola (sem revive o
// farm para). Volta { compras: [{kind, id, qty, nome, custo}], semOuro: [nomes] }.
// precos: { bolas: {id: {nome, preco}}, itens: {id: {nome, preco}} } (preço em ouro; 0/ausente = não vende por ouro)
function compras(eu, precos, repor) {
  const a = eu?.automation ?? {};
  const usaBola = !!(a.autoBall || a.autoBallSemParar || a.autoBallAteCapturar);
  const tipos = [
    ['revive', a.autoRevive ? a.reviveIds : [], 'item', precos.itens, eu?.items],
    ['pocao', a.autoPotion ? a.potionIds : [], 'item', precos.itens, eu?.items],
    ['bola', usaBola ? a.ballIds : [], 'ball', precos.bolas, eu?.balls],
  ];
  let ouro = Math.floor(Number(eu?.gold) || 0) - repor.guardar;
  const out = { compras: [], semOuro: [] };
  for (const [tipo, ids, kind, tabela, estoque] of tipos) {
    const c = repor[tipo];
    if (!c.on) continue;
    for (const id of Array.isArray(ids) ? ids : []) {
      const p = tabela?.[id];
      if (!(p?.preco > 0)) continue;
      const tem = Number(estoque?.[id]) || 0;
      if (tem > c.min) continue;
      const falta = Math.min(MAX_COMPRA, c.max - tem);
      const qty = Math.min(falta, Math.floor(Math.max(0, ouro) / p.preco));
      // ainda tem um pouco: só compra um lote de verdade (não gasta o ouro em compras picadas)
      if (qty <= 0 || (tem > 0 && qty < Math.ceil(falta / 2))) { out.semOuro.push(p.nome); continue; }
      ouro -= qty * p.preco;
      out.compras.push({ kind, id: Number(id), qty, nome: p.nome, custo: qty * p.preco });
    }
  }
  return out;
}

// Chocadeira com vaga livre e ovo na mochila: { slot, ovo, itemId, nome } (o ovo mais raro primeiro), senão null.
// Chocar não custa nada; o ovo pronto o servidor abre sozinho.
function ovoParaChocar(eu) {
  const ch = eu?.chocadeira;
  if (!ch || typeof ch !== 'object') return null;
  const total = Math.max(1, Math.min(6, Math.floor(Number(ch.total)) || 1));
  const ocupados = new Set((Array.isArray(ch.ovos) ? ch.ovos : []).map((o) => Math.floor(Number(o?.slot))));
  let slot = 0;
  while (slot < total && ocupados.has(slot)) slot++;
  if (slot >= total) return null;
  const achou = OVOS.find(([, item]) => (Number(eu.items?.[item]) || 0) > 0);
  return achou ? { slot, ovo: achou[0], itemId: achou[1], nome: achou[2] } : null;
}

// Pelo ranking do 🎯 HUNT: a melhor hunt liberada SEM risco de morte (não troca pra hunt onde o pokémon desmaia)
// pro objetivo, se render pelo menos GANHO_MIN_HUNT a mais que a atual. Volta { slug, nome, ganho } ou null.
function melhorHunt(dados, objetivo) {
  const seguras = (dados?.linhas ?? []).filter((l) => l.liberada && !l.inviavel && !l.umHit && !(l.mortesH > 0) && l[objetivo] > 0);
  const melhor = seguras.sort((x, y) => y[objetivo] - x[objetivo])[0];
  if (!melhor || melhor.slug === dados.huntAtual) return null;
  const atual = (dados.linhas ?? []).find((l) => l.slug === dados.huntAtual);
  if (!atual) return null; // mapa fora da lista (evento, área especial): fica onde a pessoa pôs
  const ganho = atual[objetivo] > 0 ? melhor[objetivo] / atual[objetivo] - 1 : Infinity;
  return ganho >= GANHO_MIN_HUNT ? { slug: melhor.slug, nome: melhor.nome ?? melhor.slug, ganho } : null;
}

module.exports = { PADRAO, normalizar, compras, ovoParaChocar, melhorHunt };

if (require.main === module) {
  const assert = require('assert');
  const cfg = normalizar({ repor: { guardar: 1000, bola: { on: true, min: 100, max: 500 }, pocao: { on: true }, revive: { on: true, min: 'x' } } });
  assert.deepEqual(cfg.repor.revive, { on: true, min: 10, max: 50 }, 'número inválido vira o padrão');
  assert.equal(normalizar({}).repor.bola.on, false, 'tudo começa desligado');
  assert.equal(normalizar({ repor: { bola: { min: 50, max: 10 } } }).repor.bola.max, 51, 'max sempre acima do min');
  const precos = { bolas: { 1: { nome: 'Poké Ball', preco: 200 }, 9: { nome: 'Master Ball', preco: 0 } }, itens: { 203: { nome: 'Hyper Potion', preco: 800 }, 206: { nome: 'Max Revive', preco: 2500 } } };
  const eu = { gold: 61000, balls: { 1: 80, 9: 0 }, items: { 203: 400, 206: 0 },
    automation: { autoBallSemParar: true, ballIds: [1, 9], autoPotion: true, potionIds: [203], autoRevive: true, reviveIds: [206] } };
    // revive primeiro: 60 mil livres (1 mil guardado) dão 24 Max Revive (zerado, qualquer quantidade serve); pra bola não sobra
  assert.deepEqual(compras(eu, precos, cfg.repor), { compras: [{ kind: 'item', id: 206, qty: 24, nome: 'Max Revive', custo: 60000 }], semOuro: ['Poké Ball'] });
  // com ouro: compra até o máximo; Master Ball não se compra com ouro; poção acima do mínimo fica
  assert.deepEqual(compras({ ...eu, gold: 1e6 }, precos, cfg.repor).compras.map((c) => [c.id, c.qty]), [[206, 50], [1, 420]]);
  // automação do jogo desligada: não compra
  assert.deepEqual(compras({ ...eu, gold: 1e6, automation: { ...eu.automation, autoRevive: false, autoBallSemParar: false } }, precos, cfg.repor).compras, []);
  // nunca gasta o ouro guardado
  assert.deepEqual(compras({ ...eu, gold: 1000, items: { 206: 0 } }, precos, cfg.repor), { compras: [], semOuro: ['Max Revive', 'Hyper Potion', 'Poké Ball'] });

  assert.deepEqual(ovoParaChocar({ chocadeira: { total: 2, ovos: [{ slot: 0 }] }, items: { 70091: 3, 70094: 1 } }), { slot: 1, ovo: 'shiny', itemId: 70094, nome: 'Shiny Egg' });
  assert.equal(ovoParaChocar({ chocadeira: { total: 1, ovos: [{ slot: 0 }] }, items: { 70091: 3 } }), null, 'sem vaga');
  assert.equal(ovoParaChocar({ chocadeira: { total: 3, ovos: [] }, items: {} }), null, 'sem ovo');

  const linhas = [
    { slug: 'a', liberada: true, xpPokemonH: 100 },
    { slug: 'b', liberada: true, xpPokemonH: 300, mortesH: 2 },
    { slug: 'c', liberada: false, xpPokemonH: 900 },
    { slug: 'd', liberada: true, xpPokemonH: 105 },
    { slug: 'e', liberada: true, xpPokemonH: 200, nome: 'Rota E' },
  ];
  assert.deepEqual(melhorHunt({ linhas, huntAtual: 'a' }, 'xpPokemonH'), { slug: 'e', nome: 'Rota E', ganho: 1 });
  assert.equal(melhorHunt({ linhas: linhas.slice(0, 4), huntAtual: 'a' }, 'xpPokemonH'), null, 'ganho de 5% não troca');
  assert.equal(melhorHunt({ linhas, huntAtual: 'e' }, 'xpPokemonH'), null, 'já está na melhor');
  assert.equal(melhorHunt({ linhas, huntAtual: 'evento' }, 'xpPokemonH'), null, 'mapa fora da lista');
  assert.equal(melhorHunt({ linhas: [...linhas, { slug: 'z', liberada: true, inviavel: true, xpPokemonH: 0 }], huntAtual: 'z' }, 'xpPokemonH').slug, 'e', 'sai de hunt onde não mata');
  console.log('automacao.js: ok');
}
