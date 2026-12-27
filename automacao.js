// 🤖 Automação: a decisão de trocar de hunt sozinho pela melhor do 🎯 HUNT. Não fala com o jogo: quem troca e confere
// é o main.js. Começa desligada, por conta. Repor itens e chocar ovos o próprio jogo faz (🤖 Automações dele, no servidor).

const PADRAO = { hunt: { contas: { 1: false, 2: false, 3: false, 4: false }, objetivo: 'xpPokemonH' } };
const OBJETIVOS = ['xpPokemonH', 'xpTreinadorH'];
const GANHO_MIN_HUNT = 0.1; // só troca de hunt se a melhor render 10% a mais que a atual

// o que veio da tela (ou do ajustes.json, inclusive de versões antigas) vira uma configuração válida
function normalizar(c) {
  const out = { hunt: { contas: {}, objetivo: PADRAO.hunt.objetivo } };
  for (const k of [1, 2, 3, 4]) out.hunt.contas[k] = c?.hunt?.contas?.[k] === true;
  if (OBJETIVOS.includes(c?.hunt?.objetivo)) out.hunt.objetivo = c.hunt.objetivo;
  return out;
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

module.exports = { PADRAO, normalizar, melhorHunt };

if (require.main === module) {
  const assert = require('assert');
  assert.deepEqual(normalizar({}), PADRAO, 'tudo começa desligado');
  // configuração da v1.12/1.13 (com repor e ovos): fica só a hunt
  assert.deepEqual(normalizar({ repor: { bola: { on: true } }, ovos: true, hunt: { contas: { 2: true }, objetivo: 'xpTreinadorH' } }),
    { hunt: { contas: { 1: false, 2: true, 3: false, 4: false }, objetivo: 'xpTreinadorH' } });
  assert.equal(normalizar({ hunt: { objetivo: 'ouro' } }).hunt.objetivo, 'xpPokemonH', 'objetivo inválido vira o padrão');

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
