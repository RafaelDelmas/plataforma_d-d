'use client';

/**
 * Rosa dos ventos decorativa sobre o mapa. Aponta o Norte para cima e fica
 * posicionada absoluta sobre o container do quadro (pai com position relative).
 */
export function RosaVentos({ tamanho = 8 }: { tamanho?: number }) {
  return (
    <div
      className="rosa-ventos"
      aria-label="Rosa dos ventos"
      title="Norte"
      style={{
        position: 'absolute',
        top: '1rem',
        right: '1rem',
        zIndex: 10,
        width: `${tamanho}rem`,
        height: `${tamanho}rem`,
        pointerEvents: 'none',
      }}
    >
      <img
        src="/rosa-ventos.png"
        alt="Rosa dos ventos"
        width={tamanho * 16}
        height={tamanho * 16}
        style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
        loading="lazy"
      />
    </div>
  );
}
