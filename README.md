# Boilerplate Next.js + NestJS

Base para novos projetos com frontend em Next.js (App Router), API em NestJS e TypeScript nos dois lados. Inclui PostgreSQL com Drizzle ORM, login por e-mail e senha, página inicial autenticada e painel administrativo para criação de contas.

## Rodar com Docker Compose

Copie o `.env.example` da raiz para `.env` e defina `ADMIN_EMAIL` e `ADMIN_PASSWORD` (6 a 128 caracteres). Gere um `JWT_SECRET` exclusivo para este ambiente e cole o valor no mesmo arquivo.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

No `.env`, use aspas simples para senhas que contenham `$` e não versione o arquivo. Execute o comando abaixo na raiz do projeto com o Docker em execução.

```sh
docker compose up --build
```

- Login em `http://localhost:3000/login`
- Painel do administrador em `http://localhost:3000/admin`
- Status da API e do banco em `http://localhost:3001/api/health`
- PostgreSQL em `127.0.0.1:5432`

O backend aplica as migrações e cria o primeiro administrador no boot, antes de iniciar a API. O bootstrap não redefine uma senha já cadastrada; se o banco estiver sem contas, o primeiro login com as credenciais do ambiente também cria o administrador. Após a primeira subida, o `ADMIN_PASSWORD` pode ser removido do `.env`. Os dados são preservados por `docker compose down` no volume `postgres_data`.

As portas e credenciais do PostgreSQL têm valores padrão para desenvolvimento. Se mudar as credenciais depois que o volume já tiver sido inicializado, atualizar o `.env` não altera os usuários existentes do PostgreSQL.

Ao atualizar de uma versão que incluía o exemplo de tarefas, a migração `0002_remove_demo_tasks` remove a tabela `tasks` e seus registros. Usuários e sessões são preservados.

## Contas e sessões

