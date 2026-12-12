import { requisitarApi } from '../../../infraestrutura/api';
import { obterTokenSessao } from '../../../infraestrutura/sessao';

const TAMANHO_MAXIMO = 4 * 1024 * 1024;

function mensagemDeErro(corpo: { message?: string | string[] } | null | undefined, padrao: string) {
  if (!corpo?.message) return padrao;
  return Array.isArray(corpo.message) ? corpo.message.join(' ') : corpo.message;
}

export async function GET() {
  const token = await obterTokenSessao();
  if (!token) return Response.json({ message: 'Sessão expirada.' }, { status: 401 });

  const resposta = await requisitarApi('/sprites', undefined, token).catch(() => null);
  if (!resposta?.ok) {
    return Response.json(
      { message: 'Não foi possível carregar os sprites.' },
      { status: resposta?.status === 401 ? 401 : 502 },
    );
  }
  return Response.json(await resposta.json());
}

export async function POST(request: Request) {
  const token = await obterTokenSessao();
  if (!token) return Response.json({ message: 'Sessão expirada.' }, { status: 401 });

  const formulario = await request.formData().catch(() => null);
  const arquivo = formulario?.get('file');
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return Response.json({ message: 'Selecione uma imagem para enviar.' }, { status: 400 });
  }
  if (arquivo.size > TAMANHO_MAXIMO) {
    return Response.json({ message: 'A imagem deve ter no máximo 4 MB.' }, { status: 413 });
  }

  const envio = new FormData();
  envio.append('file', arquivo, arquivo.name || 'sprite');
  const nome = formulario?.get('name');
  if (typeof nome === 'string' && nome.trim()) envio.append('name', nome.trim());

  const resposta = await requisitarApi('/sprites', { method: 'POST', body: envio }, token).catch(() => null);
  if (resposta?.status === 401) return Response.json({ message: 'Sessão expirada.' }, { status: 401 });
  if (!resposta?.ok) {
    const corpo = await resposta?.json().catch(() => null) as { message?: string | string[] } | null | undefined;
    return Response.json(
      { message: mensagemDeErro(corpo, 'Não foi possível enviar o sprite.') },
      { status: resposta?.status && resposta.status >= 400 ? resposta.status : 502 },
    );
  }

  return Response.json(await resposta.json(), { status: 201 });
}
