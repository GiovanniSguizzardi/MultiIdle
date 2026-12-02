// Aviso de preço bom no Mercado (a regra é avaliada no main.js / precos.js).

let regrasPreco = JSON.parse(localStorage.getItem('regrasPreco') ?? '[]');
let catalogoItens = []; // [{ id, nome }] do Mercado, vem do jogo
const nomeDoItem = (id) => id === '*' ? 'qualquer item' : (catalogoItens.find((i) => i.id === Number(id))?.nome ?? `item #${id}`);
const salvarRegras = () => {
  localStorage.setItem('regrasPreco', JSON.stringify(regrasPreco));
  ipcRenderer.send('regras-preco', regrasPreco);
};
function textoDaRegra(r) {
  const alvo = r.tipo === 'pokemon' ? `${r.soShiny ? '✨ ' : ''}${r.alvo} (Pokémon)` : nomeDoItem(r.alvo);
  const moeda = r.moeda === 'orb' ? 'orbs' : 'coins';
  return r.max != null ? `${alvo} até ${Number(r.max).toLocaleString('pt-BR')} ${moeda}` : `${alvo} abaixo de ${r.pctMedia}% da média (${moeda})`;
}
// edição: a regra vai pro formulário; "Salvar alterações" troca ela no mesmo lugar da lista
let editando = null; // índice da regra sendo editada (null = criando uma nova)
function modoFormRegra() {
  const ed = editando != null;
  $('rTitulo').textContent = ed ? 'Editando regra' : 'Nova regra';
  $('rAdd').textContent = ed ? '💾 Salvar alterações' : '➕ Adicionar regra';
  $('rAdd').classList.toggle('largo', !ed);
  $('rCancelar').classList.toggle('oculto', !ed);
}
function limparFormRegra() {
  editando = null;
  $('rAlvo').value = '';
  $('rValor').value = '';
  $('rShiny').checked = false;
  $('rErro').textContent = '';
  modoFormRegra();
  pintarRegras();
}
function editarRegra(i) {
  const r = regrasPreco[i];
  editando = i;
  $('rTipo').value = r.tipo;
  $('rMoeda').value = r.moeda;
  $('rAlvo').value = r.tipo === 'pokemon' || r.alvo === '*' ? r.alvo : nomeDoItem(r.alvo);
  $('rShiny').checked = !!r.soShiny;
  ajustarFormRegra();
  $('rCond').value = r.pctMedia != null ? 'pct' : 'max';
  ajustarFormRegra();
  $('rValor').value = r.pctMedia ?? r.max;
  $('rErro').textContent = '';
  modoFormRegra();
  pintarRegras();
  $('rValor').focus();
  $('rValor').select();
}
$('rCancelar').onclick = limparFormRegra;
function pintarRegras() {
  $('regras').innerHTML = '';
  if (!regrasPreco.length) $('regras').innerHTML = '<div class="vazio">Nenhuma regra ainda.</div>';
  regrasPreco.forEach((r, i) => {
    const linha = document.createElement('div');
    if (i === editando) linha.classList.add('editando');
    const span = document.createElement('span');
    span.textContent = textoDaRegra(r); // nome pode vir do jogo/digitado: textContent
    const ed = document.createElement('button');
    ed.textContent = '✏️';
    ed.title = 'Editar regra';
    ed.onclick = () => editarRegra(i);
    const rm = document.createElement('button');
    rm.textContent = '✕';
    rm.title = 'Remover regra';
    rm.onclick = () => {
      regrasPreco.splice(i, 1);
      salvarRegras();
      if (editando === i) return limparFormRegra(); // apagou a que estava editando
      if (editando != null && editando > i) editando--; // a lista andou uma casa
      pintarRegras();
    };
    linha.append(span, ed, rm);
    $('regras').append(linha);
  });
}
function ajustarFormRegra() {
  const poke = $('rTipo').value === 'pokemon';
  $('rShinyLinha').classList.toggle('oculto', !poke);
  $('rAlvo').placeholder = poke ? 'nome da espécie (ex.: Pikachu)' : 'nome do item (ou * para qualquer item)';
  $('rAlvo').setAttribute('list', poke ? '' : 'listaItens');
  if (poke) $('rCond').value = 'max'; // média de 7 dias só existe pra item
  $('rCond').querySelector('[value="pct"]').disabled = poke;
  $('rValor').placeholder = $('rCond').value === 'pct' ? '% da média (ex.: 70)' : 'preço máximo';
}
$('rTipo').onchange = ajustarFormRegra;
$('rCond').onchange = ajustarFormRegra;
$('rAdd').onclick = () => {
  $('rErro').textContent = '';
  const tipo = $('rTipo').value;
  const txt = $('rAlvo').value.trim();
  const valor = Number($('rValor').value);
  if (!txt) return ($('rErro').textContent = 'Escreva o nome do item ou do Pokémon.');
  if (!(valor > 0)) return ($('rErro').textContent = 'Coloque um valor maior que zero.');
  let alvo = txt;
  if (tipo === 'item' && txt !== '*') {
    const item = catalogoItens.find((i) => i.nome.toLowerCase() === txt.toLowerCase());
    if (!item) return ($('rErro').textContent = catalogoItens.length ? 'Item não encontrado: escolha um da lista.' : 'Entre no jogo com alguma conta para carregar a lista de itens.');
    alvo = item.id;
  }
  if ($('rCond').value === 'pct' && valor >= 100) return ($('rErro').textContent = 'Use uma porcentagem abaixo de 100 (ex.: 70 = 30% mais barato que a média).');
  const r = { tipo, alvo, moeda: $('rMoeda').value };
  if ($('rCond').value === 'pct') r.pctMedia = valor; else r.max = valor;
  if (tipo === 'pokemon' && $('rShiny').checked) r.soShiny = true;
  if (regrasPreco.some((x, i) => i !== editando && JSON.stringify(x) === JSON.stringify(r))) return ($('rErro').textContent = 'Essa regra já existe.');
  if (editando != null) regrasPreco[editando] = r; // troca no mesmo lugar
  else regrasPreco.push(r);
  salvarRegras();
  limparFormRegra();
};
$('btnPrecos').onclick = async () => {
  if (!$('precos').classList.toggle('aberto')) return;
  $('celular').classList.remove('aberto'); // os painéis da direita abrem no mesmo canto
  $('lives').classList.remove('aberto');
  const info = await ipcRenderer.invoke('mercado-info');
  catalogoItens = info.itens;
  $('listaItens').innerHTML = '';
  for (const i of catalogoItens) { const o = document.createElement('option'); o.value = i.nome; $('listaItens').append(o); }
  $('rInfo').textContent = `Médias de preço conhecidas: ${info.medias} itens. Elas vêm do jogo sempre que você abre o Mercado > Itens em alguma conta; regras de "% da média" só valem para itens com média.`;
  ajustarFormRegra();
  pintarRegras();
};
ipcRenderer.invoke('mercado-info').then((info) => { catalogoItens = info.itens; });
salvarRegras(); // manda as regras salvas pro main ao abrir
