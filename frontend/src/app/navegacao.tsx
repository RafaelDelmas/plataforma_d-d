import Link from 'next/link';
import type { Usuario } from '../infraestrutura/sessao';
import { FormularioSair } from './formulario-sair';
import { MarcaDado } from './marca-dado';

function iniciais(nome: string) {
  return nome
    .trim()
    .split(/\s+/)
    .map((parte) => parte[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function Navegacao({ usuario, secao }: { usuario: Usuario; secao: 'inicio' | 'admin' }) {
  return (
    <nav className="navegacao" aria-label="Navegação principal">
      <Link href="/" className="marca">
        <MarcaDado />
        <span>Plataforma Jogos</span>
      </Link>
      <div className="links-navegacao">
        <Link href="/" aria-current={secao === 'inicio' ? 'page' : undefined}>Início</Link>
        <Link href="/dnd">D&D</Link>
        {usuario.role === 'admin' && (
          <Link href="/admin" aria-current={secao === 'admin' ? 'page' : undefined}>Administração</Link>
        )}
      </div>
      <div className="conta">
        <span className="avatar-usuario" aria-hidden="true">{iniciais(usuario.name)}</span>
        <span className="nome-usuario">{usuario.name}</span>
        <FormularioSair />
      </div>
    </nav>
  );
}
