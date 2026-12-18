'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FormularioAnotacoes } from './formulario-anotacoes';
import { PainelInventario } from './painel-inventario';
import { PainelMoedas } from './painel-moedas';
import { PainelUsosPoderes } from './painel-usos-poderes';
import { useSocketMesa, type EventoDescanso } from './tempo-real/conexao';
import type { ConteudoFicha, Moedas } from './dados-ficha';
import type { ItemInventario } from './dados-itens';

export const EVENTO_ABRIR_EDICAO_RAPIDA = 'edicao-rapida:abrir';

type Props = {
  sessaoId: string;
  sessaoNome: string;
  usuarioId: string;
  moedas: Moedas;
  poderes: ConteudoFicha['powers'];
  itens: ItemInventario[];
  notas: string;
};

/**
 * Edição rápida durante a sessão ativa (pensada para o celular): um único
 * botão abre um painel com moedas, usos de magias/poderes, inventário/
 * equipamento e anotações. Tudo grava direto, sem passar pela aprovação da
 * ficha — o restante da ficha continua só pelo formulário completo.
 */
export function EdicaoRapida({
  sessaoId,
  sessaoNome,
  usuarioId,
  moedas,
  poderes,
  itens,
  notas,
}: Props) {
  const [aberto, setAberto] = useState(false);
  const router = useRouter();
  const socket = useSocketMesa();

  // O atalho fixo da ficha (AtalhosFicha) dispara este evento para abrir o painel.
  useEffect(() => {
    function abrir() {
      setAberto(true);
    }
    window.addEventListener(EVENTO_ABRIR_EDICAO_RAPIDA, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_EDICAO_RAPIDA, abrir);
  }, []);

  useEffect(() => {
    if (!aberto) return;
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') setAberto(false);
    }
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', aoTeclar);
    return () => {
      document.body.style.overflow = overflowAnterior;
      window.removeEventListener('keydown', aoTeclar);
    };
  }, [aberto]);

  // Descanso aplicado pelo mestre: recarrega a ficha para refletir os usos restaurados.
  useEffect(() => {
    if (!socket) return;
    const aoDescanso = (evento: EventoDescanso) => {
      if (evento.sessaoId !== sessaoId) return;
      router.refresh();
    };
    socket.on('mesa:descanso', aoDescanso);
    return () => {
      socket.off('mesa:descanso', aoDescanso);
    };
  }, [socket, sessaoId, router]);

  return (
    <>
      <button
        type="button"
        className="botao-dnd edicao-rapida-botao"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        onClick={() => setAberto(true)}
      >
        ⚡ Edição rápida
      </button>

      {aberto && (
        <div
          className="edicao-rapida-fundo"
          role="presentation"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) setAberto(false);
          }}
        >
          <div
            className="edicao-rapida-caixa"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-edicao-rapida"
          >
            <header className="edicao-rapida-topo">
              <div className="edicao-rapida-titulos">
                <p className="edicao-rapida-rotulo">Sessão ao vivo · {sessaoNome}</p>
                <h2 id="titulo-edicao-rapida">Edição rápida</h2>
                <p className="edicao-rapida-descricao">
                  Edite só o estado de jogo: equipamentos, inventário, moedas, anotações e usos de
                  magias/poderes. As mudanças valem na hora, sem aprovação da ficha.
                </p>
              </div>
              <button
                type="button"
                className="modal-arquivo-fechar"
                aria-label="Fechar edição rápida"
                onClick={() => setAberto(false)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>

            <div className="edicao-rapida-corpo">
              <section className="edicao-rapida-secao" aria-labelledby="edicao-rapida-moedas">
                <h3 id="edicao-rapida-moedas">🪙 Moedas (ouro e prata)</h3>
                <PainelMoedas moedas={moedas} podeEditar />
              </section>

              <section className="edicao-rapida-secao" aria-labelledby="edicao-rapida-poderes">
                <h3 id="edicao-rapida-poderes">✨ Magias e poderes</h3>
                <PainelUsosPoderes poderes={poderes} />
              </section>

              <section className="edicao-rapida-secao" aria-labelledby="edicao-rapida-equipamentos">
                <h3 id="edicao-rapida-equipamentos">⚔️ Equipamentos</h3>
                <PainelInventario
                  itens={itens}
                  escopo="equipamentos"
                  podeEditar
                  donoId={usuarioId}
                  sessaoId={sessaoId}
                  titulo="Equipamentos"
                  idTitulo="titulo-equipamentos-edicao-rapida"
                  descricao="Armas, armaduras e escudos. Marque o que está equipado; o restante fica na reserva. Tudo salva direto na sessão."
                />
              </section>

              <section className="edicao-rapida-secao" aria-labelledby="edicao-rapida-inventario">
                <h3 id="edicao-rapida-inventario">🎒 Inventário geral/outros itens</h3>
                <PainelInventario
                  itens={itens}
                  escopo="inventario"
                  podeEditar
                  donoId={usuarioId}
                  sessaoId={sessaoId}
                  titulo="Inventário geral/outros itens"
                  idTitulo="titulo-inventario-edicao-rapida"
                  descricao="Poções e itens diversos. Adicione, edite ou remova sem sair da edição rápida; tudo salva direto na sessão."
                />
              </section>

              <section className="edicao-rapida-secao" aria-labelledby="edicao-rapida-anotacoes">
                <h3 id="edicao-rapida-anotacoes">📝 Anotações</h3>
                <FormularioAnotacoes notas={notas} />
              </section>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
