// 🔁 Migrar: o código que leva as contas e as configurações do MultiIdle pra outro PC.
// O código vale como a senha das contas (leva a sessão do jogo), então sai criptografado com uma senha
// que a pessoa escolhe: scrypt (lento de propósito, contra chute de senha) + AES-256-GCM (não deixa
// alterar o código sem a senha). Formato: "MI1." + base64url(sal 16 | iv 12 | tag 16 | dados comprimidos).
const crypto = require('crypto');
const zlib = require('zlib');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

const PREFIXO = 'MI1.';
const SENHA_MIN = 8;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
// o que o jogo guarda de cada conta: a sessão (nick + token), o id do aparelho e as opções do jogo
const CHAVES_JOGO = /^(sessao|id-dispositivo|nick|cfg-.+)$/;

const chave = (senha, sal) => scrypt(String(senha).normalize('NFC'), sal, 32, SCRYPT);

async function empacotar(dados, senha) {
  if (String(senha ?? '').length < SENHA_MIN) throw new Error(`A senha precisa ter pelo menos ${SENHA_MIN} caracteres.`);
  const sal = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', await chave(senha, sal), iv);
  const cifrado = Buffer.concat([c.update(zlib.deflateRawSync(JSON.stringify(dados))), c.final()]);
  return PREFIXO + Buffer.concat([sal, iv, c.getAuthTag(), cifrado]).toString('base64url');
}

async function desempacotar(codigo, senha) {
  const texto = String(codigo ?? '').replace(/\s+/g, ''); // colado com quebra de linha
  if (!texto.startsWith(PREFIXO)) throw new Error('Isso não é um código do 🔁 Migrar do MultiIdle.');
  const b = Buffer.from(texto.slice(PREFIXO.length), 'base64url');
  if (b.length < 45) throw new Error('Código incompleto: copie ele inteiro.');
  const d = crypto.createDecipheriv('aes-256-gcm', await chave(senha, b.subarray(0, 16)), b.subarray(16, 28));
  d.setAuthTag(b.subarray(28, 44));
  let claro;
  try { claro = Buffer.concat([d.update(b.subarray(44)), d.final()]); }
  catch { throw new Error('Senha errada, ou o código não foi copiado inteiro.'); }
  const dados = JSON.parse(zlib.inflateRawSync(claro).toString());
  if (dados?.v !== 1) throw new Error('Código de uma versão mais nova do MultiIdle: atualize este PC antes.');
  return dados;
}

// o que mostrar antes de importar: de quando é e quais contas vêm
const resumo = (dados) => ({
  criado: dados.criado,
  contas: Object.entries(dados.contas ?? {}).map(([conta, ls]) => {
    let nick = null;
    try { nick = JSON.parse(ls.sessao ?? 'null')?.nick ?? null; } catch {}
    return { conta: Number(conta), nick: nick ?? ls.nick ?? null };
  }),
});

module.exports = { empacotar, desempacotar, resumo, CHAVES_JOGO, SENHA_MIN };

if (require.main === module) {
  const assert = require('assert');
  (async () => {
    const dados = { v: 1, criado: '2026-12-20T21:00:00Z', contas: { 1: { sessao: '{"nick":"Ash","token":"abc"}', 'id-dispositivo': 'd-123' } }, app: { fps: '10' }, ajustes: { semDormir: true } };
    const codigo = await empacotar(dados, 'senha-boa');
    assert.ok(codigo.startsWith('MI1.'));
    assert.ok(!codigo.includes('abc') && !Buffer.from(codigo.slice(4), 'base64url').includes('Ash'), 'o token não pode aparecer no código');
    assert.deepStrictEqual(await desempacotar(codigo.replace(/(.{40})/g, '$1\n'), 'senha-boa'), dados); // colado com quebras
    await assert.rejects(desempacotar(codigo, 'senha-ruim'), /Senha errada/);
    const mexido = codigo.slice(0, -3) + (codigo.at(-3) === 'A' ? 'B' : 'A') + codigo.slice(-2);
    await assert.rejects(desempacotar(mexido, 'senha-boa'), /Senha errada/); // alterado = recusado
    await assert.rejects(desempacotar('oi', 'senha-boa'), /não é um código/);
    await assert.rejects(empacotar(dados, 'curta'), /pelo menos 8/);
    assert.notStrictEqual(await empacotar(dados, 'senha-boa'), codigo); // sal novo a cada código
    assert.deepStrictEqual(resumo(dados), { criado: dados.criado, contas: [{ conta: 1, nick: 'Ash' }] });
    assert.ok(CHAVES_JOGO.test('sessao') && CHAVES_JOGO.test('cfg-economia') && !CHAVES_JOGO.test('sessao-hunt:ash'));
    console.log('ok');
  })().catch((e) => { console.error(e); process.exit(1); });
}
