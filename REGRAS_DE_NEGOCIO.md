# Regras de Negócio do FlowMark

> Revisão: 28/12/2026 — identificação cadastral e autorização comercial.

## 1. Objetivo

Este documento centraliza as regras funcionais do marketplace que
conecta contratantes e freelancers. Ele deve orientar o backend, o
frontend, os testes e as decisões administrativas.

## 2. Perfis de usuário

O sistema possui três papéis:

  -----------------------------------------------------------------------
  Papel                               Descrição
  ----------------------------------- -----------------------------------
  `CONTRATANTE`                       Pessoa ou empresa que publica
                                      projetos e procura profissionais

  `FREELANCER`                        Profissional que apresenta
                                      portfólio, pesquisa projetos e pode
                                      assinar um plano para liberar
                                      contatos

  `ADMIN`                             Responsável por moderação e
                                      operações administrativas
  -----------------------------------------------------------------------

### Regras

1.  Cada conta possui somente um papel.
2.  O cadastro público permite criar contas `CONTRATANTE` ou
    `FREELANCER`.
3.  A criação de `ADMIN` ocorre por procedimento controlado, nunca pelo
    cadastro público.
4.  O usuário não pode alterar o próprio papel.
5.  O backend deve validar o papel em todas as operações protegidas.
6.  O usuário só pode alterar os próprios dados, respeitando as
    permissões do módulo.
7.  Uma conta bloqueada não pode executar operações autenticadas que
    dependam de uma conta ativa.
8.  O e-mail deve ser normalizado e único globalmente.

## 3. Cadastro, login e sessão

1.  O sistema deve armazenar senha somente como hash seguro.
2.  O login deve validar credenciais e situação da conta.
3.  A API deve emitir access token e refresh token.
4.  Refresh tokens devem ser armazenados de forma protegida, com
    validade e possibilidade de revogação.
5.  A renovação deve aplicar rotação do refresh token.
6.  O logout deve revogar a sessão/token de renovação correspondente.
7.  Endpoints privados exigem autenticação.
8.  A autorização deve ser aplicada no backend, mesmo que a interface
    esconda ações não permitidas.

### 3.1 Identificação cadastral (CPF/CNPJ)

| ID | Regra |
|---|---|
| RN-ID-001 | O cadastro inicial de CONTRATANTE e FREELANCER pode ocorrer sem documento. A confirmação do e-mail permite a ativação e o login, mas não comprova a identidade fiscal. |
| RN-ID-002 | A identificação é obrigatória ao completar o cadastro, antes de qualquer nova operação comercial contemplada no escopo do FlowMark. |
| RN-ID-003 | Cada conta comercial pode possuir somente um documento fiscal principal: CPF para pessoa física (PF) ou CNPJ para pessoa jurídica (PJ). O tipo de pessoa é independente da role. |
| RN-ID-004 | Cada CPF e cada CNPJ completo devem ser únicos globalmente, independentemente da role e do formato de apresentação; duas contas não podem compartilhar o mesmo documento. |
| RN-ID-005 | O documento deve ser normalizado, ter formato e dígitos verificadores válidos. CPF tem 11 dígitos; CNPJ tem 14 posições, aceita padrão numérico ou alfanumérico (12 primeiras posições A–Z/0–9 e duas últimas numéricas). |
| RN-ID-006 | Validade estrutural não comprova existência, titularidade ou representação da pessoa jurídica. O processo de comprovação de titularidade permanece pendente de definição. |
| RN-ID-007 | A conta ativa sem documento pode autenticar-se, completar seu cadastro, consultar conteúdo permitido e editar seus dados e portfólio conforme a role. |
| RN-ID-008 | Publicar projeto, iniciar checkout de assinatura e solicitar nova liberação de contato exigem documento cadastrado e válido, conta ativa, role adequada e demais condições da operação. |
| RN-ID-009 | Não permitir alteração ou exclusão livre do documento pelo usuário. Correções exigem procedimento autorizado e auditado, a definir. |
| RN-ID-010 | As mesmas regras valem para contas criadas por OAuth, quando implementado. A unicidade deve ser garantida no PostgreSQL inclusive sob concorrência. |
| RN-ID-011 | Não expor CPF/CNPJ completo em perfis públicos, respostas comuns, JWT, logs ou auditorias. A própria conta poderá consultar uma versão mascarada, mediante autorização. |
| RN-ID-012 | Contas ADMIN, criadas por procedimento controlado, não adquirem permissões comerciais por possuir documento; a exigência cadastral comercial se aplica a CONTRATANTE e FREELANCER. |
| RN-ID-013 | Uma conta continua possuindo uma única role. A unicidade do documento não impede que uma mesma pessoa possua CPF em uma conta e CNPJ distinto em outra; eventual vinculação entre titular e empresa não integra a regra atual. |
| RN-ID-014 | A falta de documento não deve impedir cancelamento de assinatura nem revogar contatos anteriormente liberados, preservadas autenticação, titularidade e demais regras de acesso. |