- Entre com a conta configurada no `.env` e abra **Administração**. Só o perfil `admin` consegue listar contas e criar usuários. O cadastro pede nome, e-mail e senha e sempre gera uma conta comum. Não há cadastro público.
- As senhas são armazenadas com scrypt e salt individual. O login limita tentativas por instância da API e por e-mail. [OWASP sobre armazenamento de senhas](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- O JWT expira em uma hora. O Next.js o mantém em cookie `HttpOnly` com `SameSite=Lax` e o envia à API pelo servidor. Ao sair, a sessão é invalidada no banco. Para publicar atrás de HTTPS, configure `COOKIE_SECURE=true` e use TLS entre os serviços se a API não estiver numa rede privada. [Autenticação no Next.js](https://nextjs.org/docs/app/guides/authentication)
- A API aceita `Authorization: Bearer <token>` nas rotas protegidas. `POST /api/auth/login` recebe e-mail e senha, `GET /api/auth/me` retorna a conta, `POST /api/auth/logout` encerra a sessão e `GET`/`POST /api/admin/users` exige perfil `admin`.

## Estrutura

```text
backend/                    API NestJS
  src/banco/esquema.ts       Esquema PostgreSQL em Drizzle
  src/autenticacao/          Login, sessões e administração de contas
  src/armazenamento/         Módulo opcional de armazenamento em Amazon S3
  src/tempo-real/            Módulo opcional de Socket.IO
  drizzle/                   Migrações SQL e metadados gerados
frontend/                   Next.js, consumindo a API pelo servidor
  src/app/                   Páginas e componentes do App Router
  src/infraestrutura/        Comunicação com a API e sessão no servidor
compose.yaml                Frontend, backend, migrações e PostgreSQL
```

Os nomes internos usam português. Os caminhos públicos, campos da API, variáveis de ambiente e nomes persistidos no PostgreSQL mantêm seus contratos. Os nomes de arquivos convencionados pelo Next.js, NestJS e demais ferramentas também foram mantidos.

## Desenvolvimento local com hot reload

Use Node.js 24.15 ou superior da linha 24. Na raiz, suba somente o PostgreSQL e aguarde que fique saudável.

```sh
docker compose up -d --wait postgres
```

Inicie o backend em um terminal, a partir da raiz do projeto.

```sh
cd backend
npm ci # Na primeira execução ou quando o lockfile mudar.
npm run dev
```

Inicie o frontend em outro terminal, também a partir da raiz do projeto.

```sh
cd frontend
npm ci # Na primeira execução ou quando o lockfile mudar.
npm run dev
```

Abra `http://localhost:3000/login`. O `npm run dev` do backend compila o código, aplica migrações pendentes, cria o primeiro administrador se necessário e inicia o NestJS em modo watch. O fluxo não exige copiar arquivos `.env` para as aplicações com a configuração padrão.

- Sem credenciais próprias, o backend usa `admin@example.com` e guarda a senha inicial aleatória e a chave JWT em `backend/.env.desenvolvimento.local`. O arquivo é ignorado pelo Git. Se o banco já tiver um admin, use as credenciais cadastradas. O bootstrap não altera contas existentes.
- O backend deriva a conexão local de `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` do ambiente ou do `.env` da raiz. Para sobrescrever isso, defina um `DATABASE_URL` local em `backend/.env`. Esse comando de desenvolvimento não aplica migrações automaticamente a um banco remoto.
- Se alterar `PORT` em `backend/.env`, ajuste `API_URL` em `frontend/.env.local` para manter o frontend apontando para a API, com o sufixo `/api`. No Windows, se o PowerShell bloquear `npm.ps1`, use `npm.cmd` no lugar de `npm`.

## Amazon S3 (opcional)

Importe `ModuloS3` em `imports` no módulo NestJS que precisar de armazenamento e injete `ServicoS3`. O módulo não cria buckets, não expõe rotas e não precisa de credenciais quando não é usado.

- Defina `S3_BUCKET` com o nome de um bucket existente e `AWS_REGION` com a região dele. No Compose, configure o `.env` da raiz. Ao executar o backend fora dos containers, use `backend/.env` ou as variáveis do processo. [Configuração de região no SDK da AWS](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/setting-region.html)
- O SDK usa a cadeia padrão de credenciais. Prefira uma role IAM no ambiente AWS ou um perfil local (`AWS_PROFILE`) ao executar fora do Docker. Para desenvolvimento no Compose, o backend também recebe `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` e, para credenciais temporárias, `AWS_SESSION_TOKEN`. Não versione credenciais nem repasse essas variáveis ao frontend. [Credenciais no SDK da AWS](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/setting-credentials-node.html)
- Dê à identidade do backend somente as permissões necessárias. O módulo usa `s3:PutObject`, `s3:GetObject` e `s3:DeleteObject` para as operações correspondentes, limitáveis aos objetos do bucket ou a um prefixo. Não é necessário tornar o bucket público. [Exemplos do SDK do S3](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/javascript_s3_code_examples.html)

O serviço oferece `enviarObjeto({ chave, corpo, tipoConteudo, tamanhoConteudo })`, `obterObjeto(chave)` (retorna o objeto com `Body` em stream), `excluirObjeto(chave)` e `gerarUrlDownload(chave, validadeSegundos?)`. A URL assinada usa cinco minutos por padrão. Autorize o acesso ao objeto no seu módulo antes de gerar a URL, pois quem tiver o link poderá usá-lo enquanto estiver válido. [URLs pré-assinadas no Amazon S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)

## Alterar o esquema

Edite `backend/src/banco/esquema.ts` e execute os comandos abaixo em `backend/`.

```sh
npm run db:generate -- --name minha_alteracao
npm run db:check
```

Revise e versione o SQL e os metadados em `backend/drizzle/`. Para aplicar as pendências em desenvolvimento local, reinicie `npm run dev` em `backend/`. Para a stack inteira no Compose, use `docker compose up --build`. Também é possível aplicar manualmente a partir de `backend/` com `npm run build` e `npm run db:migrate`, usando uma conexão configurada explicitamente. [Documentação do Drizzle Kit](https://orm.drizzle.team/docs/kit-overview)

O `API_URL` é usado somente pelo servidor do Next.js. No Compose, ele aponta para `http://backend:3001/api`. Localmente, aponta para `http://127.0.0.1:3001/api`. O navegador conversa com o Next.js, então este exemplo não precisa liberar CORS no NestJS.

## Tempo real com Socket.IO (opcional)

Defina `SOCKET_IO_HABILITADO=false` para desligar o tempo real; ele fica habilitado por padrão. O `.env` da raiz alimenta o Compose e também é lido pelo `npm run dev` (o script de desenvolvimento importa `SOCKET_IO_HABILITADO`, `SOCKET_IO_ORIGENS` e `COOKIE_SECURE` do `.env` da raiz). Reinicie o backend depois da alteração. O Socket.IO usa a mesma porta da API, com caminho de transporte `/socket.io` e namespace `/tempo-real`. O prefixo HTTP `/api` não se aplica a essa conexão. [Namespaces do Socket.IO](https://socket.io/docs/v4/namespaces)

- `SOCKET_IO_ORIGENS` aceita `*` (padrão atual) para liberar qualquer origem enquanto a aplicação é pequena, ou uma lista de origens separadas por vírgulas. O backend também aceita requisições same-origin. A lista restringe a origem também no handshake WebSocket, não só no CORS do polling. [CORS no Socket.IO](https://socket.io/docs/v4/handling-cors)
- O navegador pede um token curto (60 segundos) ao Route Handler `/api/tempo-real/token`, que lê o cookie `HttpOnly` no servidor Next, e o envia no handshake do Socket.IO. Assim a conexão funciona mesmo quando frontend e API ficam em domínios diferentes. Em same-origin, o cookie continua sendo aceito como alternativa. Mantenha `COOKIE_SECURE` igual nas duas aplicações.
- Defina `SOCKET_URL` apenas se o backend tiver um domínio público próprio (ex.: `https://api.seudominio.com`). Sem essa variável, o navegador usa o mesmo domínio do Next e o Route Handler `/socket.io` encaminha o polling para a API na rede interna — não é preciso domínio público para o backend. A URL interna do Docker (`http://backend:3001`) não deve ser usada no navegador. `NEXT_PUBLIC_SOCKET_URL` também funciona, mas fica embutido no build.
- O indicador **Tempo real** no cabeçalho da sessão mostra se a conexão está ativa, conectando ou indisponível. Enquanto o socket não conecta, a página usa um fallback de atualização automática a cada **4 segundos** (sessão e ficha ao vivo), então os painéis continuam atualizando mesmo sem Socket.IO.
- Clientes fora do navegador podem enviar o JWT em `auth: { token }` ou em `Authorization: Bearer <token>` no handshake. A sessão é verificada no PostgreSQL na conexão, nos eventos recebidos e antes de enviar por `publicarParaUsuario`. [Middleware do Socket.IO](https://socket.io/docs/v4/middlewares)

O frontend do boilerplate não abre conexões automaticamente. Quando um projeto precisar delas, instale `socket.io-client` na aplicação cliente. Em um componente cliente, este exemplo espera o `pong` com um prazo de cinco segundos. Encerre a conexão com `desconectar` ao desmontar o componente ou ao sair da conta. [Respostas com acknowledgement](https://socket.io/docs/v4/emitting-events)

```ts
import { io } from 'socket.io-client';

export function conectarTempoReal() {
  const conexao = io('http://localhost:3001/tempo-real', { withCredentials: true });

  conexao.on('connect', () => {
    conexao.timeout(5000).emit('tempo-real:ping', (erro: Error | null, resposta: unknown) => {
      if (erro) return console.error(erro.message);
      console.log(resposta);
    });
  });

  return { conexao, desconectar: () => conexao.disconnect() };
}
```

No backend, `GatewayTempoReal` é o ponto de extensão para novos `@SubscribeMessage` e suas respostas. Para iniciar um envio pelo servidor, injete `ServicoTempoReal` e chame `publicarParaUsuario(usuarioId, evento, dados)`. O envio vai às conexões autenticadas daquele usuário. Use injeção opcional se o módulo chamador também precisar funcionar com Socket.IO desabilitado. O serviço não guarda histórico nem distribui eventos por outras instâncias do backend.
