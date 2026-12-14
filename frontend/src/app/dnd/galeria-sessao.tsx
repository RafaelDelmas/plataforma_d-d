'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import {
  encerrarProjecaoSessao,
  excluirImagemSessao,
  projetarImagemSessao,
} from './acoes-galeria';
import type { ImagemSessao, ProjecaoSessao } from './dados-ficha';
import { useSocketMesa, type EventoGaleria, type EventoProjecao } from './tempo-real/conexao';

const LIMITE_BYTES = 6 * 1024 * 1024;

type Props = {
  sessaoId: string;
  isOwner: boolean;
  imagens: ImagemSessao[];
  projecao: ProjecaoSessao | null;
};

export function urlImagemSessao(sessaoId: string, imagemId: string) {
  return `/api/sessoes/${encodeURIComponent(sessaoId)}/imagens/${encodeURIComponent(imagemId)}/imagem`;
}

function formatarTamanho(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function GaleriaSessao({ sessaoId, isOwner, imagens, projecao }: Props) {
  const socket = useSocketMesa();
  const [lista, setLista] = useState<ImagemSessao[]>(imagens);
  const [atual, setAtual] = useState<ProjecaoSessao | null>(projecao);
  const [oculto, setOculto] = useState(false);
  const [ampliada, setAmpliada] = useState<ImagemSessao | null>(null);
  const [legenda, setLegenda] = useState('');
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [pendente, iniciar] = useTransition();
  const campoArquivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
    setLista(imagens);
  }, [imagens]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza com o estado vindo do servidor
    setAtual(projecao);
  }, [projecao]);

  useEffect(() => {
    if (!socket) return;
    const aoGaleria = (evento: EventoGaleria) => {
      if (evento.sessaoId === sessaoId) setLista(evento.images);
    };
    const aoProjecao = (evento: EventoProjecao) => {
      if (evento.sessaoId !== sessaoId) return;
      setAtual(evento.projection);
      setOculto(false);
    };
    socket.on('mesa:galeria', aoGaleria);
    socket.on('mesa:projecao', aoProjecao);
    return () => {
      socket.off('mesa:galeria', aoGaleria);
      socket.off('mesa:projecao', aoProjecao);
    };
  }, [socket, sessaoId]);

  const mostrando = Boolean(atual) && !oculto;
  const ampliando = Boolean(ampliada) && !mostrando;

  useEffect(() => {
    if (!mostrando && !ampliando) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const aoTecla = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      if (mostrando) setOculto(true);
      else setAmpliada(null);
    };
    window.addEventListener('keydown', aoTecla);
    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener('keydown', aoTecla);
    };
  }, [mostrando, ampliando]);

  async function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const arquivo = campoArquivo.current?.files?.[0];
    if (!arquivo) {
      setErro('Escolha uma imagem para enviar.');
      return;
    }
    if (arquivo.size > LIMITE_BYTES) {
      setErro('A imagem deve ter no máximo 6 MB.');
      return;
    }

    const dados = new FormData();
    dados.append('file', arquivo, arquivo.name);
    if (nome.trim()) dados.append('name', nome.trim());
    if (legenda.trim()) dados.append('caption', legenda.trim());

    setEnviando(true);
    setErro('');
    const resposta = await fetch(`/api/sessoes/${encodeURIComponent(sessaoId)}/imagens`, {
      method: 'POST',
      body: dados,
    }).catch(() => null);
    setEnviando(false);

    if (!resposta?.ok) {
      const corpo = await resposta?.json().catch(() => null) as { message?: string | string[] } | null;
      const mensagem = Array.isArray(corpo?.message) ? corpo.message.join(' ') : corpo?.message;
      setErro(mensagem || 'Não foi possível enviar a imagem.');
      return;
    }

    const criada = await resposta.json().catch(() => null) as ImagemSessao | null;
    if (criada) {
      setLista((anterior) => (anterior.some((item) => item.id === criada.id) ? anterior : [criada, ...anterior]));
    }
    setNome('');
    setLegenda('');
    if (campoArquivo.current) campoArquivo.current.value = '';
  }

  function projetar(imagemId: string) {
    setErro('');
    iniciar(async () => {
      const resultado = await projetarImagemSessao(sessaoId, imagemId);
      if (resultado.situacao === 'erro') {
        setErro(resultado.mensagem);
        return;
      }
      if (resultado.projection) setAtual(resultado.projection);
      setOculto(false);
    });
  }

  function encerrar() {
    setErro('');
    iniciar(async () => {
      const resultado = await encerrarProjecaoSessao(sessaoId);
      if (resultado.situacao === 'erro') {
        setErro(resultado.mensagem);
        return;
      }
      setAtual(null);
    });
  }

  function excluir(imagemId: string) {
    if (!window.confirm('Remover esta imagem do mural da sessão?')) return;
    setErro('');
    iniciar(async () => {
      const resultado = await excluirImagemSessao(sessaoId, imagemId);
      if (resultado.situacao === 'erro') {
        setErro(resultado.mensagem);
        return;
      }
      if (resultado.images) setLista(resultado.images);
      if (resultado.projection !== undefined) setAtual(resultado.projection ?? null);
    });
  }

  return (
    <section className="painel-dnd galeria-sessao" aria-labelledby="titulo-galeria">
      <h2 id="titulo-galeria">
        Projetor de imagens <span className="chip-status active">ao vivo</span>
      </h2>
      <p className="texto-dnd">
        {isOwner
          ? 'Monte o mural com mapas, retratos, pistas e handouts. A qualquer momento, coloque uma imagem no telão — ela abre na tela de todos os jogadores na hora.'
          : 'O mestre prepara o mural e, quando quiser, exibe uma imagem no telão. Ela aparece aqui automaticamente, sem precisar recarregar a página.'}
      </p>

      {isOwner && (
        <form className="formulario-galeria" onSubmit={enviar}>
          <label className="campo">
            <span>Nova imagem (PNG, JPEG, WEBP ou GIF · até 6 MB)</span>
            <input
              ref={campoArquivo}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={() => setErro('')}
            />
          </label>
          <div className="galeria-campos">
            <label className="campo">
              <span>Nome (opcional)</span>
              <input
                value={nome}
                maxLength={120}
                placeholder="Ex.: Taverna do Javali"
                onChange={(evento) => setNome(evento.target.value)}
              />
            </label>
            <label className="campo">
              <span>Legenda (opcional)</span>
              <input
                value={legenda}
                maxLength={200}
                placeholder="Ex.: O mapa que o taverneiro entregou"
                onChange={(evento) => setLegenda(evento.target.value)}
              />
            </label>
          </div>
          <div className="acoes-formulario">
            <button type="submit" className="botao-dnd" disabled={enviando}>
              {enviando ? 'Enviando…' : 'Enviar para o mural'}
            </button>
            <span className="texto-dnd">A imagem fica disponível só para os participantes desta sessão.</span>
          </div>
        </form>
      )}

      {atual && (
        <div className="projecao-atual">
          <img src={urlImagemSessao(sessaoId, atual.imageId)} alt="" loading="lazy" decoding="async" />
          <div className="projecao-atual-info">
            <span className="projecao-selo"><span className="ponto-ao-vivo" aria-hidden="true" /> No telão</span>
            <strong>{atual.name}</strong>
            {atual.caption && <small>{atual.caption}</small>}
          </div>
          <div className="galeria-acoes">
            <button type="button" onClick={() => setOculto(false)}>Reabrir</button>
            {isOwner && (
              <button type="button" className="perigo" onClick={encerrar} disabled={pendente}>
                Encerrar
              </button>
            )}
          </div>
        </div>
      )}

      {lista.length > 0 ? (
        <ul className="galeria-grade">
          {lista.map((imagem) => {
            const noTelao = atual?.imageId === imagem.id;
            return (
              <li key={imagem.id} className={`cartao-imagem-sessao${noTelao ? ' no-telao' : ''}`}>
                <button
                  type="button"
                  className="galeria-miniatura"
                  onClick={() => setAmpliada(imagem)}
                  aria-label={`Ver ${imagem.name} em tamanho maior`}
                >
                  <img src={urlImagemSessao(sessaoId, imagem.id)} alt={imagem.name} loading="lazy" decoding="async" />
                  {noTelao && <span className="selo-telao">No telão</span>}
                </button>
                <div className="galeria-info">
                  <strong>{imagem.name}</strong>
                  {imagem.caption && <small>{imagem.caption}</small>}
                  <span className="galeria-meta">{formatarTamanho(imagem.size)}</span>
                </div>
                {isOwner && (
                  <div className="galeria-acoes">
                    <button
                      type="button"
                      onClick={() => projetar(imagem.id)}
                      disabled={pendente || noTelao}
                    >
                      {noTelao ? 'Em exibição' : 'Projetar'}
                    </button>
                    <button
                      type="button"
                      className="perigo"
                      onClick={() => excluir(imagem.id)}
                      disabled={pendente}
                    >
                      Excluir
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="estado-vazio">
          <strong>O mural está vazio.</strong>
          <span>
            {isOwner
              ? 'Envie a primeira imagem para começar a exibir para o grupo.'
              : 'O mestre ainda não adicionou imagens a esta mesa.'}
          </span>
        </div>
      )}

      <p className={`aviso ${erro ? 'erro' : ''}`} aria-live="polite">{erro}</p>

      {mostrando && atual && (
        <div
          className="projecao-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Imagem no telão: ${atual.name}`}
        >
          <div className="projecao-quadro">
            <div className="projecao-topo">
              <span className="projecao-selo"><span className="ponto-ao-vivo" aria-hidden="true" /> No telão</span>
              <strong>{atual.name}</strong>
              <button
                type="button"
                className="projecao-fechar"
                onClick={() => setOculto(true)}
                aria-label="Minimizar imagem"
              >
                ×
              </button>
            </div>
            <img
              className="projecao-imagem"
              src={urlImagemSessao(sessaoId, atual.imageId)}
              alt={atual.name}
              decoding="async"
              fetchPriority="high"
              draggable={false}
            />
            {atual.caption && <p className="projecao-legenda">{atual.caption}</p>}
            <div className="projecao-acoes">
              {isOwner ? (
                <>
                  <button type="button" className="botao-dnd" onClick={encerrar} disabled={pendente}>
                    Encerrar projeção
                  </button>
                  <span className="projecao-dica">A mesa continua rodando; encerre quando quiser voltar ao painel.</span>
                </>
              ) : (
                <>
                  <button type="button" className="botao-dnd-secundario" onClick={() => setOculto(true)}>
                    Fechar
                  </button>
                  <span className="projecao-dica">O mestre está exibindo esta imagem. Você pode fechar e reabrir pelo mural.</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {ampliando && ampliada && (
        <div
          className="projecao-overlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Imagem do mural: ${ampliada.name}`}
        >
          <div className="projecao-quadro">
            <div className="projecao-topo">
              <span className="projecao-selo">Mural</span>
              <strong>{ampliada.name}</strong>
              <button
                type="button"
                className="projecao-fechar"
                onClick={() => setAmpliada(null)}
                aria-label="Fechar imagem"
              >
                ×
              </button>
            </div>
            <img
              className="projecao-imagem"
              src={urlImagemSessao(sessaoId, ampliada.id)}
              alt={ampliada.name}
              decoding="async"
              draggable={false}
            />
            {ampliada.caption && <p className="projecao-legenda">{ampliada.caption}</p>}
            <div className="projecao-acoes">
              <button type="button" className="botao-dnd-secundario" onClick={() => setAmpliada(null)}>
                Fechar
              </button>
              {isOwner && (
                <button type="button" className="botao-dnd" onClick={() => projetar(ampliada.id)} disabled={pendente}>
                  Projetar para todos
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
