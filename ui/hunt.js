// 🎯 HUNT: onde o pokémon em campo ganha mais XP (a conta é feita na página do jogo, ver hunt-motor.js).

const huntPrefs = { regiao: '', soLiberadas: true, comPocao: true, ordem: 'xpPokemonH', todas: false };
try { Object.assign(huntPrefs, JSON.parse(localStorage.getItem('huntPrefs') ?? '{}'), { todas: false }); } catch {}
const salvarHuntPrefs = () => { try { localStorage.setItem('huntPrefs', JSON.stringify(huntPrefs)); } catch {} };
const HUNT_TOPO = 40; // quantas hunts aparecem antes do "mostrar todas"
const COR_TIPO = { NORMAL: '#9fa19f', FIRE: '#e62829', WATER: '#2980ef', GRASS: '#3fa129', ELECTRIC: '#d8b600', ICE: '#3dcef3', FIGHTING: '#ff8000',
  POISON: '#9141cb', GROUND: '#915121', FLYING: '#81b9ef', PSYCHIC: '#ef4179', BUG: '#91a119', ROCK: '#afa981', GHOST: '#704170', DRAGON: '#5060e1',
  DARK: '#624d4e', STEEL: '#60a1b8', FAIRY: '#ef70ef' };
const NOME_REGIAO = (r) => (r ? String(r).charAt(0).toUpperCase() + String(r).slice(1) : '—');
const xpCurto = (n) => {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' bi';
  if (n >= 1e6) return (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (n >= 1e4) return Math.round(n / 1e3).toLocaleString('pt-BR') + ' mil';
  return Math.round(n).toLocaleString('pt-BR');
};
const duracao = (horas) => {
  if (!(horas > 0) || !Number.isFinite(horas)) return '—';
  const min = Math.max(1, Math.round(horas * 60));
  if (min < 60) return `${min}min`;
  if (min < 48 * 60) return `${Math.floor(min / 60)}h${min % 60 ? ` ${String(min % 60).padStart(2, '0')}min` : ''}`;
  return `${Math.floor(min / 1440)}d ${Math.round((min % 1440) / 60)}h`;
};
const faltaXp = (o) => (o?.xpProximo != null && o?.xp != null ? Math.max(0, o.xpProximo - o.xp) : null);
const seloTipo = (t) => `<span class="hunt-tipo" style="background:${COR_TIPO[t] ?? '#777'}">${escHtml(String(t ?? '').slice(0, 3))}</span>`;
const pctMult = (m) => `+${((m - 1) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

function riscoHtml(l) {
  if (l.inviavel) return '<span class="hunt-risco-morte" title="O pokémon não consegue derrotar os selvagens daqui">não mata</span>';
  if (l.umHit) return `<span class="hunt-risco-morte" title="O golpe mais forte do selvagem tira mais que o seu HP inteiro">☠ 1 hit · ${l.mortesH.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}/h</span>`;
  if (l.mortesH > 0) return `<span class="hunt-risco-alto" title="Mortes estimadas por hora">☠ ${l.mortesH.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}/h</span>`;
  const p = Math.round(l.hitPct * 100);
  const c = p < 35 ? 'ok' : p < 70 ? 'medio' : 'alto';
  return `<span class="hunt-risco-${c}" title="O golpe mais forte do selvagem tira ${p}% do seu HP">${p}% HP</span>`;
}

// ▶ Ir: só nas hunts liberadas que não são a atual (Safari, Torre e combate quem confere é o main.js e o jogo)
const botaoIr = (l, d, rot) => (l.liberada && l.slug !== d.huntAtual
  ? `<button class="hunt-ir" data-ir="${escHtml(l.slug)}" title="Levar a conta pra ${escHtml(l.nome)} (o mesmo que clicar nela no mapa do jogo)">${rot}</button>` : '');

async function irPraHunt(pane, i, botao) {
  botao.disabled = true;
  botao.textContent = '⟳ indo…';
  const r = await ipcRenderer.invoke('hunt-ir', { conta: i, slug: botao.dataset.ir }).catch((e) => ({ ok: false, erro: e.message }));
  pane.hunt.erro = r.ok ? null : r.erro;
  if (r.ok) return calcularHunt(pane, i); // recalcula com a hunt nova (o "você está aqui" muda de linha)
  pintarHunt(pane);
  pintarCartao(pane);
}

function pintarHunt(pane) {
  const h = pane.hunt;
  const corpo = pane.querySelector('.hunt-corpo');
  const sub = pane.querySelector('.hunt-sub');
  if (h.erro && !h.dados) { sub.textContent = ''; corpo.innerHTML = `<div class="hunt-msg erro">${escHtml(h.erro)}</div>`; return; }
  if (!h.dados) { sub.textContent = ''; corpo.innerHTML = '<div class="hunt-msg"><span class="hunt-giro">⟳</span> Simulando o seu pokémon em todas as hunts…</div>'; return; }
  const d = h.dados;
  const pk = d.pokemon;
  sub.innerHTML = `${escHtml(pk.nome)} Lv ${pk.level} ${pk.tipos.map(seloTipo).join('')}${faltaXp(pk) != null ? ` · faltam ${xpCurto(faltaXp(pk))} XP pro Lv ${pk.level + 1}` : ''}${h.calculando ? ' · <span class="hunt-giro">⟳</span>' : ''}${h.erro ? ` · <span style="color:#ffb3b3">⚠ ${escHtml(h.erro)}</span>` : ''}`;

  const ordem = huntPrefs.ordem;
  let linhas = d.linhas.filter((l) => (!huntPrefs.soLiberadas || l.liberada) && (!huntPrefs.regiao || l.regiao === huntPrefs.regiao));
  linhas = linhas.slice().sort((a, b) => (b[ordem] ?? 0) - (a[ordem] ?? 0) || a.nivel - b.nivel);
  const melhor = linhas.find((l) => !l.inviavel);
  const atual = d.linhas.find((l) => l.slug === d.huntAtual);
  const posAtual = atual ? linhas.indexOf(atual) + 1 : 0;
  const faltaPk = faltaXp(pk);
  const faltaTr = faltaXp(d.treinador);
  const regioes = [...new Set(d.linhas.filter((l) => !huntPrefs.soLiberadas || l.liberada).map((l) => l.regiao).filter(Boolean))];
  if (huntPrefs.regiao && !regioes.includes(huntPrefs.regiao)) huntPrefs.regiao = '';

  const ganho = atual && melhor && atual !== melhor && atual.xpPokemonH > 0 ? melhor.xpPokemonH / atual.xpPokemonH - 1 : 0;
  const b = d.bonus;
  const cardAtual = atual
    ? `<div class="grande">${xpCurto(atual.xpPokemonH)} XP/h</div>
       <div class="linha"><b>${escHtml(atual.nome)}</b> · ${posAtual ? `#${posAtual} no ranking` : 'fora do filtro'}</div>
       <div class="linha">Próximo nível em <b>${duracao(faltaPk / atual.xpPokemonH)}</b></div>`
    : `<div class="linha">${d.huntAtual ? 'Hunt atual fora da lista' : 'A conta não está caçando agora'}</div>`;
  const cardMelhor = melhor
    ? `<div class="grande ouro">${xpCurto(melhor.xpPokemonH)} XP/h</div>
       <div class="linha"><b>${escHtml(melhor.nome)}</b> · Nv ${melhor.nivel} · ${escHtml(NOME_REGIAO(melhor.regiao))}</div>
       <div class="linha">${atual === melhor ? '<span class="verde">✓ você já está na melhor</span>' : ganho > 0 ? `<span class="verde">+${Math.round(ganho * 100)}% de XP</span> que a atual · ` : ''}próximo nível em <b>${duracao(faltaPk / melhor.xpPokemonH)}</b></div>
       ${botaoIr(melhor, d, '▶ Ir pra lá')}`
    : '<div class="linha">Nenhuma hunt viável com esse filtro</div>';

  const visiveis = huntPrefs.todas ? linhas : linhas.slice(0, HUNT_TOPO);
  const th = (k, rot, dica) => `<th data-ord="${k}" class="${ordem === k ? 'ord' : ''}${k === 'xpTreinadorH' ? ' c-tr' : ''}" title="${escHtml(dica)}">${rot}${ordem === k ? ' ▾' : ''}</th>`;
  corpo.innerHTML = `
    <div class="hunt-resumo">
      <div class="hunt-card vao"><h4>Agora</h4>${cardAtual}</div>
      <div class="hunt-card vao"><h4>Melhor hunt pra XP</h4>${cardMelhor}</div>
    </div>
    <div class="hunt-filtros vao">
      <label>Região <select data-hf="regiao"><option value="">Todas</option>${regioes.map((r) => `<option value="${escHtml(r)}"${r === huntPrefs.regiao ? ' selected' : ''}>${escHtml(NOME_REGIAO(r))}</option>`).join('')}</select></label>
      <label title="Só as hunts que o nível do treinador já libera"><input type="checkbox" data-hf="soLiberadas"${huntPrefs.soLiberadas ? ' checked' : ''}> só liberadas</label>
      <label title="Com poção automática, só morre quem leva mais que o HP inteiro num golpe"><input type="checkbox" data-hf="comPocao"${huntPrefs.comPocao ? ' checked' : ''}> com poção automática</label>
      <span class="hunt-bonus" title="Bônus de XP ativos agora (o mesmo total que o jogo paga por abate)"><b>Bônus ${b.pokemon > 1.0001 ? pctMult(b.pokemon) : 'nenhum'}${Math.abs(b.pokemon - b.treinador) > 1e-4 ? ` (treinador ${pctMult(b.treinador)})` : ''}</b>${b.itens.map((x) => `<span class="hunt-chip" title="${x.ate ? 'até ' + new Date(x.ate).toLocaleString('pt-BR') : ''}">${escHtml(x.nome)} ${Math.abs(x.pk - x.tr) < 1e-4 ? pctMult(x.pk) : `${pctMult(x.pk)} / tr ${pctMult(x.tr)}`}</span>`).join('')}</span>
    </div>
    <table class="hunt-tabela vao">
      <thead><tr><th>#</th><th>Hunt</th>
        ${th('xpPokemonH', 'XP/h Pokémon', 'XP por hora do pokémon em campo, com os bônus ativos')}
        ${th('xpTreinadorH', 'XP/h Treinador', 'XP por hora do treinador, com os bônus ativos')}
        ${th('kph', 'Abates/h', 'Abates por hora (≈ = mapa ainda não medido em jogo, estimado)')}
        <th title="Tempo até o próximo nível do pokémon caçando aqui">Próx. nível</th>
        <th title="O quanto o selvagem mais forte bate em você">Risco</th>
        <th class="c-golpe" title="O golpe que mais rende aqui">Golpe</th></tr></thead>
      <tbody>${visiveis.map((l, k) => `
        <tr class="${[l === atual && 'atual', !l.liberada && 'trancada', k < 3 && !l.inviavel && 'top'].filter(Boolean).join(' ')}">
          <td class="pos">${k + 1}</td>
          <td class="nome">${botaoIr(l, d, '▶ Ir')}<b>${escHtml(l.nome)}</b><br><small>Nv ${l.nivel} · ${escHtml(NOME_REGIAO(l.regiao))}${l.especie && l.especie !== l.nome ? ` · ${escHtml(l.especie)}` : ''}${l.liberada ? '' : ' · 🔒'}</small></td>
          <td class="xp">${l.inviavel ? '—' : xpCurto(l.xpPokemonH)}</td>
          <td class="c-tr">${l.inviavel ? '—' : xpCurto(l.xpTreinadorH)}</td>
          <td title="${l.kphFaixa ? `entre ${Math.round(l.kphFaixa[0])} e ${Math.round(l.kphFaixa[1])} por hora` : ''}">${l.inviavel ? '—' : `${l.ritmo === 'medido' ? '' : '≈'}${Math.round(l.kph).toLocaleString('pt-BR')}`}</td>
          <td>${l.inviavel ? '—' : duracao(faltaPk / l.xpPokemonH)}</td>
          <td>${riscoHtml(l)}</td>
          <td class="c-golpe">${l.melhorGolpe ? `${seloTipo(l.melhorGolpe.tipo)}${escHtml(l.melhorGolpe.nome)}${l.efetividade >= 2 ? ' <b title="super efetivo">×' + l.efetividade.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '</b>' : ''}` : '—'}</td>
        </tr>`).join('')}</tbody>
    </table>
    ${linhas.length > HUNT_TOPO ? `<button class="hunt-mais" data-h="todas">${huntPrefs.todas ? `Mostrar só as ${HUNT_TOPO} melhores` : `Mostrar todas (${linhas.length})`}</button>` : ''}
    <div class="hunt-rodape">Treinador Lv ${d.treinador.level ?? '?'}${faltaTr != null && melhor ? ` · próximo nível do treinador em ${duracao(faltaTr / melhor.xpTreinadorH)} na melhor hunt` : ''}
      · ${linhas.length} hunts · ritmo medido em jogo em ${d.medidas} delas (≈ = estimado)${d.tipoDoDia ? ` · dia de ${escHtml(d.tipoDoDia)}: 2× mais forte` : ''}${d.podio ? ` · pódio de ginásio +${d.podio.pct}% de dano` : ''}
      · dados do jogo v${escHtml(d.versao ?? '?')} · cálculo em ${d.ms} ms
      · motor baseado no <b>/hunt for PokeIdle</b>, de Liang (usado com autorização)</div>`;
}

const huntDe = (pane) => (pane.hunt ??= { dados: null, erro: null, calculando: false, timer: null });
// Só fica vermelho com folga: a estimativa erra uns 5%, e hunts quase empatadas fariam o botão piscar.
const FOLGA_HUNT = 0.05;
const TITULO_HUNT = '🎯 HUNT: onde o pokémon em campo desta conta ganha mais XP por hora';

/** Dourado = na melhor hunt liberada pra XP (ou fora de hunt); vermelho = tem hunt bem melhor pro pokémon em campo. */
function marcarBotaoHunt(pane) {
  const botao = pane.querySelector('[data-a="hunt"]');
  const d = pane.hunt?.erro ? null : pane.hunt?.dados;
  const atual = d?.huntAtual ? d.linhas.find((l) => l.slug === d.huntAtual) : null;
  const melhor = d?.linhas.find((l) => l.liberada && !l.inviavel); // já vem em ordem de XP/h do pokémon
  const errada = !!(atual && melhor && atual !== melhor && melhor.xpPokemonH > atual.xpPokemonH * (1 + FOLGA_HUNT));
  botao.classList.toggle('errada', errada);
  botao.title = errada
    ? `⚠ ${d.pokemon.nome} não está na melhor hunt pra XP: ${atual.nome} rende ${xpCurto(atual.xpPokemonH)} XP/h, ${melhor.nome} rende ${xpCurto(melhor.xpPokemonH)} XP/h (+${Math.round((melhor.xpPokemonH / Math.max(1, atual.xpPokemonH) - 1) * 100)}%)`
    : atual && melhor ? `${TITULO_HUNT}
✓ ${atual.nome}: ${atual === melhor ? 'a melhor hunt' : 'praticamente empatada com a melhor'} pra XP` : TITULO_HUNT;
}

async function calcularHunt(pane, i) {
  const h = huntDe(pane);
  if (h.calculando) return;
  h.calculando = true;
  const aberta = () => !pane.querySelector('.hunt').classList.contains('oculto');
  if (aberta()) pintarHunt(pane);
  pintarCartao(pane);
  const r = await ipcRenderer.invoke('hunt', { conta: i, comPocao: huntPrefs.comPocao }).catch((e) => ({ ok: false, erro: e.message }));
  h.calculando = false;
  if (r.ok) { h.dados = r.r; h.erro = null; } else h.erro = r.erro;
  marcarBotaoHunt(pane);
  if (aberta()) pintarHunt(pane);
  pintarCartao(pane);
}

function alternarHunt(pane, i) {
  const janela = pane.querySelector('.hunt');
  const abrir = janela.classList.contains('oculto');
  janela.classList.toggle('oculto', !abrir);
  pane.querySelector('[data-a="hunt"]').classList.toggle('ativo', abrir);
  huntDe(pane);
  if (!pane.huntLigada) {
    pane.huntLigada = true;
    janela.onclick = (e) => {
      const alvo = e.target.closest('[data-h], [data-ord], [data-ir]');
      if (!alvo) return;
      if (alvo.dataset.ir) return irPraHunt(pane, i, alvo);
      if (alvo.dataset.h === 'fechar') return alternarHunt(pane, i);
      if (alvo.dataset.h === 'atualizar') return calcularHunt(pane, i);
      if (alvo.dataset.h === 'todas') { huntPrefs.todas = !huntPrefs.todas; return pintarHunt(pane); }
      if (alvo.dataset.ord) { huntPrefs.ordem = alvo.dataset.ord; salvarHuntPrefs(); pintarHunt(pane); }
    };
    janela.onchange = (e) => {
      const k = e.target.dataset.hf;
      if (!k) return;
      huntPrefs[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      salvarHuntPrefs();
      if (k === 'comPocao') calcularHunt(pane, i); else pintarHunt(pane);
    };
  }
  clearInterval(pane.hunt.timer);
  if (!abrir) return;
  calcularHunt(pane, i);
  // aberta, se atualiza sozinha (bônus que acabam, nível que sobe, troca de pokémon ou de hunt)
  pane.hunt.timer = setInterval(() => calcularHunt(pane, i), 60000);
}