A exigência documental não introduz propostas, checkout de serviços entre as
partes, comissão, carteira ou repasse a freelancers. A monetização continua
baseada em assinaturas de freelancers e liberação de contatos.

A ausência de identificação é distinta dos estados da conta e da assinatura.
Não criar uma role ou um status de conta específico para representar PF/PJ.

## 4. Perfis e portfólio

### Perfil geral

1.  Cada usuário possui um perfil associado à sua conta.
2.  O usuário pode visualizar e atualizar somente os próprios dados
    privados.
3.  Dados apresentados publicamente devem ser limitados aos campos
    definidos como públicos.

### Perfil de freelancer

1.  O perfil específico de freelancer pertence a uma conta `FREELANCER`.
2.  O freelancer pode cadastrar e atualizar suas habilidades.
3.  O freelancer pode cadastrar, editar e remover itens do próprio
    portfólio.
4.  Um freelancer não pode modificar o perfil ou portfólio de outro
    usuário.
5.  A disponibilidade de recursos ou visibilidade do portfólio pode
    variar conforme o plano, caso essa regra seja confirmada
    comercialmente.

## 5. Projetos

### Publicação

1.  Somente usuários `CONTRATANTE` ativos, com documento cadastrado e
    válido, podem publicar projetos (RN-ID-008).
2.  O projeto deve pertencer ao contratante que o criou.
3.  Um novo projeto inicia com status `PENDING`.
4.  Projeto pendente não aparece na listagem pública de projetos
    aprovados.
5.  Somente usuários `ADMIN` podem aprovar ou rejeitar projetos.
6.  Projeto aprovado recebe registro do administrador responsável e data
    da aprovação.
7.  Projeto rejeitado não aparece na listagem pública.
8.  O contratante pode editar somente os próprios projetos.
9.  Projeto encerrado não permite novas liberações de contato.

### Estados sugeridos

  Estado       Significado
  ------------ --------------------------------------------------------
  `PENDING`    Aguardando análise administrativa
  `APPROVED`   Aprovado e disponível conforme critérios de publicação
  `REJECTED`   Rejeitado pela administração
  `CLOSED`     Encerrado pelo fluxo permitido
  `REMOVED`    Removido ou ocultado por ação administrativa

A transição entre estados deve ser controlada pelo backend. A aplicação
deve registrar quem realizou ações administrativas relevantes.

### Alterações e revisões

1.  Alterações relevantes em projeto aprovado exigem nova aprovação
    administrativa.
2.  A alteração deve gerar uma revisão identificável e auditável.
3.  Enquanto uma revisão estiver pendente, a última versão aprovada
    continua sendo a versão pública.
4.  A nova versão só substitui a versão pública depois da aprovação.
5.  Revisões rejeitadas não substituem o conteúdo aprovado.
6.  O sistema deve registrar autor, data, status e responsável pela
    análise da revisão.

A lista exata de campos considerados relevantes precisa ser definida
antes da implementação final.

## 6. Assinaturas e monetização

1.  A monetização do marketplace ocorre por assinatura dos freelancers.
2.  O marketplace não cobra comissão sobre o valor dos serviços
    contratados entre as partes.
3.  Somente usuários `FREELANCER` ativos, com documento cadastrado e
    válido, podem contratar um plano e iniciar checkout (RN-ID-008).
4.  Os planos determinam os benefícios comerciais, como limite de
    contatos e prazo de liberação, conforme configuração vigente.
5.  O pagamento e o ciclo de cobrança são processados pela Stripe.
6.  A aplicação deve atualizar o estado da assinatura com base em
    webhooks autenticados da Stripe.
