import { requisitarApi } from '../../../../../infraestrutura/api';
import { obterTokenSessao } from '../../../../../infraestrutura/sessao';

const TAMANHO_MAXIMO = 6 * 1024 * 1024;
const MIMES_IMAGEM = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const token = await obterTokenSessao();
  if (!token) return Response.json({ message: 'Sessão expirada.' }, { status: 401 });

  const formulario = await request.formData().catch(() => null);
  const arquivo = formulario?.get('file');
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return Response.json({ message: 'Selecione uma imagem para enviar.' }, { status: 400 });
  }
  if (!MIMES_IMAGEM.includes(arquivo.type)) {
    return Response.json({ message: 'Formato não suportado. Use PNG, JPEG, WEBP ou GIF.' }, { status: 400 });
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return Response.json({ message: 'A imagem deve ter no máximo 6 MB.' }, { status: 413 });
  }

  const envio = new FormData();
  envio.append('file', arquivo, arquivo.name || 'imagem');
  const nome = formulario?.get('name');
  const legenda = formulario?.get('caption');
  if (typeof nome === 'string' && nome.trim()) envio.append('name', nome.trim().slice(0, 120));
  if (typeof legenda === 'string' && legenda.trim()) envio.append('caption', legenda.trim().slice(0, 200));

  const resposta = await requisitarApi(`/sessions/${encodeURIComponent(id)}/images`, {
    method: 'POST',
    body: envio,
  }, token).catch(() => null);

  if (!resposta) {
    return Response.json({ message: 'Não foi possível enviar a imagem.' }, { status: 502 });
  }

  const corpo = await resposta.json().catch(() => null);
  return Response.json(
    corpo ?? { message: 'Não foi possível enviar a imagem.' },
    { status: resposta.status },
  );
}
