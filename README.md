# Wisen

Plataforma de conhecimento baseada em notícias, com coleta, busca semântica, eventos, conceitos, explicações e revisões. No desenvolvimento sem chave de IA, o modo de demonstração permite explorar as telas com conteúdo fictício e respostas simuladas.

## Primeiro uso

Requisitos: Node **24**, npm **11** e Docker com Compose v2. Use `nvm use` se tiver nvm instalado. No desenvolvimento padrão, o frontend roda no host e o banco, a API e o worker rodam em containers.

Na raiz:

```sh
cp -n .env.example .env
npm install
npm run setup:model
npm run dev
```

`setup:model` baixa e verifica o E5 Small INT8 uma vez, em um volume persistente. Requer internet. O worker usa esse cache sem downloads durante a execução. Se a versão configurada mudar, execute a preparação novamente.

`dev` constrói a imagem de desenvolvimento, para os apps deste projeto, sincroniza as dependências dos containers quando o lockfile muda, verifica o modelo, sobe o PostgreSQL, aplica migrations, executa o seed do administrador e prepara os dados de demonstração quando o modo mock está ativo. Após aguardar os healthchecks da API e do worker, inicia o frontend local no mesmo terminal, com atualização automática a cada alteração. O container do frontend fica parado para liberar a porta. Use `Ctrl+C` para encerrar o frontend e `npm run dev:down` para encerrar os containers sem apagar volumes.

Para desenvolver com todos os serviços em containers, use `npm run dev:docker`. Esse modo aguarda os healthchecks e retorna ao terminal. Os modos são alternativos: encerre o frontend local com `Ctrl+C` antes de iniciar o modo Docker. Após mudar dependências, execute `npm install` no host; as dependências Linux dos containers continuam em um volume separado.

Esses comandos são exclusivos do desenvolvimento e recusam `NODE_ENV=production`. O deploy continua usando `compose.production.yml` e as imagens de produção do Dockerfile, sem depender de `npm run dev`.

Depois da primeira inicialização, salvar o `.env` recarrega as variáveis da API e do worker. Só os processos reiniciam, e os containers e volumes são preservados. Alterações em portas publicadas, montagens e limites de recursos ainda são aplicadas pelo Compose.

Para testar o checkout com HTTPS local, defina `FRONTEND_URL=https://localhost:3000` no `.env`, usando a mesma porta de `FRONTEND_HOST_PORT`, e inicie `bun run dev` ou `npm run dev`. O Next.js usa o mkcert para gerar e instalar um certificado local confiável, que pode pedir autorização do sistema na primeira execução. Abra o endereço HTTPS impresso pelo comando.

O frontend usa Next.js 16.4.6 com Turbopack no desenvolvimento, mantendo a atualização automática. Os endereços `localhost` e `127.0.0.1` estão permitidos para a conexão de desenvolvimento.

O seed de desenvolvimento cria o administrador com e-mail `wisenadmin@gmail.com` e senha inicial `AdminWisen@123`. Entre pela tela de login comum para acessar o painel administrativo. O seed pode rodar várias vezes: mantém uma única conta e preserva sua senha, preferências e estado de ativação. Se esse e-mail já existir, a conta recebe o perfil `admin` e mantém a senha existente. O seed não faz parte da inicialização de produção e recusa execução com `NODE_ENV=production`.

As migrations também importam o catálogo local de países e estados usado no onboarding, sem consultas a serviços externos. O catálogo não inclui cidades. Fonte, licenças e instruções de atualização estão em [backend/data/locations/README.md](backend/data/locations/README.md).

| Serviço          | Endereço padrão                  |
| ---------------- | -------------------------------- |
| Frontend         | http://localhost:3000            |
| Swagger          | http://localhost:8080/docs       |
| Saúde da API     | http://localhost:8080/api/health |
| PostgreSQL local | localhost:5432                   |

O `.env` da raiz centraliza a configuração de desenvolvimento: portas, URLs, credenciais do PostgreSQL, token operacional, proxies confiáveis, cache, recursos do worker e opções de testes. O Compose injeta essas variáveis nos containers e o executor de desenvolvimento as repassa ao frontend local; não há um `.env` separado por aplicação. O `.env` não é versionado e `.env.example` documenta todas as chaves.

