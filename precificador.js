// 💎 Preço: por quanto anunciar um pokémon em Gemas ou em Coins, pelas vendas dos últimos 30 dias que mais se parecem com ele e pelos
// anúncios parecidos de agora. Só faz conta: quem lê o Mercado é o main.js, e quem anuncia é sempre você, no jogo.
//
// Adaptado do Precificador do Z Deck (github.com/dgomes04/z-deck, src/ferramentas/precos/conta.js).
// MIT License — Copyright (c) 2026 dgomes04. Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal in the Software without restriction,
// including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following
// conditions: The above copyright notice and this permission notice shall be included in all copies or substantial
// portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND.
//
// Venda e anúncio viram { em, p: preço, nv, pot, nota, sh, z, aoe } (z e aoe podem faltar: aí não contam).

// pesos acertados pelo autor do Z Deck em 2.516 vendas reais (26/12/2026)
const K = { nv: 0.5, nota: 0.4, pot: 0.25, z: 0.5, aoe: 0.6, queda: 2.5 };
const PERTO = 1, LONGE = 2.5, MINIMO = 5, DIA = 864e5;
const num = (v) => typeof v === 'number' && Number.isFinite(v);

// 0 = igual. Até 1 é parecido: uns 35% de nível, ou 0,4 de nota, ou um pouco de cada. Shiny e comum: mercados diferentes.
function distancia(a, b) {
  if (!!a.sh !== !!b.sh) return Infinity;
  let d = 0;
  if (a.nv > 0 && b.nv > 0) d += Math.abs(Math.log(a.nv / b.nv)) / K.nv;
  if (num(a.nota) && num(b.nota)) d += Math.abs(a.nota - b.nota) / K.nota;
  if (num(a.pot) && num(b.pot)) d += Math.abs(a.pot - b.pot) * K.pot;
  if (a.z !== undefined && b.z !== undefined && !!a.z !== !!b.z) d += K.z;
  if (a.aoe !== undefined && b.aoe !== undefined && !!a.aoe !== !!b.aoe) d += K.aoe;
  return d;
}
// quantil ponderado: l = [[valor, peso]]
function quantil(l, q) {
  const s = l.filter(([, w]) => w > 0).sort((a, b) => a[0] - b[0]);
  const t = s.reduce((x, [, w]) => x + w, 0);
  if (!s.length) return null;
  let ac = 0, antes = null;
  for (const [v, w] of s) {
    const pos = (ac + w / 2) / t;
    if (pos >= q) return antes ? antes[0] + (v - antes[0]) * (q - antes[1]) / (pos - antes[1]) : v;
    antes = [v, pos];
    ac += w;
  }
  return s.at(-1)[0];
}
// preço "redondo": 3 algarismos (12.345 → 12.300)
const passo = (v) => Math.max(1, 10 ** (Math.floor(Math.log10(Math.max(1, v))) - 2));
const redondo = (v) => Math.max(1, Math.round(v / passo(v)) * passo(v));
const abaixoDe = (v) => { const p = passo(v - 1), x = Math.floor(v / p) * p; return Math.max(1, x < v ? x : x - p); };

function precificar(alvo, vendas, anuncios = [], agora = Date.now()) {
  const l = vendas.filter((v) => v.p > 0).map((v) => ({ ...v, d: distancia(alvo, v) })).sort((a, b) => a.d - b.d || b.em - a.em);
  const perto = l.filter((v) => v.d <= PERTO);
  const poucas = perto.length < MINIMO;
  const usa = poucas ? l.filter((v) => v.d <= LONGE).slice(0, MINIMO) : perto;
  const ads = anuncios.filter((a) => a.p > 0).map((a) => ({ ...a, d: distancia(alvo, a) })).filter((a) => a.d <= PERTO).sort((a, b) => a.p - b.p);
  const barato = ads[0]?.p ?? null;
  if (!usa.length) return { preco: null, usa, todas: l, ads, barato, poucas: true, opcoes: [] };
  // mais parecida pesa mais; a venda perde metade do peso a cada 20 dias
  const pesos = usa.map((v) => [v.p, Math.exp(-K.queda * v.d) * 0.5 ** (Math.max(0, agora - v.em) / DIA / 20)]);
  const [p10, de, meio, ate] = [0.1, 0.25, 0.5, 0.75].map((q) => quantil(pesos, q));
  // tem um parecido mais barato à venda: fica logo abaixo dele, mas nunca abaixo do que é comum pagar
  let bom = redondo(meio);
  if (barato != null && barato <= bom) bom = Math.min(bom, Math.max(redondo(de), abaixoDe(barato)));
  let rapido = redondo(de + (meio - de) * 0.25);
  if (barato != null && barato <= rapido) rapido = Math.max(redondo(p10), abaixoDe(barato));
  const pressa = redondo(ate - (ate - meio) * 0.2);
  const opcoes = [];
  if (!poucas) {
    if (rapido < bom) opcoes.push(['rapido', rapido]);
    opcoes.push(['bom', bom]);
    if (pressa > bom) opcoes.push(['pressa', pressa]);
  }
  return { preco: bom, de: redondo(de), ate: redondo(ate), usa, todas: l, ads, barato, poucas, opcoes };
}

