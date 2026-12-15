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

const n = (v) => Number(v) || 0;
// quanto do nível já foi (0–100), pelos campos xp / xpNivel / xpProximo que o jogo manda
const pctNivel = (o) => { const faixa = n(o.xpProximo) - n(o.xpNivel); return faixa > 0 ? Math.min(100, Math.max(0, (n(o.xp) - n(o.xpNivel)) / faixa * 100)) : 0; };

// O card da conta no 📋 Modo Painel. hunts: a lista do welcome ({ slug, nome }).
function resumir(eu, hunts = []) {
  if (!eu) return null;
  const nomeHunt = hunts.find((h) => h.slug === eu.huntSlug)?.nome ?? eu.huntSlug;
  const [icone, local] = eu.noCentro ? ['🏥', 'Centro Pokémon']
    : eu.boss?.arena ? ['⚔️', 'Arena de boss']
    : eu.mistico ? ['🔮', 'Arena Mística']
    : eu.torre ? ['🗼', 'Torre']
    : eu.safari?.dentro ? ['🌿', 'Safari']
    : eu.casa?.dentro ? ['🏠', 'Casa']
    : eu.huntSlug ? ['🗺️', nomeHunt]
    : ['🧭', 'Escolhendo mapa'];
  const equipe = (eu.pokemons ?? []).filter((p) => p.slot != null).sort((a, b) => a.slot - b.slot).map((p) => ({
    nome: p.nome, level: n(p.level), shiny: !!p.shiny, ativo: p.id === eu.activeId,
    hpPct: n(p.maxHp) > 0 ? Math.min(100, n(p.hp) / n(p.maxHp) * 100) : 0, xpPct: pctNivel(p),
  }));
  return {
    icone, local, cacando: icone === '🗺️', level: n(eu.level), xpPct: pctNivel(eu), gold: n(eu.gold),
    bolas: Object.values(eu.balls ?? {}).reduce((s, q) => s + n(q), 0), equipe,
  };
}

module.exports = { criarMesclador, resumir };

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
  const r = resumir(m({ noCentro: false }), [{ slug: 'rota-1', nome: 'Rota 1' }]);
  assert.deepEqual([r.icone, r.local, r.cacando, r.xpPct, r.gold, r.bolas], ['🗺️', 'Rota 1', true, 50, 50, 30]);
  assert.deepEqual(r.equipe.map((p) => [p.nome, p.ativo, p.hpPct]), [['Pikachu', true, 50], ['Pidgey', false, 100]]);
  assert.equal(resumir(m({ noCentro: true })).local, 'Centro Pokémon');
  assert.equal(resumir(m({ noCentro: false, safari: { dentro: true } })).icone, '🌿');
  assert.equal(resumir(null), null);
  console.log('ok');
}