Se uma porta estiver ocupada, ajuste `FRONTEND_HOST_PORT`, `BACKEND_HOST_PORT` ou `DATABASE_HOST_PORT`. O banco usa sempre 5432 dentro da rede Docker; `DATABASE_URL` aponta para `database:5432`, mesmo quando a porta do host é 5438. `PORT` e `FRONTEND_PORT` são as portas internas da API e do frontend em containers; mantenha `BACKEND_INTERNAL_URL` e `FRONTEND_URL` coerentes com as portas que escolher. No modo local, o executor define `BACKEND_INTERNAL_URL=http://127.0.0.1:<BACKEND_HOST_PORT>/api` apenas para o processo do frontend, sem alterar o `.env` ou as URLs dos containers. O navegador continua acessando a API por `/api`. As portas de desenvolvimento são publicadas somente no localhost.

`POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB` inicializam o banco; `DATABASE_URL` deve usar essas mesmas credenciais. Alterar uma senha no arquivo não modifica um banco já inicializado. O token `OPERATIONS_TOKEN` deve ter ao menos 32 caracteres; substitua o valor de exemplo por um valor aleatório antes de compartilhar o ambiente. `TRUST_PROXY` fica vazio por padrão e só deve conter proxies controlados por você.

Os executores de integração e E2E também leem o `.env` central, usando as portas `TEST_DATABASE_HOST_PORT`, `E2E_BACKEND_PORT` e `E2E_FRONTEND_PORT`. URLs e credenciais temporárias dos testes são geradas pelo executor e não usam o banco de desenvolvimento.

## Coletar e buscar

Com o ambiente iniciado:

```sh
npm run collect
npm run dev:logs
npm run search -- taxa de juros e inflação
```

A coleta usa os feeds de Economia da Agência Brasil e da Agência Câmara. O worker agenda rodadas conforme o intervalo e o limite configurados; o comando abaixo também permite solicitar uma rodada manual. O comando agenda o trabalho e retorna; aguarde as mensagens `job-completed` no worker antes de buscar. Cada rodada lê até 20 itens do feed, ignora URLs externas e não duplica artigos já processados. Conteúdo é extraído com Cheerio; mudança na estrutura da fonte gera erro e retentativa, sem fallback de navegador nesta etapa.

A busca usa os trechos já indexados e retorna até cinco artigos por padrão. O resultado é similaridade semântica, não uma medida de confiabilidade da notícia nem um agrupamento automático em eventos.

## Comandos

| Comando                     | Uso                                                              |
| --------------------------- | ---------------------------------------------------------------- |
| `npm run dev`               | Frontend local + API, worker e banco no Docker                   |
| `npm run dev:docker`        | Iniciar todos os serviços no Docker                              |
| `npm run dev:logs`          | Acompanhar logs dos containers                                   |
| `npm run dev:status`        | Conferir containers e saúde (frontend local aparece no terminal) |
| `npm run dev:down`          | Parar containers sem apagar volumes (frontend local: Ctrl+C)     |
| `npm run db:migrate`        | Aplicar migrations pendentes                                     |
| `npm run db:seed:locations` | Reimportar países e estados sem duplicar registros               |
| `npm run setup:model`       | Preparar o modelo local                                          |
| `npm run check`             | Biome e build do frontend                                        |
| `npm run build`             | Build de produção do frontend                                    |
| `npm test`                  | Unidade, integração, frontend e E2E                              |
| `npm run lint:fix`          | Aplicar correções seguras do Biome                               |

## Testes

`npm test` roda unidades do backend, integração Fastify/PostgreSQL, componentes React e fluxos de navegador com Playwright. A primeira execução E2E precisa de `npx playwright install chromium`. As suítes de integração e E2E usam um PostgreSQL temporário em `127.0.0.1:55439`, aplicam as migrations e removem o container ao terminar; não usam o banco de desenvolvimento. Se a porta estiver ocupada, defina `TEST_DATABASE_HOST_PORT`.

