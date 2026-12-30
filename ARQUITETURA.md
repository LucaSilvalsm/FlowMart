# Arquitetura do FlowMark

> Revisão: 28/12/2026 — organização modular atual e identificação cadastral.

## 1. Objetivo deste documento

Este documento descreve a arquitetura técnica proposta para o
marketplace de contratação de freelancers, incluindo organização do
código, responsabilidades dos módulos, etapas de implementação e
critérios de conclusão.

A arquitetura foi planejada para começar como uma aplicação única,
modular e organizada por domínio. Não há necessidade de iniciar com
microsserviços.

## 2. Visão geral da solução

### Stack definida

-   **Runtime:** Node.js
-   **API:** Express
-   **Banco de dados:** PostgreSQL
-   **ORM:** Sequelize
-   **Migrations:** Umzug
-   **Ambiente local:** Docker Compose (Node.js 24 e PostgreSQL 17)
-   **Testes:** node:test e node:assert/strict
-   **Módulos JavaScript:** ESM (import/export)
-   **CORS:** cors
-   **Pagamentos e assinaturas:** Stripe
-   **Autenticação:** JWT com access token e refresh token
-   **Validação:** recomenda-se Zod ou biblioteca equivalente
-   **Segurança adicional:** Helmet e rate limiting

### Estilo arquitetural

A aplicação seguirá uma arquitetura **monolítica modular**, organizada
por domínio de negócio e com separação de responsabilidades inspirada em
MVC.

-   **Routes:** definem os endpoints e aplicam middlewares.
-   **Controllers:** recebem requisições HTTP, validam o fluxo e
    devolvem respostas.
-   **Services:** implementam regras de negócio e coordenam operações.
-   **Repositories:** isolam consultas e operações de persistência
    quando a complexidade justificar.
-   **Models:** representam as entidades e relacionamentos do banco.
-   **Validators:** validam os dados de entrada.
-   **Middlewares:** cuidam de autenticação, autorização, tratamento de
    erros e outras preocupações transversais.

Não é obrigatório criar um repository para toda operação simples. A
camada deve ser usada quando agregar isolamento, reutilização ou
clareza.

## 3. Organização de diretórios

Estrutura alinhada à organização atual, incluindo arquivos previstos:

```text
backend/
├── config/
│   ├── database.js
│   └── mail.js
├── database/
│   ├── migrations/
│   ├── associations.js
│   └── migrator.js
├── middleware/
│   ├── RateLimit.js
│   ├── ErrorHandler.js
│   ├── AuthMiddleware.js             # previsto
│   ├── RoleMiddleware.js             # previsto
│   └── RequireDocumentMiddleware.js  # previsto
├── src/
│   ├── Auth/
│   │   ├── AuthRoutes.js
│   │   ├── AuthController.js
│   │   ├── AuthService.js
│   │   ├── OAuthAccountModel.js
│   │   ├── OAuthAccountRepository.js
│   │   ├── RefreshTokenModel.js
│   │   └── RefreshTokenRepository.js
│   ├── Users/
│   │   ├── UserRoutes.js
│   │   ├── UserController.js
│   │   ├── UserService.js
│   │   ├── UserRepository.js
│   │   ├── UserModel.js
│   │   ├── UserDocumentModel.js      # previsto
│   │   ├── UserDocumentRepository.js # previsto
│   │   └── UserDocumentService.js    # previsto
│   ├── Profiles/
│   ├── Freelancers/
│   ├── Email/
│   ├── Router/
│   │   └── index.js
│   ├── app.js
│   └── server.js
├── utils/
│   ├── AppError.js
│   ├── PasswordUtils.js
│   ├── TokenUtils.js
│   └── DocumentUtils.js               # previsto
├── tests/
│   ├── unit/
│   └── integration/
├── compose.yaml
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

Os demais domínios previstos (Projects, Categories, Skills, Portfolio, Plans,
Subscriptions, Payments, Contacts e Admin) serão adicionados em src/ conforme
o desenvolvimento. Os arquivos de rotas permanecem nos seus respectivos
domínios; src/Router/index.js registra os módulos e o limitador geral.
src/app.js monta o roteador em /api/v1 e registra ErrorHandler após as rotas.
O domínio Users realiza o cadastro; Auth concentra autenticação, OAuth e sessões.
Model, Repository, Service, Controller e Routes são criados conforme a responsabilidade.

Os arquivos devem ser criados conforme a necessidade real do domínio.
Não é necessário manter arquivos vazios apenas para preencher a
estrutura.

## 4. Domínios da aplicação

  -----------------------------------------------------------------------
  Módulo                              Responsabilidade
  ----------------------------------- -----------------------------------
  auth                                Login, OAuth, renovação e
                                      encerramento de sessão

  users                               Cadastro, dados da conta, papel,
                                      situação e identificação fiscal

  profiles                            Dados públicos e informações gerais
                                      do perfil

  projects                            Cadastro, edição, consulta e ciclo
                                      de aprovação dos projetos

  freelancers                         Vitrine e pesquisa de freelancers

  categories                          Categorias usadas para classificar
                                      projetos

  skills                              Habilidades e associação com
                                      freelancers

  portfolio                           Itens e trabalhos apresentados pelo
                                      freelancer

  plans                               Planos comerciais e suas permissões

  subscriptions                       Ciclo de vida das assinaturas

  payments                            Histórico de pagamentos

  contacts                            Regras e histórico de liberação de
                                      contatos

  admin                               Moderação, aprovação e operações
                                      administrativas
  -----------------------------------------------------------------------

## 5. Modelo de dados em alto nível

As entidades principais previstas são:

-   `users`: conta, e-mail, hash da senha, papel e status.
-   `user_documents`: identificação fiscal privada, no máximo um documento por conta comercial.
-   `oauth_accounts`: vínculos de autenticação externa.
-   `profiles`: informações gerais do perfil.
-   `freelancer_profiles`: informações específicas do freelancer.
-   `refresh_tokens`: tokens de renovação armazenados de forma segura.
-   `projects`: dados principais dos projetos publicados.
-   `project_contacts`: informações privadas de contato do contratante.
-   `project_revisions`: versões submetidas para análise administrativa.
-   `categories` e `project_categories`: classificação dos projetos.
-   `skills` e `freelancer_skills`: habilidades dos freelancers.
-   `portfolio_items`: itens do portfólio.
-   `plans`: planos e limites comerciais.
-   `subscriptions`: assinaturas e períodos da Stripe.
-   `payments`: histórico financeiro.
-   `webhook_events`: eventos recebidos da Stripe e controle de
    idempotência.
-   `contact_unlocks`: registro permanente de contatos liberados.
-   `notifications`: notificações da aplicação.
-   `audit_logs`: trilha de ações administrativas e sensíveis.

### Identificação fiscal: modelo lógico previsto

Relação users 1 → 0..1 user_documents. A tabela é privada, separada de
profiles e freelancer_profiles.

| Campo | Tipo lógico | Restrição |
|---|---|---|
| id | UUID | PK |
| user_id | UUID | FK para users.id, NOT NULL, UNIQUE |
| person_type | PF/PJ | NOT NULL |
| document_type | CPF/CNPJ | NOT NULL; coerente com person_type |
| document_fingerprint | HMAC-SHA-256 (32 bytes ou 64 hex) | NOT NULL; UNIQUE combinado com document_type |
| document_ciphertext | BYTEA | Valor normalizado cifrado com autenticação, se necessária a recuperação |
| document_last4 | VARCHAR(4) | Sufixo para consulta mascarada |
| verified_at | TIMESTAMPTZ | NULL até futura comprovação de titularidade |
| created_at / updated_at | TIMESTAMPTZ | NOT NULL |

**Proposta técnica para a migration:** HMAC com chave exclusiva e entrada
canônica incluindo o tipo, separado do segredo de JWT e da chave de cifra.
Se recuperação for necessária, usar cifra autenticada (por exemplo AES-GCM),
nonce único e metadados de versão da chave; não persistir documento em texto
puro. Definir a necessidade de recuperação, gestão e rotação de chaves antes
de fechar a migration física. Em eventual rotação do HMAC, preservar a
unicidade durante a migração. Não usar hash simples sem chave para CPF.

Criar CHECK de compatibilidade PF/CPF e PJ/CNPJ e UNIQUE(user_id) e
UNIQUE(document_type, document_fingerprint). A validação de formato e dígitos
verificadores é feita antes da persistência em DocumentUtils e Service. CNPJ
é string de 14 posições e aceita o formato alfanumérico (12 caracteres
A–Z/0–9 e dois dígitos numéricos finais) e o formato numérico anterior.
Referência de formato: [Receita Federal — CNPJ Alfanumérico](https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/programas-e-atividades/cnpj-alfanumerico).
Não converter documentos para números. Normalizar máscara e caixa, sem
remover arbitrariamente letras ou aceitar caracteres inválidos.

Criar uma nova migration via Umzug, sem alterar migrations já executadas.
Contas existentes começam sem documento e mantêm seu estado de autenticação.
Não preencher documentos fictícios para usuários existentes. Política de
exclusão/reutilização e tratamento de conflitos permanecem a definir.

### Convenções de banco

-   Chaves primárias UUID.
-   Datas armazenadas com `TIMESTAMPTZ`, preferencialmente em UTC.
-   Valores monetários em `NUMERIC`, nunca em ponto flutuante.
-   Índices para e-mail, chaves externas da Stripe, status e campos
    usados em filtros.
-   Restrições `UNIQUE` para impedir duplicidades importantes.
-   Migrations e seeders para versionar a estrutura e os dados iniciais.
-   Não utilizar `sequelize.sync({ alter: true })` em produção.

As regras que envolvem mais de uma tabela --- por exemplo, garantir que
somente um usuário com papel `CONTRATANTE` seja dono de um projeto ---
também precisam ser verificadas na camada de serviço. Uma associação
Sequelize, isoladamente, não garante esse tipo de regra.

## 6. Fluxos técnicos principais

### 6.1 Autenticação

1.  O usuário informa e-mail e senha.
2.  A API valida os dados e procura a conta.
3.  A senha é comparada com o hash armazenado.
4.  A API verifica se a conta está ativa e o e-mail confirmado.
    A ausência de documento não impede o login.
5.  São emitidos access token e refresh token.
6.  O refresh token é armazenado como hash, com validade e estado de
    revogação.
7.  A renovação deve aplicar rotação do refresh token.
8.  O logout revoga o refresh token correspondente.

Recomendações: Argon2 para hash de senha; access tokens de curta
duração; refresh tokens rotacionados; cookies `HttpOnly`, `Secure` e
`SameSite` quando a aplicação web usar autenticação por cookie. Se
cookies forem usados, avaliar proteção CSRF.

### 6.1.1 Complementação cadastral

1. O usuário CONTRATANTE ou FREELANCER autenticado e ativo informa personType,
   documentType e documentNumber, sem userId no body.
2. UserDocumentService valida role, titularidade da sessão, compatibilidade PF/CPF
   ou PJ/CNPJ, formato e dígitos verificadores por DocumentUtils.
3. Normaliza o documento, calcula fingerprint e consulta sua disponibilidade.
4. Persiste com proteção criptográfica e trata UniqueConstraintError específico
   de user_id ou documento (409); demais erros seguem para ErrorHandler.
5. A unicidade é garantida no PostgreSQL inclusive sob concorrência.
6. Retorna somente o tipo, documento mascarado e situação da identificação.
   verified_at permanece nulo enquanto a titularidade não for comprovada.

Rotas previstas em UserRoutes.js:
- POST /api/v1/users/me/document: associação do documento (201).
- GET /api/v1/users/me/document: consulta privada e mascarada.
- 400 para documento inválido ou incompatível; 401/403 conforme autenticação
  e autorização; 409 para duplicidade ou conta já identificada.
- Não disponibilizar alteração ou exclusão livre nesta fase.

RequireDocumentMiddleware consulta o estado persistido e impede novas operações
comerciais sem documento (403 DOCUMENT_REQUIRED), depois de autenticação e
autorização por role. Os Services comerciais também validam a regra; JWT não
é fonte exclusiva de verdade. Não registrar documento em JWT, respostas comuns
ou logs. Limitar tentativas de vinculação para reduzir abuso e enumeração.
A comprovação de titularidade é separada da validade cadastral e permanece
pendente de definição.

O middleware não impede login, complementação cadastral, edição do perfil,
consultas permitidas, cancelamento ou acesso a contatos já liberados.

### 6.2 Publicação e aprovação de projetos

1.  O contratante autenticado, ativo e com documento cadastrado válido cria um projeto.
2.  O projeto entra como `PENDING`.
3.  Um administrador analisa o conteúdo.
4.  O administrador aprova ou rejeita.
5.  Somente projetos `APPROVED` ficam disponíveis na área pública.
6.  Uma alteração relevante em projeto aprovado cria uma nova revisão.
7.  A versão atualmente aprovada continua pública enquanto a revisão
    estiver pendente.
8.  Após aprovação, a nova revisão passa a ser a versão publicada.

A implementação deverá manter claramente separados o conteúdo aprovado e
o conteúdo ainda em análise. Pode-se usar uma tabela de revisões com
referência à revisão publicada, ou outra estratégia equivalente que
preserve o mesmo comportamento.

### 6.3 Assinatura e pagamentos

1.  O freelancer escolhe um plano.
2.  A API valida conta ativa, role e documento cadastrado antes de criar
    uma sessão de Checkout na Stripe.
3.  A Stripe processa o pagamento.
4.  A aplicação atualiza a assinatura por meio de webhooks verificados.
5.  Cada evento é registrado para impedir processamento duplicado.
6.  O ciclo e os benefícios são calculados com base nos períodos
    informados pela Stripe.
7.  O cancelamento agendado mantém os benefícios até o fim do período
    pago.

A confirmação de pagamento ou mudança de status não deve depender apenas
do redirecionamento do navegador. Webhooks assinados são a fonte de
atualização do estado da assinatura.

### 6.4 Liberação de contatos

A operação deve ser transacional:

1.  Validar usuário ativo e papel `FREELANCER`. Para nova liberação,
    exigir documento cadastrado válido; não exigir documento para consultar
    contato já liberado.
2.  Validar se o projeto está aprovado e ativo.
3.  Verificar se o contato já foi liberado anteriormente.
4.  Verificar se existe assinatura elegível.
5.  Verificar o prazo de liberação do plano.
6.  Contar as liberações realizadas no ciclo vigente.
7.  Comparar a quantidade com o limite contratado.
8.  Registrar a liberação e a assinatura/ciclo que a autorizou.
9.  Retornar os dados privados do contato.

Para evitar que requisições simultâneas ultrapassem o limite, bloquear a
linha da assinatura dentro da transação (`SELECT ... FOR UPDATE`, ou
mecanismo equivalente suportado pelo Sequelize/PostgreSQL).

Uma liberação já registrada permanece acessível ao freelancer, mesmo
depois do cancelamento ou encerramento da assinatura.

## 7. Segurança e proteção de dados

-   Nunca armazenar senhas em texto puro.
-   Nunca retornar hash de senha ou segredos em respostas da API.
    Refresh token bruto somente pelo cookie HttpOnly previsto; nunca no JSON.
-   Guardar segredos em variáveis de ambiente.
-   Validar entradas no backend.
-   Aplicar autenticação e autorização em rotas privadas.
-   Não confiar em controles de interface para restringir ações.
-   Restringir CORS aos domínios autorizados.
-   Usar Helmet e rate limiting, principalmente em login, cadastro e
    recuperação de senha.
-   Verificar assinatura dos webhooks da Stripe.
-   Não registrar dados privados de contato ou credenciais em logs.
-   Proteger os dados de contato com autorização no serviço e nas
    consultas.
-   Registrar ações administrativas relevantes em `audit_logs`, sem documento integral.
-   Manter documento fiscal em entidade privada, com acesso mínimo, mascaramento,
    segregação de chaves e proteção de backups.
-   Não confundir validação de dígitos com comprovação de titularidade.

## 8. Etapas de desenvolvimento

### Etapa 1 --- Preparação do projeto

-   Criar repositório Git.
-   Inicializar Node.js e configurar scripts.
-   Instalar Express, Sequelize, PostgreSQL driver e dependências de
    segurança.
-   Configurar variáveis de ambiente.
-   Criar `app.js` e `server.js`.
-   Configurar tratamento centralizado de erros e logging.

**Conclusão:** API inicia localmente, lê configurações e responde a uma
rota de saúde.

### Etapa 2 --- Banco e fundação dos modelos

-   Configurar conexão PostgreSQL.
-   Configurar migrations e seeders.
-   Criar enums e tabelas fundamentais.
-   Definir chaves estrangeiras, índices e restrições.
-   Criar modelos Sequelize e associações.
-   Criar seed inicial de categorias e planos somente após validar os
    dados comerciais.

**Conclusão:** migrations executam e revertem corretamente; associações
são testadas.

### Etapa 3 --- Usuários e autenticação

-   Cadastro de contratante e freelancer.
-   Criação controlada de administradores.
-   Login e logout.
-   Access token e refresh token com rotação.
-   Recuperação de senha, se incluída no escopo.
-   Middlewares de autenticação e autorização.
-   Bloqueio de contas inativas ou bloqueadas.
-   Complementação cadastral com CPF/CNPJ único e validado, separada da
    confirmação de e-mail; migration, utils, Service, rotas e testes.
-   Controle de elegibilidade documental para operações comerciais.

**Conclusão:** testes cobrem autenticação, expiração, revogação e acesso
por papel.

### Etapa 4 --- Perfis e vitrine

-   Perfil geral.
-   Perfil específico do freelancer.
-   Cadastro de habilidades.
-   Cadastro e edição de portfólio.
-   Pesquisa e filtros da vitrine.
-   Regras de visibilidade associadas ao plano, se aplicáveis.

**Conclusão:** freelancers conseguem administrar seu próprio perfil e
contratantes conseguem consultar os perfis públicos permitidos.

### Etapa 5 --- Projetos e moderação

-   Cadastro de projetos.
-   Edição e encerramento.
-   Categorias e requisitos.
-   Aprovação e rejeição pelo administrador.
-   Revisões de projetos já aprovados.
-   Histórico de decisões administrativas.

**Conclusão:** nenhum projeto pendente ou rejeitado aparece como
aprovado na área pública.

### Etapa 6 --- Planos e integração Stripe

-   Cadastro dos planos.
-   Integração Checkout.
-   Persistência de clientes e assinaturas.
-   Endpoint de webhook.
-   Validação de assinatura do webhook.
-   Idempotência de eventos.
-   Tratamento de renovação, falha de pagamento e cancelamento.

**Conclusão:** o estado local da assinatura acompanha os eventos
confirmados da Stripe.

### Etapa 7 --- Liberação de contatos

-   Consulta de elegibilidade.
-   Aplicação do prazo de liberação.
-   Aplicação do limite por ciclo.
-   Registro único por freelancer/projeto.
-   Transação com bloqueio para concorrência.
-   Acesso permanente aos contatos já liberados.

**Conclusão:** testes comprovam limite, duplicidade, concorrência e
persistência do acesso.

### Etapa 8 --- Administração, auditoria e notificações

-   Painel/API administrativa.
-   Gestão de usuários e moderação.
-   Gestão de planos conforme permissões definidas.
-   Notificações.
-   Auditoria de ações sensíveis.

**Conclusão:** ações administrativas são protegidas e rastreáveis.

### Etapa 9 --- Testes, implantação e operação

-   Testes unitários dos services.
-   Testes de integração dos endpoints.
-   Testes de autorização por papel.
-   Testes de webhook e idempotência.
-   Testes de concorrência na liberação de contatos.
-   Configuração de produção, HTTPS, backup e monitoramento.
-   Documentação de deploy e recuperação.

**Conclusão:** fluxos críticos possuem testes automatizados e
procedimento de operação documentado.

## 9. Estratégia de testes

Priorizar testes para:

-   Cadastro com papéis permitidos.
-   Tentativa de cadastro público como ADMIN.
-   Documento válido/inválido, PF/PJ, CPF e CNPJ numérico/alfanumérico.
-   Unicidade por conta e global entre roles, máscara, caixa e concorrência.
-   Login sem documento e bloqueio de publicação, checkout e nova liberação.
-   Proteção de respostas, cancelamento e acesso permanente a contatos já liberados.
-   Acesso a rotas por papel incorreto.
-   Edição de projeto de outro contratante.
-   Aprovação por usuário que não é administrador.
-   Projeto pendente não aparecer na busca pública.
-   Revisão pendente não substituir a versão aprovada.
-   Webhook inválido ou repetido.
-   Assinatura cancelada no fim do ciclo manter benefícios até a data
    final.
-   Assinatura inadimplente não liberar novos contatos, conforme
    política comercial definida.
-   Limite de contatos por ciclo.
-   Duas requisições simultâneas não ultrapassarem o limite.
-   Contato previamente liberado continuar acessível após fim da
    assinatura.

## 10. Decisões que ainda precisam ser confirmadas

Antes de fechar migrations e regras comerciais, confirmar:

1.  Valores, nomes e limites oficiais dos planos.
2.  Se a contagem de contatos considera apenas liberações feitas no
    ciclo da assinatura que autorizou a operação.
3.  Qual status da Stripe será considerado elegível para novas
    liberações --- especialmente `past_due` e `unpaid`.
4.  Se alterações de preço e benefícios dos planos afetam assinaturas
    existentes ou apenas novas assinaturas.
5.  Quais campos de um projeto são considerados alterações relevantes e
    exigem nova aprovação.
6.  Quais recursos do portfólio variam conforme o plano.
7.  Política de exclusão, retenção e anonimização de dados pessoais,
    incluindo reutilização de documentos.
8.  Comprovação de titularidade, correção de documento e disputa cadastral.
9.  Necessidade de recuperar documento completo, custódia e rotação de chaves,
    e eventual regra comercial de unicidade pela raiz do CNPJ.

Esses pontos não devem ser tratados como definidos até haver uma decisão
explícita.

## 11. Critério arquitetural final

Manter o sistema como uma API Node.js/Express modular, com PostgreSQL e
Sequelize. Separar os domínios sem distribuir prematuramente a aplicação
em microsserviços. Priorizar integridade transacional, autorização no
backend, histórico auditável e migrations reproduzíveis.
