// Celular: painel na rede de casa e pelo Tailscale (servidor fica no remoto.js).

enviarPrefs();
async function pintarCelular() {
  const r = await ipcRenderer.invoke('remoto-info');
  $('painelLigado').checked = r.painel;
  $('painelOn').classList.toggle('oculto', !r.painel);
  $('tsOn').classList.toggle('oculto', !r.tailscale);
  $('tsOff').classList.toggle('oculto', !!r.tailscale);
  $('qrTs').src = r.qrTailscale ?? '';
  $('linkTs').textContent = r.tailscale ?? '';
  $('qrPainel').src = r.qr ?? '';
  $('linksPainel').innerHTML = '';
  for (const l of r.links) {
    const c = document.createElement('code');
    c.className = 'vao';
    c.textContent = l;
    $('linksPainel').append(c);
  }
  $('erroPainel').textContent = r.erro ? `Painel fora do ar: ${r.erro}` : r.links.length || r.tailscale ? '' : 'PC sem rede local.';
}
$('btnCelular').onclick = () => { $('precos').classList.remove('aberto'); $('lives').classList.remove('aberto'); if ($('celular').classList.toggle('aberto')) pintarCelular(); };
$('painelLigado').onchange = async (e) => {
  await ipcRenderer.invoke('painel-ligar', e.target.checked);
  setTimeout(pintarCelular, 300); // dá tempo do servidor subir (ou acusar porta ocupada)
};
