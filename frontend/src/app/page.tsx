import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requisitarApi } from '../infraestrutura/api';
import { exigirUsuario, obterTokenSessao } from '../infraestrutura/sessao';
import { Navegacao } from './navegacao';
import { Rodape } from './rodape';
import { MarcaDado } from './marca-dado';

function IconeEscudo() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6l-7-3Z" />
      <path d="M9.5 12.2 11.3 14l3.4-3.6" />
    </svg>
  );
}

export default async function PaginaInicial() {
  const usuario = await exigirUsuario();
  const token = await obterTokenSessao();
  const respostaFicha = await requisitarApi('/sheets/me', undefined, token).catch(() => null);
  const corpoFicha = respostaFicha?.ok
    ? await respostaFicha.json() as { hasSheet?: boolean }
    : null;
  if (usuario.role !== 'admin' && corpoFicha?.hasSheet === false) {
    redirect('/dnd/minha-ficha/editar?primeira=1');
  }
  const primeiroNome = usuario.name.trim().split(/\s+/)[0] ?? usuario.name;

  return (
    <main>
      <Navegacao usuario={usuario} secao="inicio" />
      <header>
        <p className="rotulo-secao">Área autenticada</p>
        <h1>Olá, {primeiroNome}</h1>
        <p className="introducao">Escolha para onde quer ir.</p>
      </header>

      <div className="grade-atalhos">
        <Link href="/dnd" className="cartao-atalho">
          <span className="icone"><MarcaDado /></span>
          <span className="titulo">D&D</span>
          <span className="descricao">Área de jogo: sua ficha, campanhas e personagens.</span>
        </Link>
        {usuario.role === 'admin' && (
          <Link href="/admin" className="cartao-atalho">
            <span className="icone"><IconeEscudo /></span>
            <span className="titulo">Administração</span>
            <span className="descricao">Crie contas e gerencie os usuários da plataforma.</span>
          </Link>
        )}
      </div>

      <section className="painel" aria-labelledby="titulo-conta">
        <h2 id="titulo-conta">Sua conta</h2>
        <dl className="resumo-conta">
          <div><dt>E-mail</dt><dd>{usuario.email}</dd></div>
          <div><dt>Perfil</dt><dd>{usuario.role === 'admin' ? 'Administrador' : 'Usuário'}</dd></div>
        </dl>
      </section>

      <Rodape />
    </main>
  );
}
