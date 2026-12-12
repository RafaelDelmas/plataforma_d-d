import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { obterUsuarioAtual } from '../../infraestrutura/sessao';
import { MarcaDado } from '../marca-dado';
import { Rodape } from '../rodape';
import { FormularioLogin } from './formulario-login';

export const metadata: Metadata = { title: 'Entrar | Plataforma Jogos' };

export default async function PaginaLogin() {
  const usuario = await obterUsuarioAtual();
  if (usuario) redirect('/');

  return (
    <main className="pagina-login">
      <div className="marca-login">
        <MarcaDado />
        <span>Plataforma Jogos</span>
      </div>
      <header>
        <p className="rotulo-secao">Área de acesso</p>
        <h1>Entre na sua conta</h1>
        <p className="introducao">Use o e-mail e a senha fornecidos pelo administrador.</p>
      </header>
      <section className="painel" aria-label="Formulário de login"><FormularioLogin /></section>
      <Rodape />
    </main>
  );
}
