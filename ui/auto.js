// 🤖 Automação: a tela só mostra e salva a configuração (main.js → ajustes.json). Quem decide e age é o main (automacao.js).
// Cada campo diz o caminho dele na configuração em data-a (ex.: "repor.bola.min").
const camposAuto = () => [...document.querySelectorAll('#auto [data-a]')];
const caminho = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);
function pintarAuto(cfg) {
  for (const el of camposAuto()) {
    const v = caminho(cfg, el.dataset.a);
    if (el.type === 'checkbox') el.checked = v === true; else el.value = v ?? '';
  }
}
$('auto').onchange = async () => {
  const cfg = {};
  for (const el of camposAuto()) {
    const ks = el.dataset.a.split('.');
    const pai = ks.slice(0, -1).reduce((o, k) => (o[k] ??= {}), cfg);
    pai[ks.at(-1)] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Number(el.value) : el.value;
  }
  pintarAuto(await ipcRenderer.invoke('auto-salvar', cfg)); // volta corrigido (ex.: máx menor que o mín)
};
$('btnAuto').onclick = async () => { if (alternarPainel('auto')) pintarAuto(await ipcRenderer.invoke('auto-ler')); };