Também é possível rodar cada parte separadamente com `npm run test:unit`, `npm run test:integration`, `npm run test:frontend` e `npm run test:e2e`.

## Estrutura

```text
frontend/src/      app/, components/, hooks/, services/, lib/, data/
backend/
  migrations/      migrations do PostgreSQL
  src/modules/     módulos da API por funcionalidade
  src/database/    pool, transações e executor de migrations
  src/queue/       pg-boss e publicação transacional
  src/shared.js    configuração, schemas e constantes comuns
ai/src/            worker, coleta, extração e embeddings
scripts/           coordenação do ambiente
```

As três aplicações ficam direto na raiz. `backend/` centraliza banco, fila e configuração usados pela API e pelo worker; `ai/` mantém o processo separado para isolar a inferência. Não há uma camada `apps/` nem diretório `packages/`.

O frontend mantém Next, React, Tailwind e shadcn/Base UI. `services/` concentra HTTP com fetch; `hooks/` concentra lógica de interação. Não há TanStack Query nesta etapa. Os nomes e URLs existentes foram preservados. A interface usa tokens semânticos do Wisen para cores recorrentes, sem mudar o desenho das telas.

O backend usa Fastify e SQL parametrizado com `pg`. Cada módulo separa HTTP, regras e consultas. O worker roda em outro processo, usando **pg-boss no PostgreSQL**, sem Redis/BullMQ. Os embeddings usam o modelo local; a geração usa respostas simuladas ou a OpenAI conforme `AI_PROVIDER` e a presença de chave.

## Banco e migrations

Os arquivos em `backend/migrations/` são aplicados em ordem, cada um em uma transação. `schema_migrations` guarda nome, checksum e data. Um advisory lock impede execuções concorrentes. Uma migration já aplicada não deve ser editada: crie um novo arquivo numerado.

A autenticação por sessão, as páginas de conteúdo e o histórico de aprendizagem usam o PostgreSQL. Eventos, relações entre conceitos, explicações e revisões passam pela API e pelo worker. O modo mock mantém esse fluxo com respostas simuladas e sem cobrança de IA. O pg-boss mantém suas tabelas no schema `pgboss`.

Não use `docker compose down -v` para atualizar tabelas: esse comando apaga volumes. A configuração nova usa volume PostgreSQL próprio e não converte nem apaga bases MySQL externas.

## API disponível

| Método | Rota                            | Comportamento                                               |
| ------ | ------------------------------- | ----------------------------------------------------------- |
| GET    | `/api/health`                   | Verifica API e banco                                        |
| POST   | `/api/auth/register`            | Cria conta e inicia sessão                                  |
| POST   | `/api/auth/login`               | Inicia sessão                                               |
| GET    | `/api/auth/session`             | Consulta sessão atual                                       |
| POST   | `/api/auth/logout`              | Encerra sessão                                              |
| GET    | `/api/categories`               | Lista assuntos habilitados para as preferências             |
| GET    | `/api/admin/categories`         | Lista assuntos e disponibilidade (admin)                    |
| PUT    | `/api/admin/categories`         | Atualiza disponibilidade dos assuntos (admin)               |
| GET    | `/api/articles?page=1&limit=10` | Lista artigos coletados                                     |
| GET    | `/api/articles/:id`             | Consulta artigo                                             |
| POST   | `/api/search`                   | Recebe `{ "query": "juros", "limit": 5 }`; retorna 202 e id |
| GET    | `/api/search/:id`               | Estado e resultados da busca                                |

A sessão usa cookie `httpOnly` e as páginas da área do usuário redirecionam ao login quando ela não existe. A busca é assíncrona para manter o modelo no worker. Estados: `pending`, `processing`, `completed`, `failed`. Há até três retentativas, com intervalo crescente; falhas transitórias não concluem o pedido prematuramente. Pedidos concluídos ou falhos expiram após sete dias. Swagger expõe os contratos em `/docs/json`, somente fora de produção.

A tela administrativa **Gestão de categorias** controla quais assuntos aparecem nas preferências dos usuários. A lista é carregada do banco, e o sistema mantém pelo menos duas categorias disponíveis para atender ao mínimo exigido no onboarding.

