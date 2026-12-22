<img src="icone-amarelo-transparente.png" alt="Símbolo do Wisen" width="76">

# Wisen

O Wisen é uma plataforma para entender economia a partir das notícias. Uma matéria sobre o preço dos alimentos pode levar a conceitos como inflação e poder de compra, mostrar onde eles aparecem em outras notícias e virar uma revisão para retomar o assunto depois.

[Acessar o Wisen](https://gowisen.app/) · [Rodar localmente](#primeiro-uso) · [Arquitetura](#arquitetura) · [Operação em produção](docs/production.md)

![Tela do Wisen exibindo uma notícia de demonstração sobre inflação, com fontes e conceitos relacionados](frontend/public/tour-wisen/noticia.png)

## O que você pode fazer

| Área | Como funciona |
| --- | --- |
| **Notícias** | Explore temas de economia, consulte as fontes e abra os conceitos ligados a cada acontecimento. |
| **Biblioteca de conceitos** | Leia explicações com exemplos, veja onde um conceito aparece nas notícias e salve o que quiser consultar depois. |
| **Revisões e aprendizado** | Registre dúvidas, pratique com questões e flashcards e acompanhe seu histórico de aprendizado. |
| **Administração** | Gerencie fontes, categorias e contas, revise o conteúdo editorial e acompanhe filas e consumo de IA. |

A demonstração pública permite consultar notícias e conceitos publicados sem criar conta. Salvos, revisões e histórico pessoal exigem login. As capturas do repositório usam dados de teste. [Ver a tela de conceito](frontend/public/tour-wisen/conceito.png) · [Ver o painel de aprendizado](frontend/public/tour-wisen/aprendizado.png)

## Primeiro uso

**Requisitos** — Node.js **24**, npm **11** e Docker com Compose v2. Execute os comandos na raiz do repositório. Se usa nvm, `nvm use` seleciona a versão definida em [`.nvmrc`](.nvmrc).

Crie o `.env` a partir de [`.env.example`](.env.example) caso ainda não tenha um.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Em Bash, use `test -e .env || cp .env.example .env`. Instale as dependências, prepare o modelo e inicie o ambiente.

```sh
npm ci
npm run setup:model
npm run dev
```

`setup:model` baixa e verifica o modelo **multilingual E5 Small INT8**. O worker reutiliza o volume local nas próximas execuções. Repita a preparação se a versão do modelo mudar.

`dev` inicia PostgreSQL, API e worker no Docker. O comando aplica as migrations e prepara o catálogo editorial e a conta administrativa de desenvolvimento. O Next.js roda no host com atualização automática. Os dados da conta local estão no [seed de desenvolvimento](backend/src/database/seed.js).

| Serviço | Endereço padrão |
| --- | --- |
| Aplicação | <http://localhost:3000> |
| Documentação da API (Swagger) | <http://localhost:8080/docs> |
| Saúde da API | <http://localhost:8080/api/health> |
| PostgreSQL | `localhost:5432` |

Use `npm run dev:docker` se quiser rodar também o frontend no Docker. Para encerrar, use `Ctrl+C` no terminal do frontend local e `npm run dev:down` para parar os containers e preservar os volumes.

### Configuração

O `.env` da raiz concentra a configuração de desenvolvimento. As portas do host podem ser ajustadas por `FRONTEND_HOST_PORT`, `BACKEND_HOST_PORT` e `DATABASE_HOST_PORT`. Atualize `FRONTEND_URL` se mudar a porta do frontend. Dentro da rede Docker, a conexão do banco continua em `database:5432`, com as mesmas credenciais de `POSTGRES_USER`, `POSTGRES_PASSWORD` e `POSTGRES_DB`.

| Recurso | Quando configurar |
| --- | --- |
| **OpenAI** | Ative novas gerações com `OPENAI_API_KEY`. O catálogo editorial, as revisões cadastradas e a busca semântica local funcionam sem essa chave. O provedor simulado é exclusivo dos testes. |
| **Resend** | Configure `RESEND_API_KEY` e um remetente verificado para envio de e-mails. Consulte o [guia de e-mail](docs/email.md). |
| **Mercado Pago** | O checkout vem desativado no ambiente de exemplo. Use credenciais de teste e banco isolado para validar pagamentos. Consulte o [guia de assinaturas](docs/production.md#planos-e-mercado-pago). |
| **Operação via CLI** | Mantenha o `OPERATIONS_TOKEN` restrito ao servidor e ao terminal. Use um valor exclusivo de pelo menos 32 caracteres se compartilhar o ambiente. |

<details>
<summary>Portas internas e HTTPS para testar checkout</summary>

Para mudar portas internas, mantenha `PORT`, `FRONTEND_PORT`, `FRONTEND_URL` e `BACKEND_INTERNAL_URL` coerentes. No modo com frontend no host, o executor ajusta o endereço interno da API para o processo do Next.js. O navegador continua acessando a API por `/api`.

Para usar HTTPS no frontend local, defina `FRONTEND_URL=https://localhost:3000` com a porta de `FRONTEND_HOST_PORT` e inicie `npm run dev`. O Next.js usa o mkcert, que pode solicitar autorização na primeira execução.

</details>

## Arquitetura

```mermaid
flowchart LR
    U["Navegador"] --> F["Next.js · frontend"]
    F --> A["Fastify · API"]
    A --> P[("PostgreSQL · pgvector · pg-boss")]
    P --> W["Worker · coleta e processamento"]
    W --> P
    W --> R["Feeds RSS"]
    W --> O["OpenAI · geração opcional"]
    W --> E["Resend · e-mail opcional"]
```

| Diretório | Responsabilidade |
| --- | --- |
| [`frontend/`](frontend/) | Interface em Next.js, React, Tailwind CSS e shadcn/Base UI. |
| [`backend/`](backend/) | API Fastify, autenticação, catálogo, aprendizado, planos e persistência em PostgreSQL. |
| [`ai/`](ai/) | Coleta RSS, extração, embeddings locais, tarefas de geração e notificações. |
| [`test/`](test/) | Suítes de unidade, integração, frontend, navegador e carga. |
| [`deploy/`](deploy/) | Rotinas operacionais de publicação, backup e recuperação do ambiente. |

O **pg-boss** usa o PostgreSQL como fila. A API registra as tarefas e devolve seu identificador para consulta, enquanto o worker executa a inferência em um processo separado. A busca usa embeddings calculados localmente e armazenados com **pgvector**. Gerações com OpenAI seguem as cotas por usuário e o orçamento configurado.

### Coleta e busca

As fontes iniciais incluem as editorias de economia da **Agência Brasil** e da **Agência Câmara**. O worker coleta periodicamente as fontes habilitadas. Para enfileirar uma coleta manual da fonte padrão, a Agência Brasil, e acompanhar o processamento:

```sh
npm run collect
npm run dev:logs
```

Quando o worker indicar que a coleta foi concluída e o conteúdo estiver indexado, rode a busca em outro terminal:

```sh
npm run search -- inflação e juros
```

O Swagger local descreve os contratos, incluindo `POST /api/search` para enfileirar uma busca e `GET /api/search/:id` para consultar o resultado. A pontuação indica semelhança com a busca.

### Banco de dados

As [migrations](backend/migrations/) são aplicadas em ordem, com uma transação por arquivo. `schema_migrations` registra os checksums, e um bloqueio do PostgreSQL impede execuções concorrentes. Para evoluir o banco, crie uma nova migration numerada. Países e estados usados no cadastro vêm de um [catálogo local com licenças documentadas](backend/data/locations/README.md).

## Testes e comandos

Para a primeira execução dos testes de navegador, instale o Chromium com `npx playwright install chromium`. A integração e os testes de navegador usam um PostgreSQL temporário. Se houver conflito de portas, ajuste `TEST_DATABASE_HOST_PORT`, `E2E_BACKEND_PORT` ou `E2E_FRONTEND_PORT`.

| Comando | Uso |
| --- | --- |
| `npm test` | Executar unidades, integração, testes de interface e testes de navegador. |
| `npm run test:unit` / `npm run test:frontend` | Rodar as suítes de unidade ou de componentes React separadamente. |
| `npm run test:integration` / `npm run test:e2e` | Testar a API com PostgreSQL ou os fluxos com Playwright. |
| `npm run check` | Executar Biome e o build do frontend. |
| `npm run dev:status` / `npm run dev:logs` | Conferir serviços ou acompanhar os logs. |
| `npm run db:migrate` / `npm run db:seed:locations` | Aplicar migrations ou reimportar países e estados. |

## Produção e documentação

O [GitHub Actions](.github/workflows/) executa a CI e publica imagens separadas do frontend, da API e do worker no GHCR. O VPS usa [`compose.production.yml`](compose.production.yml) e recebe versões fixadas por digest. A configuração de produção é separada do ambiente local.

- [Operação de produção](docs/production.md) — configuração, deploy, cobrança, backups e rollback.
- [Decisões do MVP](docs/mvp-implementacao.md) — regras de aprendizado, limites de IA e critérios de avaliação do TCC.
- [Validações da entrega](docs/deploy-checklist.md) — evidências e pendências registradas para a publicação.

O [documento acadêmico](Wisen_ABNT_final_atualizado.docx) e o [registro de arquitetura](plataforma_adaptativa_conhecimento_arquitetura.md) estão na raiz do repositório.
