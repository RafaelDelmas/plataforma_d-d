import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { eq, sql } from 'drizzle-orm';
import { criarConexaoBanco } from '../banco/cliente.js';
import { usuarios } from '../banco/esquema.js';
import { CriarUsuarioDto } from './credenciais.dto.js';
import { gerarHashSenha } from './senha.js';

const { banco, poolConexoes } = criarConexaoBanco();

console.log('[ADMIN-BOOT] ADMIN_EMAIL:', process.env.ADMIN_EMAIL ?? '<não definido>');
console.log('[ADMIN-BOOT] ADMIN_PASSWORD definido:', !!process.env.ADMIN_PASSWORD);
try {
  await banco.transaction(async (transacao) => {
    await transacao.execute(sql`select pg_advisory_xact_lock(52030101)`);
    const [adminExistente] = await transacao.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.perfil, 'admin'))
      .orderBy(usuarios.criadoEm, usuarios.id).limit(1);

    if (adminExistente) {
      console.log('[ADMIN-BOOT] Administrador já existe (id:', adminExistente.id, '). Nenhuma ação necessária.');
      return;
    }

    const dados = plainToInstance(CriarUsuarioDto, {
      name: 'Administrador', email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
    });
    const errosValidacao = await validate(dados);
    if (errosValidacao.length) {
      console.log('[ADMIN-BOOT] Erros de validação:', JSON.stringify(errosValidacao.map(e => ({ campo: e.property, restricoes: e.constraints }))));
      throw new Error('Configure ADMIN_EMAIL e ADMIN_PASSWORD (15 a 128 caracteres) para criar o primeiro administrador.');
    }
    console.log('[ADMIN-BOOT] Criando administrador com email:', dados.email);
    const [adminCriado] = await transacao.insert(usuarios).values({
      nome: dados.name, email: dados.email, hashSenha: await gerarHashSenha(dados.password), perfil: 'admin',
    }).onConflictDoNothing({ target: usuarios.email }).returning({ id: usuarios.id });
    if (!adminCriado) throw new Error('ADMIN_EMAIL coincide com uma conta existente. Escolha outro endereço.');
    console.log('[ADMIN-BOOT] Administrador inicial criado com id:', adminCriado.id);
  });
} catch (erro) {
  console.log('[ADMIN-BOOT] Falha ao criar administrador:', erro instanceof Error ? erro.message : String(erro));
} finally {
  await poolConexoes.end();
}
