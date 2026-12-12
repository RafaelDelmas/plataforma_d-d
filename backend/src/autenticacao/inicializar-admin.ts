import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { eq, sql } from 'drizzle-orm';
import { criarConexaoBanco } from '../banco/cliente.js';
import { usuarios } from '../banco/esquema.js';
import { CriarUsuarioDto } from './credenciais.dto.js';
import { gerarHashSenha } from './senha.js';

const { banco, poolConexoes } = criarConexaoBanco();

try {
  await banco.transaction(async (transacao) => {
    await transacao.execute(sql`select pg_advisory_xact_lock(52030101)`);
    const [adminExistente] = await transacao.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.perfil, 'admin'))
      .orderBy(usuarios.criadoEm, usuarios.id).limit(1);

    if (adminExistente) {
      console.log('Administrador inicial já configurado.');
      return;
    }

    const dados = plainToInstance(CriarUsuarioDto, {
      name: 'Administrador', email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD,
    });
    if ((await validate(dados)).length) {
      throw new Error('Configure ADMIN_EMAIL e ADMIN_PASSWORD (15 a 128 caracteres) para criar o primeiro administrador.');
    }
    const [adminCriado] = await transacao.insert(usuarios).values({
      nome: dados.name, email: dados.email, hashSenha: await gerarHashSenha(dados.password), perfil: 'admin',
    }).onConflictDoNothing({ target: usuarios.email }).returning({ id: usuarios.id });
    if (!adminCriado) throw new Error('ADMIN_EMAIL coincide com uma conta existente. Escolha outro endereço.');
    console.log('Administrador inicial criado.');
  });
} finally {
  await poolConexoes.end();
}