7.  O processamento de webhook deve ser idempotente: o mesmo evento não
    pode gerar efeitos duplicados.
8.  A assinatura deve registrar o período vigente informado pela Stripe.
9.  A aplicação deve manter histórico de pagamentos e eventos
    relevantes.
10. A existência de uma assinatura não significa, por si só, que o
    usuário está elegível para liberar novos contatos; a elegibilidade
    depende do status e da política comercial.

### Cancelamento

1.  O cancelamento solicitado pelo freelancer é programado para o fim do
    período pago, conforme `cancel_at_period_end`.
2.  Os benefícios permanecem ativos até o encerramento do período já
    pago.
3.  Depois da data final, não são permitidas novas liberações de contato
    sem uma assinatura elegível.
4.  Contatos já liberados permanecem acessíveis permanentemente ao
    freelancer.

### Renovação e limite

1.  O limite de contatos é renovado conforme o ciclo da assinatura
    informado pela Stripe.
2.  A contagem deve considerar o ciclo correto e a assinatura que
    autorizou cada liberação.
3.  O sistema deve impedir ultrapassagem do limite, inclusive quando
    houver requisições simultâneas.
4.  A operação de liberação deve ser atômica e transacional.

### Inadimplência

A política para estados como `past_due` e `unpaid` precisa ser
confirmada. Como regra operacional provisória, não liberar novos
contatos quando a assinatura não estiver em estado explicitamente
elegível. Não remover liberações já realizadas.

## 7. Liberação de contatos

1.  Somente usuários autenticados e ativos com papel `FREELANCER` e
    documento cadastrado e válido podem solicitar nova liberação (RN-ID-008).
2.  O projeto precisa estar aprovado e ativo.
3.  O freelancer precisa possuir assinatura elegível.
4.  O prazo de liberação definido pelo plano deve ter sido cumprido.
5.  O limite do ciclo não pode ter sido excedido.
6.  A mesma combinação freelancer/projeto só pode ser liberada uma vez.
7.  A liberação deve ser registrada com data, freelancer, projeto e
    assinatura que a autorizou.
8.  Os dados privados do contratante não podem ser expostos antes da
    liberação.
9.  Depois da liberação, o freelancer mantém acesso aos dados daquele
    contato permanentemente.
10. O fim, cancelamento ou não renovação da assinatura não revoga
    liberações anteriores.
11. O encerramento do projeto impede novas liberações, mas não apaga
    automaticamente o histórico de liberações existentes.
12. O backend deve verificar todas essas condições; não basta bloquear o
    botão no frontend.

### Concorrência

A verificação do limite e a criação da liberação devem ocorrer na mesma
transação. A implementação deve bloquear ou serializar a atualização da
assinatura para impedir que duas requisições simultâneas consumam o
último contato disponível ao mesmo tempo.

## 8. Administração e moderação

1.  Somente `ADMIN` pode aprovar ou rejeitar projetos.
2.  Somente `ADMIN` pode aprovar ou rejeitar revisões de projetos.
3.  Operações administrativas devem ser protegidas por middleware e
    validação no serviço.
4.  Alterações administrativas relevantes devem gerar auditoria.
5.  O gerenciamento de usuários e planos deve respeitar permissões
    administrativas específicas.
6.  Nenhum endpoint administrativo pode depender apenas de uma restrição
    visual no frontend.

## 9. Privacidade e segurança

1.  Dados de contato do contratante são privados até a liberação.
2.  A API deve retornar somente os campos necessários para cada papel.
3.  Senhas, hashes, segredos, tokens de renovação brutos e CPF/CNPJ
    completos não devem aparecer em logs ou respostas comuns. O access
    token é entregue apenas pelas respostas previstas de autenticação;
    o refresh token é entregue em cookie HttpOnly.
4.  Acesso a dados deve ser validado no backend.
5.  Ações sensíveis devem ser auditáveis sem registrar credenciais ou
    dados desnecessários.
6.  A aplicação deve aplicar validação de entrada e proteção contra
    abuso em endpoints sensíveis.

