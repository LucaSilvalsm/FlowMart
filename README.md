# FlowMark — Marketplace de Freelancers

Marketplace para aproximar contratantes e profissionais freelancers. A
plataforma permite que contratantes publiquem projetos e que freelancers
apresentem seus perfis, habilidades e portfólios, pesquisem
oportunidades e assinem planos para liberar contatos.

> **Status do projeto (28/12/2026):** backend em desenvolvimento. Docker,
> PostgreSQL, cadastro e autenticação estão em desenvolvimento/testes.
> Identificação cadastral, confirmação de e-mail e módulos comerciais
> são etapas previstas; não estão sendo declarados concluídos.

## Objetivos

-   Conectar contratantes a freelancers.
-   Oferecer uma vitrine pública de profissionais.
-   Permitir publicação, análise e pesquisa de projetos.
-   Monetizar a plataforma por assinatura dos freelancers.
-   Controlar a liberação de contatos com limites e prazos por plano.
-   Manter histórico de aprovações, revisões, pagamentos e liberações.

## Modelo de negócio

A monetização ocorre por meio de assinaturas dos freelancers. A
plataforma não cobra comissão sobre os serviços fechados entre
contratantes e freelancers.

Os planos poderão definir benefícios como:

-   Quantidade de contatos liberados por ciclo.
-   Prazo até que um contato fique disponível.
-   Recursos de apresentação e visibilidade do portfólio.
-   Destaques ou prioridade na vitrine, se definidos comercialmente.

Os nomes, preços e limites oficiais dos planos devem ser configurados
após validação comercial. Não considerar valores de exemplo como preços
definitivos.

## Perfis de usuário

  -----------------------------------------------------------------------
  Papel                               Responsabilidade
  ----------------------------------- -----------------------------------
  `CONTRATANTE`                       Publica projetos e procura
                                      profissionais

  `FREELANCER`                        Divulga seu trabalho, pesquisa
                                      projetos e pode assinar um plano

  `ADMIN`                             Modera projetos, revisões e
                                      operações administrativas
  -----------------------------------------------------------------------

Cada conta possui um único papel. O cadastro público permite Contratante
ou Freelancer. Contas administrativas são criadas por procedimento
controlado.

### Identificação cadastral

Contratantes e freelancers podem criar conta sem CPF/CNPJ. Após confirmação
do e-mail e ativação da conta, devem complementar o cadastro com um único
CPF (PF) ou CNPJ (PJ), globalmente único, antes de publicar projetos,
iniciar checkout ou liberar novos contatos. CNPJ numérico e alfanumérico
são aceitos no desenho previsto. O documento não integra o perfil público.
Validade de formato e dígitos não equivale a comprovação de titularidade.
Login, edição do perfil, consultas permitidas, cancelamento e contatos
previamente liberados não são impedidos apenas por ausência de documento.

A plataforma continua monetizada por assinaturas de freelancers; não há
comissão nem processamento de pagamento por serviços entre contratantes e
freelancers no escopo definido.

## Funcionalidades previstas

### Contas e autenticação

-   Cadastro e login.
-   Autenticação com access token e refresh token.
-   Renovação e revogação de sessão.
-   Controle de acesso por papel.
-   Bloqueio de contas.
-   Confirmação de e-mail e complementação cadastral CPF/CNPJ, com controle
    de elegibilidade comercial.

### Perfis e portfólio

-   Perfil público e informações profissionais.
-   Habilidades do freelancer.
-   Cadastro e gerenciamento de itens do portfólio.
-   Vitrine e pesquisa de freelancers.

### Projetos

-   Publicação por contratantes.
-   Categorias e requisitos.
-   Aprovação e rejeição administrativa.
-   Pesquisa de projetos aprovados.
-   Encerramento de projetos.
-   Revisões com nova aprovação para alterações relevantes.

### Planos e assinaturas

-   Consulta de planos.
-   Checkout pela Stripe.
-   Atualização de assinatura por webhooks.
-   Histórico de pagamentos.
-   Cancelamento ao fim do período pago.

### Liberação de contatos

-   Controle de elegibilidade por assinatura.
-   Limite de liberações por ciclo.
-   Prazo de liberação conforme plano.
-   Registro de cada contato liberado.
-   Acesso permanente aos contatos já liberados.

### Administração

-   Moderação de projetos e revisões.
-   Gestão administrativa de usuários e planos.
-   Auditoria de ações relevantes.

## Tecnologias

  Tecnologia   Uso
  ------------ --------------------------------------------
  Node.js      Runtime do backend
  Express      API HTTP
  PostgreSQL   Banco de dados relacional
  Sequelize    ORM e migrations
  Stripe       Checkout, assinaturas e pagamentos
  cors         Política de compartilhamento entre origens
  JWT          Autenticação baseada em tokens

Bibliotecas recomendadas para completar a implementação:

-   Argon2 para hash de senhas (já adotado).
-   Helmet para cabeçalhos de segurança.
-   Rate limiter para limitar tentativas e abuso.
-   Zod ou equivalente para validação de entradas.
-   Testes nativos com node:test e node:assert/strict (já adotados).
-   Umzug para migrations (já adotado).

## Arquitetura

O backend será uma aplicação monolítica modular, organizada por domínio
de negócio e com separação de responsabilidades inspirada em MVC.

```text
backend/
├── config/
├── database/
│   ├── migrations/
│   ├── associations.js
│   └── migrator.js
├── middleware/
├── src/
│   ├── Auth/
│   ├── Users/
│   ├── Profiles/
│   ├── Freelancers/
│   ├── Email/
│   ├── Router/
│   │   └── index.js
│   ├── app.js
│   └── server.js
├── utils/
├── tests/
│   ├── unit/
│   └── integration/
├── compose.yaml
└── package.json
```

Cada domínio contém seus próprios Models, Repositories, Services, Controllers
e Routes conforme necessário. Os middlewares compartilhados ficam na raiz
e Router/index.js registra os módulos; app.js monta /api/v1 e registra o
tratamento de erros. Novos domínios serão adicionados conforme o roadmap.

### Responsabilidades

-   **Routes:** endpoints e middlewares.
-   **Controllers:** entrada e saída HTTP.
-   **Services:** regras de negócio.
-   **Repositories:** consultas e persistência quando necessário.
-   **Models:** entidades e relacionamentos.
-   **Validators:** validação dos dados recebidos.
-   **Middlewares:** autenticação, autorização e tratamento transversal.

A proposta completa está documentada em `ARQUITETURA.md`.

## Principais regras de negócio

1.  Cada usuário possui um único papel.
2.  Somente Contratantes publicam projetos.
3.  Todo novo projeto aguarda aprovação administrativa.
4.  Somente projetos aprovados são públicos.
5.  Alterações relevantes em projetos aprovados passam por nova análise.
6.  Somente Freelancers podem assinar planos.
7.  O ciclo e a renovação dos limites seguem o período da Stripe.
8.  O cancelamento agendado mantém benefícios até o fim do período pago.
9.  Somente freelancers com assinatura elegível podem liberar novos
    contatos.
10. Cada freelancer libera um projeto uma única vez.
11. Contatos liberados continuam acessíveis permanentemente, mesmo após
    o fim da assinatura.
12. O backend é responsável por validar todas as permissões e limites.
13. Cada conta comercial possui no máximo um CPF ou CNPJ globalmente único.
14. Documento válido é obrigatório antes de publicar projetos, iniciar
    checkout ou solicitar nova liberação, sem bloquear o login ou revogar
    contatos já liberados.

Consulte `REGRAS_DE_NEGOCIO.md` para regras completas, permissões e
critérios de aceite.

## Entidades principais previstas

-   `users`
-   `user_documents` (prevista)
-   `oauth_accounts`
-   `profiles`
-   `freelancer_profiles`
-   `refresh_tokens`
-   `projects`
-   `project_contacts`
-   `project_revisions`
-   `categories`
-   `project_categories`
-   `skills`
-   `freelancer_skills`
-   `portfolio_items`
-   `plans`
-   `subscriptions`
-   `payments`
-   `webhook_events`
-   `contact_unlocks`
-   `notifications`
-   `audit_logs`

O modelo físico deve ser consolidado em migrations. As regras entre
entidades também devem ser validadas nos services e, quando apropriado,
por constraints do PostgreSQL.

## Instalação e execução local

Os comandos abaixo são um roteiro inicial. Ajuste scripts e nomes
conforme a configuração efetiva do `package.json`.

### Pré-requisitos

-   Docker e Docker Compose (ambiente local atual: Node.js 24 e PostgreSQL 17).
-   Conta Stripe para testar o fluxo de assinaturas.
-   Git.

### Clonar o repositório

``` bash
git clone <URL_DO_REPOSITORIO>
cd <PASTA_DO_PROJETO>
```

### Configurar ambiente

Crie o .env local seguindo o compose.yaml e os nomes efetivamente utilizados
pela configuração do projeto. Exemplo de conexão no Docker:

```env
NODE_ENV=development
APP_PORT=3000
DB_HOST=postgres
DB_PORT=5432
DB_NAME=flowmark
DB_USER=host
DB_PASSWORD=<senha-local-forte>
```

Configure também os segredos JWT, SMTP e, quando implementada a integração,
Stripe conforme os módulos de configuração. Nunca comite .env ou chaves.
No ambiente relatado, PostgreSQL é publicado em 127.0.0.1:15432; a API usa
postgres:5432 internamente.

### Iniciar a API e migrations

```powershell
docker compose up -d
docker compose ps
docker compose exec api npm run migrate:pending
docker compose exec api npm run migrate
docker compose logs --tail=30 api
```

