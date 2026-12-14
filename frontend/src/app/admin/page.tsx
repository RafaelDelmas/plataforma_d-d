import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../../infraestrutura/api';
import { exigirUsuario, obterTokenSessao, type Usuario } from '../../infraestrutura/sessao';
import { Navegacao } from '../navegacao';
import { Rodape } from '../rodape';
import { alternarMestre } from './acoes';
import { FormularioSenhaUsuario } from './formulario-senha';
import { FormularioUsuario } from './formulario-usuario';

export const metadata: Metadata = { title: 'Administração | Plataforma Jogos' };

export default async function PaginaAdmin() {
  const usuario = await exigirUsuario();
  if (usuario.role !== 'admin') redirect('/');

  const resposta = await requisitarApi('/admin/users', undefined, await obterTokenSessao()).catch(() => null);
  if (resposta?.status === 401) redirect('/login');
  if (resposta?.status === 403) redirect('/');
  const contas: Usuario[] | null = resposta?.ok ? await resposta.json() : null;

  return (
    <main className="pagina-admin">
      <Navegacao usuario={usuario} secao="admin" />
      <header>
        <p className="rotulo-secao">Área administrativa</p>
        <h1>Usuários</h1>
        <p className="introducao">Crie contas e defina a senha inicial. Não há cadastro público.</p>
      </header>
      <div className="grade-admin">
        <section className="painel" aria-labelledby="titulo-cadastro">
          <h2 id="titulo-cadastro">Novo usuário</h2>
          <FormularioUsuario />
        </section>
        <section className="painel" aria-labelledby="titulo-contas">
          <h2 id="titulo-contas">
            Contas cadastradas
            {contas && <span className="contador">{contas.length}</span>}
          </h2>
          {contas ? (
            <ul>
              {contas.map((conta) => (
                <li key={conta.id}>
                  <span className="detalhes-conta"><strong>{conta.name}</strong><small>{conta.email}</small></span>
                  <span className="selo-perfil">
                    {conta.role === 'admin' ? 'Administrador' : conta.isMaster ? 'Mestre' : 'Usuário'}
                  </span>
                  {conta.role === 'user' && (
                    <form action={alternarMestre.bind(null, conta.id, !conta.isMaster)}>
                      <button type="submit" className="botao-secundario">
                        {conta.isMaster ? 'Remover mestrado' : 'Tornar mestre'}
                      </button>
                    </form>
                  )}
                  <FormularioSenhaUsuario usuarioId={conta.id} nome={conta.name} />
                </li>
              ))}
            </ul>
          ) : <p className="aviso erro">Não foi possível carregar as contas.</p>}
        </section>
      </div>
      <Rodape />
    </main>
  );
}