## Produção

O deploy é feito pelo GitHub Actions após a CI da `main`. O GitHub constrói as imagens de frontend, API e worker e publica no GHCR; o VPS recebe os digests e executa o Compose, sem build no servidor. O Caddy do host atende `gowisen.app` por HTTPS com Cloudflare Full Strict. Apenas o frontend publica uma porta em localhost; banco e API ficam na rede Docker exclusiva.

As configurações vêm dos secrets e variables de produção. O helper restrito cria o arquivo privado de ambiente, preserva credenciais entre versões, faz backup antes de migrations e aguarda healthchecks. O primeiro bootstrap importa conteúdo editorial real e cria o administrador; execuções posteriores preservam a senha e o conteúdo existente. A nova central de revisões persiste sessões, quizzes, flashcards e histórico por usuário.

Consulte [operação de produção](docs/production.md) para deploy, secrets, ativação posterior da OpenAI, backups e rollback. A [checklist de entrega](docs/deploy-checklist.md) registra o que foi validado. Não use os comandos de desenvolvimento para atualizar produção.

A busca de uma pessoa autenticada fica vinculada à sua conta. O comando de busca pelo terminal usa `Authorization: Bearer <OPERATIONS_TOKEN>`. Esse token é operacional e não deve ser enviado ao navegador. Swagger fica desabilitado em produção.

Os documentos acadêmicos originais ficam na raiz e não fazem parte do runtime da aplicação.

## MVP adaptativo

As páginas de eventos, conceitos, biblioteca, conhecimento, revisões, salvos e administração agora integram a API e o PostgreSQL. A geração assíncrona usa OpenAI e orçamento transacional; os embeddings continuam locais. Sem chave de IA configurada, a busca local e as funções disponíveis continuam operando, enquanto novas gerações ficam pausadas. E-mail depende de `RESEND_API_KEY` e `EMAIL_FROM` verificado. Veja a [configuração de e-mail com gowisen.app](docs/email.md).

Leia [decisões, configuração e operação do MVP](docs/mvp-implementacao.md). O documento registra também as validações externas pendentes e os critérios de qualidade do TCC. `npm run test:load` valida 50 usuários em banco temporário; `npm run backup` cria um backup privado e `npm run backup:verify -- arquivo.sql.gz` testa a restauração em banco isolado. Produção usa o Caddy para HTTPS e exige domínio e segredos próprios.

### Navegar sem chave de IA

No desenvolvimento, `AI_PROVIDER=auto` (padrão) usa respostas simuladas quando `OPENAI_API_KEY` está vazia. Explicações, trechos, aprofundamento e questões passam pela API e pelo worker normalmente, sem chamadas externas de geração, cobrança ou confirmação de e-mail. A correção aberta é apenas ilustrativa e não avalia a resposta do aluno. Os embeddings e a busca semântica continuam usando o modelo local.

`npm run dev` também prepara seis eventos fictícios, conceitos relacionados e uma conta de cliente para avaliar o design:

- E-mail: `cliente@wisen.local`
- Senha inicial: `ClienteWisen@123`
- A conta inclui lacunas, conceitos em revisão e dominados, exercícios e conteúdos salvos. Novas contas podem explorar o mesmo feed e construir seu próprio histórico.

O seed preserva senhas e progresso nas próximas inicializações. Os exemplos aparecem identificados como demonstração. Para preparar esses dados em um ambiente que já está rodando: `docker compose exec -T backend node backend/src/database/demo.js`.

Para usar a OpenAI, preencha `OPENAI_API_KEY`, mantenha `AI_PROVIDER=auto` e salve o arquivo de ambiente. Use `AI_PROVIDER=mock` para forçar a demonstração mesmo com uma chave preenchida; use `AI_PROVIDER=openai` para exigir o provedor real. O cache diferencia os provedores, portanto respostas simuladas não são reutilizadas como respostas reais. No modo real, a verificação de e-mail e os limites de custo continuam obrigatórios. Em produção, `auto` exige a chave; o seed com credenciais de demonstração recusa execução em produção.