// em que a venda é diferente do seu, em palavras
function diferenca(alvo, v) {
  const f = (n, c = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: c });
  const s = [];
  if (num(alvo.nota) && num(v.nota)) { const d = Math.round((v.nota - alvo.nota) * 10) / 10; if (d) s.push(`nota ${f(Math.abs(d), 1)} ${d > 0 ? 'maior' : 'menor'}`); }
  if (alvo.nv && v.nv && v.nv !== alvo.nv) s.push(`nível ${f(Math.abs(v.nv - alvo.nv))} ${v.nv > alvo.nv ? 'acima' : 'abaixo'}`);
  if (num(alvo.pot) && num(v.pot) && v.pot !== alvo.pot) s.push(`P${v.pot}`);
  for (const [k, n] of [['z', 'Z-Move'], ['aoe', 'AoE']]) if (alvo[k] !== undefined && v[k] !== undefined && !!alvo[k] !== !!v[k]) s.push(`${v[k] ? 'com' : 'sem'} ${n}`);
  const t = s.join(', ') || 'igual ao seu';
  return t[0].toUpperCase() + t.slice(1);
}

// ficha do jogo (pokémon da conta, venda ou anúncio) → o que a conta usa. nota vem calculada pelo jogo (hunt-motor.js)
const linhaCurta = (f, nota) => ({
  nv: Number(f.level) || 0, pot: Number(f.potencia) || undefined, nota: num(nota) ? nota : undefined, sh: !!f.shiny,
  ...('tmElemental' in f ? { z: !!f.tmElemental } : {}), ...('tmAoe' in f ? { aoe: !!f.tmAoe } : {}),
});
// linha do histórico de vendas do Mercado que serve de preço: pokémon da espécie, na moeda pedida, sem leilão nem conta banida
// ("Mew" na busca também acha Mewtwo: confere a espécie)
const vendaServe = (x, especieId, shiny, moeda = 'orb') => {
  const f = x?.ficha;
  return !!f && x.leilao !== true && f.leilao !== true && x.contaBanida !== true && (!x.moeda || x.moeda === moeda)
    && Number(f.speciesId) === especieId && !!f.shiny === !!shiny && Number(x.bruto) > 0;
};

// 🛒 Comprar: o preço pedido num anúncio, comparado com o comum das vendas parecidas (o meio 50%: de .. até)
function veredito(pedido, r) {
  if (r.preco == null || !(pedido > 0)) return { k: null };
  const dif = pedido / r.preco - 1; // em relação ao preço justo (o "preço bom")
  return { k: pedido < r.de ? 'barato' : pedido <= r.ate ? 'justo' : 'caro', dif, maisBarato: r.barato != null && r.barato < pedido };
}

module.exports = { veredito, precificar, distancia, quantil, redondo, abaixoDe, diferenca, linhaCurta, vendaServe };

if (require.main === module) {
  const assert = require('assert');
  assert.equal(redondo(12345), 12300);
  assert.equal(redondo(7), 7);
  assert.equal(abaixoDe(12300), 12200);
  assert.equal(distancia({ sh: true }, { sh: false }), Infinity, 'shiny é outro mercado');
  assert.ok(distancia({ nv: 100, nota: 7 }, { nv: 100, nota: 7 }) === 0);
  assert.ok(distancia({ nv: 100, nota: 7 }, { nv: 200, nota: 7 }) > PERTO, 'o dobro do nível não é parecido');
  const agora = Date.UTC(2026, 11, 27);
  const alvo = { nv: 100, nota: 7, pot: 3, sh: false };
  const vendas = [1000, 1100, 1200, 1300, 1400, 1500].map((p, i) => ({ p, em: agora - i * DIA, nv: 100, nota: 7, pot: 3, sh: false }));
  vendas.push({ p: 99999, em: agora, nv: 100, nota: 7, sh: true }); // shiny: não conta
  const r = precificar(alvo, vendas, [], agora);
  assert.equal(r.usa.length, 6);
  assert.ok(r.preco >= 1100 && r.preco <= 1300, 'preço no meio das vendas: ' + r.preco);
  assert.deepEqual(r.opcoes.map((o) => o[0]), ['rapido', 'bom', 'pressa']);
  // tem um igual à venda mais barato: fica logo abaixo dele, sem passar do quartil de baixo
  const comAnuncio = precificar(alvo, vendas, [{ p: 1150, nv: 100, nota: 7, pot: 3, sh: false }], agora);
  assert.equal(comAnuncio.barato, 1150);
  assert.ok(comAnuncio.preco < 1150 && comAnuncio.preco >= comAnuncio.de, 'abaixo do anúncio: ' + comAnuncio.preco);
  // sem nada parecido
  assert.equal(precificar(alvo, [{ p: 5, em: agora, nv: 5, nota: 1, sh: false }], [], agora).preco, null);
  assert.equal(diferenca(alvo, { nv: 120, nota: 7.5, pot: 3 }), 'Nota 0,5 maior, nível 20 acima');
  assert.ok(vendaServe({ ficha: { speciesId: 151, shiny: false }, bruto: 10, moeda: 'orb' }, 151, false));
  assert.ok(!vendaServe({ ficha: { speciesId: 150 }, bruto: 10 }, 151, false), 'Mewtwo não é Mew');
  assert.ok(!vendaServe({ ficha: { speciesId: 151 }, bruto: 10, leilao: true }, 151, false), 'leilão não é preço');
  assert.ok(!vendaServe({ ficha: { speciesId: 151 }, bruto: 10, moeda: 'gold' }, 151, false), 'venda em Coins não é preço em Gemas');
  assert.ok(vendaServe({ ficha: { speciesId: 151 }, bruto: 10, moeda: 'gold' }, 151, false, 'gold'));
  assert.equal(veredito(900, r).k, 'barato');
  assert.equal(veredito(r.preco, r).k, 'justo');
  assert.equal(veredito(r.ate + 1, r).k, 'caro');
  assert.equal(veredito(1200, comAnuncio).maisBarato, true, 'tem parecido mais barato à venda');
  assert.equal(veredito(100, { preco: null }).k, null);
  console.log('precificador.js: ok');
}
