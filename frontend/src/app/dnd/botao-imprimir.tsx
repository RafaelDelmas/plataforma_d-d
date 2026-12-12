'use client';

type Props = {
  /** Rótulo exibido no botão. */
  rotulo?: string;
  /** Título usado como nome sugerido do arquivo ao salvar em PDF. */
  titulo?: string;
  /** Classes extras (ex.: para posicionar no cabeçalho). */
  className?: string;
};

/**
 * Abre a caixa de impressão do navegador; o CSS de impressão deixa a ficha limpa e o usuário
 * pode salvar em PDF. O título do documento é trocado durante a impressão para sugerir um nome de arquivo.
 */
export function BotaoImprimir({ rotulo = 'Imprimir / PDF', titulo, className }: Props) {
  function imprimir() {
    const anterior = document.title;
    let restaurado = false;
    const restaurar = () => {
      if (restaurado) return;
      restaurado = true;
      document.title = anterior;
    };

    if (titulo) {
      document.title = titulo;
      window.addEventListener('afterprint', restaurar, { once: true });
      // Alguns navegadores não disparam afterprint; o título volta de qualquer forma.
      window.setTimeout(restaurar, 10000);
    }

    window.print();
    if (!titulo) restaurar();
  }

  return (
    <button
      type="button"
      className={className ? `botao-dnd-secundario ${className}` : 'botao-dnd-secundario'}
      onClick={imprimir}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        width="18"
        height="18"
        style={{ marginRight: '.4rem' }}
      >
        <path d="M7 9V4h10v5" />
        <path d="M7 18H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <path d="M7 14h10v6H7z" />
      </svg>
      {rotulo}
    </button>
  );
}
