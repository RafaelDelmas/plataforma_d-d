'use client';

import { useEffect, useRef, useState } from 'react';
import type { SpritePersonalizado } from '../../dados-ficha';

/**
 * Biblioteca de sprites personalizados do usuário. Envia as imagens para a API
 * (que grava no S3 quando configurado ou em disco sob public/) e devolve o
 * sprite escolhido para o editor colocar no mapa.
 */
export function GerenciadorSpritesMapa({
  selecionadoId,
  onSelecionar,
}: {
  selecionadoId: string | null;
  onSelecionar: (sprite: SpritePersonalizado | null) => void;
}) {
  const [sprites, setSprites] = useState<SpritePersonalizado[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [nome, setNome] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const arquivoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const resposta = await fetch('/api/sprites').catch(() => null);
      if (!ativo) return;
      if (resposta?.ok) {
        const lista = await resposta.json().catch(() => []) as SpritePersonalizado[];
        setSprites(Array.isArray(lista) ? lista : []);
      }
      setCarregando(false);
    })();
    return () => { ativo = false; };
  }, []);

  const enviar = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const arquivo = arquivoRef.current?.files?.[0];
    if (!arquivo) {
      setErro('Selecione uma imagem (PNG, JPEG, WEBP ou GIF).');
      return;
    }
    setErro('');
    setEnviando(true);
    const dados = new FormData();
    dados.append('file', arquivo, arquivo.name || 'sprite');
    if (nome.trim()) dados.append('name', nome.trim());

    const resposta = await fetch('/api/sprites', { method: 'POST', body: dados }).catch(() => null);
    setEnviando(false);
    if (!resposta?.ok) {
      const corpo = await resposta?.json().catch(() => null) as { message?: string | string[] } | null | undefined;
      const mensagem = Array.isArray(corpo?.message)
        ? corpo.message.join(' ')
        : corpo?.message;
      setErro(mensagem || 'Não foi possível enviar o sprite.');
      return;
    }

    const criado = await resposta.json().catch(() => null) as SpritePersonalizado | null;
    if (!criado) {
      setErro('O servidor não devolveu o sprite criado.');
      return;
    }
    setSprites((atual) => [criado, ...atual]);
    setNome('');
    if (arquivoRef.current) arquivoRef.current.value = '';
    onSelecionar(criado);
  };

  const excluir = async (id: string) => {
    const resposta = await fetch(`/api/sprites/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => null);
    if (!resposta?.ok) return;
    setSprites((atual) => atual.filter((sprite) => sprite.id !== id));
    if (selecionadoId === id) onSelecionar(null);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.35rem',
        border: '1px solid var(--dnd-borda)',
        padding: '0.35rem 0.45rem',
        background: 'var(--dnd-superficie)',
        borderRadius: '6px',
        minWidth: 220,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.75rem', color: 'var(--dnd-texto-suave)' }}>Sprites próprios:</span>
        {carregando && <span style={{ fontSize: '0.72rem', color: 'var(--dnd-texto-suave)' }}>carregando…</span>}
        {!carregando && sprites.length === 0 && (
          <span style={{ fontSize: '0.72rem', color: 'var(--dnd-texto-suave)' }}>nenhum ainda</span>
        )}
        {sprites.map((sprite) => {
          const ativo = selecionadoId === sprite.id;
          return (
            <div key={sprite.id} style={{ position: 'relative', display: 'inline-block' }}>
              <button
                type="button"
                onClick={() => onSelecionar(ativo ? null : sprite)}
                title={sprite.name}
                style={{
                  width: 38,
                  height: 38,
                  padding: 2,
                  border: ativo ? '2px solid var(--dnd-ouro)' : '1px solid var(--dnd-borda)',
                  borderRadius: 6,
                  background: ativo ? 'rgb(232 185 85 / 0.15)' : 'rgba(255,255,255,0.05)',
                  cursor: 'pointer',
                  lineHeight: 0,
                }}
              >
                <img
                  src={`/api/sprites/${sprite.id}/imagem`}
                  alt={sprite.name}
                  width={32}
                  height={32}
                  style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                />
              </button>
              <button
                type="button"
                onClick={() => excluir(sprite.id)}
                title={`Excluir “${sprite.name}”`}
                style={{
                  position: 'absolute',
                  top: -6,
                  right: -6,
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  border: 'none',
                  background: '#b91c1c',
                  color: '#fff',
                  fontSize: 11,
                  lineHeight: '16px',
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>

      <form onSubmit={enviar} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'wrap' }}>
        <input
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
          placeholder="Nome do sprite"
          maxLength={120}
          style={{ width: 118, fontSize: '0.75rem', padding: '0.15rem 0.3rem' }}
        />
        <input
          ref={arquivoRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          aria-label="Arquivo do sprite"
          style={{ fontSize: '0.7rem', maxWidth: 168 }}
        />
        <button
          type="submit"
          disabled={enviando}
          style={{
            padding: '0.15rem 0.5rem',
            fontSize: '0.75rem',
            border: '1px solid var(--dnd-ouro)',
            borderRadius: 6,
            background: 'transparent',
            color: 'var(--dnd-ouro)',
            cursor: enviando ? 'not-allowed' : 'pointer',
          }}
        >
          {enviando ? 'Enviando…' : 'Enviar imagem'}
        </button>
      </form>
      {erro && (
        <p style={{ margin: 0, fontSize: '0.72rem', color: '#fca5a5' }} role="alert">{erro}</p>
      )}
    </div>
  );
}
