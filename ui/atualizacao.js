// Atualização do MultiIdle (a lógica fica no main.js).

function pintarUpdate(u) {
  if (u.atual) $('versao').textContent = 'v' + u.atual;
  const b = $('btnUpdate');
  b.classList.toggle('oculto', !['baixando', 'pronto'].includes(u.estado));
  b.disabled = u.estado !== 'pronto';
  if (u.estado === 'baixando') b.textContent = `⬇️ Baixando v${u.versao ?? ''}${u.pct ? ` (${u.pct}%)` : ''}`;
  if (u.estado === 'pronto') b.textContent = `🔄 Atualizar para v${u.versao}`;
  const msg = { 'em-dia': '✅ Você já está na versão mais recente do MultiIdle', procurando: '🔎 Procurando atualização…',
    dev: 'ℹ️ Rodando pelo MultiIdle.bat (modo desenvolvimento): atualização automática só no app instalado',
    erro: u.manual ? `⚠️ Não deu pra procurar atualização: ${u.erro ?? ''}` : null }[u.estado];
  if (msg) $('ultimo').textContent = msg;
}
ipcRenderer.invoke('update-info').then(pintarUpdate);
ipcRenderer.on('update', (_, u) => pintarUpdate(u));
$('versao').onclick = () => ipcRenderer.send('update-checar');
$('btnUpdate').onclick = () => {
  $('btnUpdate').disabled = true;
  $('btnUpdate').textContent = '🔄 Atualizando… o MultiIdle já volta';
  ipcRenderer.send('update-instalar');
};