## 10. Matriz resumida de permissões

  ---------------------------------------------------------------------------
  Ação                      Contratante         Freelancer              Admin
  ------------------ ------------------ ------------------ ------------------
  Criar conta                       Sim                Sim                Não
  pública                                                  

  Criar projeto                     Sim                Não  Conforme operação
                                                               administrativa

  Editar próprio                    Sim                Não Conforme moderação
  projeto                                                  

  Aprovar/rejeitar                  Não                Não                Sim
  projeto                                                  

  Criar/editar                      Não                Sim Conforme moderação
  próprio portfólio                                        

  Assinar plano                     Não                Sim      Não se aplica

  Solicitar                         Não                Sim      Não se aplica
  liberação de                                             
  contato                                                  

  Consultar contato       Não se aplica   Sim, se liberado           Conforme
  liberado                                                        necessidade
                                                               administrativa

  Gerenciar usuários                Não                Não      Sim, conforme
                                                                   permissões

  Gerenciar planos                  Não                Não                Sim
  ---------------------------------------------------------------------------

"Conforme operação administrativa" não significa permissão irrestrita:
ações de administração devem ser definidas e auditadas.

A matriz de papéis pressupõe conta ativa e, para publicar projetos, assinar
planos e liberar novos contatos, identificação cadastral válida (RN-ID-008).
O documento não altera permissões por role. Consultas de contatos já
liberados e cancelamento não ficam condicionados ao novo cadastro de documento.

## 11. Critérios de aceite dos principais fluxos

### Usuários

-   Um usuário não consegue cadastrar uma conta como `ADMIN` pelo
    endpoint público.
-   Um usuário não consegue mudar o próprio papel.
-   Uma conta bloqueada não consegue executar ações privadas.

### Identificação cadastral

-   Conta ativa sem documento autentica-se e pode completar o cadastro.
-   PF com CPF válido e PJ com CNPJ válido são aceitos em ambas as roles comerciais.
-   CPF/CNPJ inválido, tipo incompatível e segundo documento para a mesma conta são recusados.
-   Duplicatas com/sem máscara ou diferença de caixa no CNPJ são recusadas inclusive entre roles distintas.
-   CNPJ tradicional e alfanumérico são cobertos por testes.
-   Duas vinculações simultâneas do mesmo documento resultam em no máximo uma associação persistida.
-   Sem documento, publicar projeto, iniciar checkout ou solicitar nova liberação é recusado pelo backend (403).
-   Documento não é retornado em JWT ou perfis públicos; consulta privada retorna versão mascarada.
-   Contato já liberado e cancelamento não são bloqueados exclusivamente pela ausência de documento.

### Projetos

-   Um freelancer não consegue publicar projeto.
-   Um contratante não consegue editar projeto de outro contratante.
-   Um projeto `PENDING` ou `REJECTED` não aparece como aprovado.
-   Um usuário que não é administrador não consegue aprovar projeto.
-   Uma revisão pendente não substitui a versão pública aprovada.

### Assinaturas

-   Somente freelancer consegue assinar.
-   Webhook inválido não altera assinatura.
-   Webhook repetido não duplica pagamento ou alteração.
-   Cancelamento no fim do ciclo preserva benefícios até a data final.

### Contatos

-   Sem assinatura elegível, não há nova liberação.
-   O limite do plano não pode ser ultrapassado.
-   Uma liberação duplicada não consome novo contato.
-   Uma liberação anterior permanece acessível depois do término da
    assinatura.
-   Duas requisições simultâneas não ultrapassam o limite.

## 12. Decisões comerciais e funcionais pendentes

Os itens abaixo ainda precisam de confirmação explícita:

-   Nome, preço e limite de cada plano.
-   Prazo de liberação de contatos por plano.
-   Quais status Stripe permitem novas liberações.
-   Tratamento de `past_due`, `unpaid`, reembolso e chargeback.
-   Se alterações de plano afetam assinaturas já ativas.
-   Quais campos de projeto exigem nova aprovação.
-   Quais recursos do portfólio dependem do plano.
-   Regras de retenção, exclusão e anonimização de dados, inclusive se um
    documento pode ser reutilizado após exclusão definitiva.
-   Procedimento de comprovação de titularidade/representação e correção
    de documentos, com tratamento de disputas e prevenção de apropriação.
-   Se a identificação deve ser única também pela raiz do CNPJ (atualmente
    vale o CNPJ completo).

Até a confirmação, esses itens devem ser tratados como decisões
pendentes, não como regras definitivas.
