import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const opcoes = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const formato = 'scrypt-v1';

function derivarChave(senha: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolver, rejeitar) => {
    scrypt(senha, salt, 32, opcoes, (erro, chave) => erro ? rejeitar(erro) : resolver(chave));
  });
}

export async function gerarHashSenha(senha: string) {
  const salt = randomBytes(16);
  const chave = await derivarChave(senha, salt);
  return `${formato}$${salt.toString('base64url')}$${chave.toString('base64url')}`;
}

export async function verificarSenha(senha: string, codificado?: string) {
  const [algoritmo, salt, resumo] = codificado?.split('$') ?? [];
  const formatoValido = algoritmo === formato && !!salt && !!resumo;
  const chaveEsperada = formatoValido ? Buffer.from(resumo, 'base64url') : Buffer.alloc(32);
  const chave = await derivarChave(senha, formatoValido ? Buffer.from(salt, 'base64url') : Buffer.alloc(16));
  return formatoValido && chaveEsperada.length === chave.length && timingSafeEqual(chaveEsperada, chave);
}
