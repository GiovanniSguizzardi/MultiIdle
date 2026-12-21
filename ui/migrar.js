// 🔁 Migrar: gera o código com as contas e as configurações (a criptografia fica no main, migrar.js) e importa
// o código de outro PC. Importar grava as sessões nas páginas do jogo, troca as configurações e recarrega tudo.
const mgMsg = (id, texto, erro = false) => { $(id).textContent = texto; $(id).classList.toggle('erro', erro); };
const nomesContas = (contas) => contas.map((c) => `Conta ${c.conta}: ${c.nick ? escHtml(c.nick) : '(sem nick)'}`).join('<br>');

$('btnMigrar').onclick = () => {
  if (!$('migrar').classList.toggle('aberto')) return;
  $('lives').classList.remove('aberto');
  $('precos').classList.remove('aberto');
};

$('mgGerar').onclick = async () => {
  mgMsg('mgMsgGerar', 'Gerando…');
  $('mgGerar').disabled = true;
  const appLs = Object.fromEntries(Object.entries(localStorage));
  const r = await ipcRenderer.invoke('migrar-exportar', { senha: $('mgSenha').value, appLs });
  $('mgGerar').disabled = false;
  if (r.erro) return mgMsg('mgMsgGerar', r.erro, true);
  $('mgCodigo').value = r.codigo;
  $('mgCodigo').classList.remove('oculto');
  $('mgCopiar').classList.remove('oculto');
  $('mgMsgGerar').innerHTML = `Código pronto, com ${r.contas.length} conta(s):<br>${nomesContas(r.contas)}`;
  $('mgMsgGerar').classList.remove('erro');
};
$('mgCopiar').onclick = async () => {
  await navigator.clipboard.writeText($('mgCodigo').value).catch(() => { $('mgCodigo').select(); document.execCommand('copy'); });
  $('mgCopiar').textContent = '✔ Copiado';
  setTimeout(() => { $('mgCopiar').textContent = '📋 Copiar código'; }, 2000);
};

// mexeu no código ou na senha: precisa conferir de novo
const mgReset = () => { $('mgImportar').classList.add('oculto'); $('mgResumo').innerHTML = ''; mgMsg('mgMsg', ''); };
$('mgColar').oninput = mgReset;
$('mgSenha2').oninput = mgReset;
const pedidoMigrar = () => ({ codigo: $('mgColar').value, senha: $('mgSenha2').value });

$('mgConferir').onclick = async () => {
  mgReset();
  mgMsg('mgMsg', 'Abrindo o código…');
  const r = await ipcRenderer.invoke('migrar-conferir', pedidoMigrar());
  if (r.erro) return mgMsg('mgMsg', r.erro, true);
  mgMsg('mgMsg', '');
  const quando = r.criado ? new Date(r.criado).toLocaleString('pt-BR') : '?';
  $('mgResumo').innerHTML = `<p>Código de ${escHtml(quando)}. Vai substituir neste PC:<br>${nomesContas(r.contas)}</p>`;
  $('mgImportar').classList.remove('oculto');
};
$('mgImportar').onclick = async () => {
  $('mgImportar').disabled = true;
  const r = await ipcRenderer.invoke('migrar-importar', pedidoMigrar());
  $('mgImportar').disabled = false;
  if (r.erro) return mgMsg('mgMsg', r.erro, true);
  localStorage.clear();
  for (const [k, v] of Object.entries(r.app)) if (typeof v === 'string') localStorage.setItem(k, v);
  ipcRenderer.send('migrar-pronto');
  mgMsg('mgMsg', `Pronto! ${r.contas.length} conta(s) importada(s). Recarregando…`);
  setTimeout(() => location.reload(), 1500);
};