As dependências são instaladas pelo comando definido no compose atual.
Para adicionar uma dependência: docker compose exec api npm install <pacote>.
Preserve package-lock.json. O executor utilizado é Umzug, não Sequelize CLI.

### Endpoints

| Método | Caminho | Situação |
|---|---|---|
| GET | /health | Base |
| POST | /api/v1/users | Cadastro inicial |
| POST | /api/v1/auth/login | Login |
| POST | /api/v1/users/me/document | Previsto |
| GET | /api/v1/users/me/document | Previsto; retorno mascarado |

### Testes locais

Use o banco de teste separado e já preparado (flowmark_test):

```powershell
docker compose exec api npm run test:unit
docker compose exec -e NODE_ENV=test -e DB_NAME=flowmark_test api npm test
```

## Integração Stripe

A integração deverá:

1.  Criar Checkout Sessions no backend.
2.  Associar o cliente e a assinatura ao usuário freelancer.
3.  Receber eventos em endpoint de webhook.
4.  Validar a assinatura do webhook usando o corpo bruto da requisição.
5.  Registrar o identificador do evento para idempotência.
6.  Atualizar status e período da assinatura.
7.  Tratar renovação, falha de pagamento e cancelamento.

O redirecionamento do Checkout não deve ser tratado como confirmação
definitiva do pagamento. A confirmação deve ser baseada nos eventos
validados da Stripe.

## Segurança

-   Hash de senha com algoritmo apropriado.
-   Tokens e segredos fora do código-fonte.
-   Refresh tokens protegidos e revogáveis.
-   Autorização no backend por papel e propriedade do recurso.
-   Validação de dados de entrada.
-   CORS restrito aos domínios autorizados.
-   Helmet e rate limiting.
-   Webhooks autenticados.
-   Proteção de dados privados de contato e identificação fiscal; não
    expor documento completo em perfis, JWT, logs ou respostas comuns.
-   Unicidade global de documentos no banco e no Service, proteção
    criptográfica e controle de acesso às informações fiscais.
-   Auditoria sem registrar senhas, tokens ou segredos.
-   HTTPS em produção.

## Testes

Os testes devem cobrir, no mínimo:

-   Cadastro, login e renovação de sessão.
-   CPF/CNPJ válido e inválido, unicidade global, concorrência e máscara.
-   Login sem documento; bloqueio de novas operações comerciais sem
    identificação e preservação dos contatos anteriormente liberados.
-   Permissões de Contratante, Freelancer e Admin.
-   Propriedade de projetos e portfólios.
-   Aprovação e revisão de projetos.
-   Webhooks inválidos e duplicados.
-   Renovação e cancelamento de assinaturas.
-   Limite de contatos por ciclo.
-   Requisições simultâneas de liberação.
-   Persistência do acesso aos contatos já liberados.

## Roadmap de desenvolvimento

1.  Preparação do projeto e configuração do ambiente.
2.  Banco de dados, migrations, models e associações.
3.  Usuários, autenticação, autorização e identificação cadastral.
4.  Perfis, habilidades e portfólio.
5.  Projetos, aprovação e revisões.
6.  Planos e integração Stripe.
7.  Liberação de contatos e limites por ciclo.
8.  Administração, auditoria e notificações.
9.  Testes, implantação e monitoramento.

## Decisões pendentes

Antes de considerar o escopo comercial fechado, definir:

-   Preços, nomes e limites oficiais dos planos.
-   Prazos de liberação por plano.
-   Status da Stripe que permitem novas liberações.
-   Tratamento de inadimplência, reembolso e chargeback.
-   Se mudanças nos planos afetam assinaturas existentes.
-   Campos de projeto que exigem nova aprovação.
-   Recursos do portfólio vinculados aos planos.
-   Política de retenção e exclusão de dados, inclusive documentos.
-   Comprovação de titularidade, correção de documento e gestão das chaves
    de proteção. Unicidade pela raiz do CNPJ ainda não definida.

## Documentação complementar

-   [`ARQUITETURA.md`](./ARQUITETURA.md) --- estrutura técnica, módulos,
    fluxos e etapas de implementação.
-   [`REGRAS_DE_NEGOCIO.md`](./REGRAS_DE_NEGOCIO.md) --- permissões,
    regras funcionais e critérios de aceite.

## Contribuição

Durante o desenvolvimento:

1.  Trabalhe em branches específicas por funcionalidade.
2.  Mantenha as regras de negócio nos services, não apenas nos
    controllers.
3.  Crie migrations para alterações no banco.
4.  Adicione testes para novos fluxos e correções.
5.  Não inclua credenciais, tokens ou dados reais de usuários no
    repositório.
6.  Atualize a documentação quando uma regra ou decisão for alterada.

## Licença

Definir a licença do projeto antes de publicar ou distribuir o
repositório.
