// Estado da conta (o que o MultiIdle sabe dela). O servidor do jogo manda o quadro completo no 'welcome'
// e depois só o que mudou ('estado'); a remontagem abaixo é a mesma do shared/estado-delta.mjs do jogo.
function criarMesclador() {
  let campos = null;
  let pokemons = new Map();
  return function mesclar(parcial) {
    if (!parcial) return campos ? montar() : null;
    const { cheio, pokemons: lista, pkMud, pkFora, dexMud, dexFora, ...resto } = parcial;
    if (cheio || !campos) {
      campos = resto;
      pokemons = new Map((lista ?? []).map((k) => [k.id, k]));
      return montar();
    }
    Object.assign(campos, resto);
    if (lista) pokemons = new Map(lista.map((k) => [k.id, k]));
    for (const k of pkMud ?? []) pokemons.set(k.id, k);
    for (const id of pkFora ?? []) pokemons.delete(id);
    return montar();
  };
  function montar() {
    return { ...campos, pokemons: [...pokemons.values()] };
  }
}

module.exports = { criarMesclador };

if (require.main === module) {
  const assert = require('assert');
  const m = criarMesclador();
  m({ cheio: true, level: 10, xp: 150, xpNivel: 100, xpProximo: 200, gold: 5, huntSlug: 'rota-1', activeId: 2, balls: { 1: 30, 2: 0 },
    pokemons: [{ id: 1, nome: 'Rattata', level: 3 }, { id: 2, nome: 'Pikachu', level: 9, hp: 20, maxHp: 40, slot: 0 }] });
  const eu = m({ gold: 50, pkMud: [{ id: 3, nome: 'Pidgey', level: 4, hp: 10, maxHp: 10, slot: 1 }], pkFora: [1] });
  assert.equal(eu.gold, 50);
  assert.equal(eu.level, 10); // o que não veio na atualização continua valendo
  assert.deepEqual(eu.pokemons.map((p) => p.nome), ['Pikachu', 'Pidgey']);
  assert.equal(m({ noCentro: true }).noCentro, true);
  console.log('ok');
}
