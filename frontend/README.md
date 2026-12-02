# Blue-Academy: Frontend

App Angular único do Blue-Academy, com três áreas: **venda** (pública), **admin** (painel) e **customer** (área do cliente). Visão geral do projeto no [`README.md`](../README.md) da raiz; a API está documentada em [`backend/README.md`](../backend/README.md).

> Status: em construção. Este README descreve a estrutura planejada.

## Stack

| Item        | Tecnologia                                                      |
| ----------- | --------------------------------------------------------------- |
| Framework   | Angular (standalone components, signals)                        |
| Formulários | Reactive Forms                                                  |
| Rotas       | `loadComponent` (lazy) com `authGuard` e `roleGuard`            |
| Pagamento   | Tokenização de cartão direto na API do Pagar.me (chave pública) |
| CEP         | ViaCEP                                                          |

Biblioteca de UI/estilos: não definida.

## Setup

```bash
cd frontend
npm install
npm start          # http://localhost:4200
```

O backend deve estar rodando em `http://localhost:3000` (CORS liberado para `localhost:4200`).

### Configuração (`src/environments/environment.ts`)

```ts
export const environment = {
  apiUrl: 'http://localhost:3000',
  pagarmePublicKey: 'pk_test_xxx',
};
```

A chave **secreta** do Pagar.me nunca entra no front; ela fica só no `.env` do backend.

## Estrutura

```
src/app/
├─ core/                   autenticação e infraestrutura
│  ├─ auth.service.ts      login, sessão, role (signals)
│  ├─ auth.guard.ts        authGuard e roleGuard
│  ├─ auth.interceptor.ts  anexa o Bearer token nas rotas autenticadas
│  └─ login.page.ts        login único (admin, operador e cliente)
├─ shared/                 componentes, validators e máscaras reutilizáveis
├─ public/                 venda (sem login)
│  ├─ public.layout.ts     header/footer com os dados de GET /public/company
│  ├─ planos.page.ts
│  ├─ cadastro.page.ts
│  └─ checkout.page.ts
├─ admin/                  painel (ADMIN e OPERATOR)
│  ├─ admin.layout.ts      sidebar + router-outlet
│  ├─ dashboard/
│  ├─ plans/
│  ├─ vouchers/
│  ├─ customers/
│  ├─ subscriptions/
│  ├─ charges/
│  ├─ company/             somente ADMIN
│  └─ users/               somente ADMIN
└─ customer/               área do cliente (CUSTOMER)
   ├─ conta.layout.ts
   ├─ assinatura.page.ts
   └─ cobrancas.page.ts
```

## Rotas

| Rota                   | Área     | Acesso              |
| ---------------------- | -------- | ------------------- |
| `/planos`              | public   | aberto              |
| `/cadastro`            | public   | aberto              |
| `/checkout`            | public   | aberto              |
| `/login`               | core     | aberto              |
| `/admin/dashboard`     | admin    | `ADMIN`, `OPERATOR` |
| `/admin/plans`         | admin    | `ADMIN`, `OPERATOR` |
| `/admin/vouchers`      | admin    | `ADMIN`, `OPERATOR` |
| `/admin/customers`     | admin    | `ADMIN`, `OPERATOR` |
| `/admin/subscriptions` | admin    | `ADMIN`, `OPERATOR` |
| `/admin/charges`       | admin    | `ADMIN`, `OPERATOR` |
| `/admin/company`       | admin    | `ADMIN`             |
| `/admin/users`         | admin    | `ADMIN`             |
| `/conta/assinatura`    | customer | `CUSTOMER`          |
| `/conta/cobrancas`     | customer | `CUSTOMER`          |

Rota desconhecida redireciona para `/planos`.

## Login único

Uma única tela `/login` atende todas as roles. Após autenticar, o redirecionamento depende da role: `ADMIN` e `OPERATOR` vão para `/admin`, `CUSTOMER` vai para `/conta`. Se o usuário foi enviado ao login por uma rota protegida, volta para ela (`returnUrl`).

O `authGuard` exige sessão; o `roleGuard('ADMIN', ...)` restringe por role e, sem permissão, devolve o usuário à sua área inicial.

### Contrato com a API

- `POST /auth/login` recebe `{ email, password }` e devolve `{ accessToken }`.
- O token (JWT) carrega `sub`, `name`, `role` e `customerId`, e expira em 1 dia. Como o login devolve só o token, o front lê `role` e `customerId` do payload para decidir a navegação. Essa leitura serve só à interface: a autorização real é feita pelo backend em toda requisição.
- Resposta `401` em qualquer requisição autenticada (token expirado, inválido ou usuário inativo): o front limpa a sessão e leva o usuário para `/login`, preservando o `returnUrl`.
- O `403` (role sem permissão) não derruba a sessão: o usuário volta à sua área inicial.

## Fluxo de venda

1. **Planos** (`/planos`): lista os planos de `GET /public/plans`; o plano escolhido fica no estado do `CheckoutService`.
2. **Cadastro** (`/cadastro`): e-mail, senha e confirmação de senha, CPF, data de nascimento, nome, sobrenome, DDI, celular e aceite de comunicações. Validação de CPF e máscara.
3. **Checkout** (`/checkout`): cartão, endereço (preenchimento automático por CEP via ViaCEP), voucher e resumo. Ao finalizar:
   - o front tokeniza o cartão em `POST https://api.pagar.me/core/v5/tokens` com a chave pública;
   - envia ao backend (`POST /public/checkout`) **só o `cardToken`**, com plano, cliente, endereço e voucher.

O valor cobrado é sempre calculado pelo backend; o total exibido no resumo é apenas informativo.

## Tela de empresa (`/admin/company`)

Somente `ADMIN`, usando `GET /company` e `PATCH /company`.

- O formulário envia só os 10 campos editáveis: `name`, `cnpj`, `email`, `phone`, `zipCode`, `street`, `number`, `district`, `city` e `state`. Campo extra no corpo volta `400` (o backend recusa campos fora da lista).
- Todos os campos são obrigatórios: não enviar `null` nem texto vazio.
- `cnpj` e `zipCode` podem ir com máscara; o backend grava só os dígitos.
- A resposta não inclui `licenseKey` nem `licenseToken`, e o front não tem tela para eles.
- Enviar só o que mudou é suficiente: o backend ignora campos iguais ao valor atual e, sem alterações, não grava.

## Convenções

- Standalone components, sem NgModules. Páginas e layouts carregados com `loadComponent`.
- Dependências com `inject()`. Estado com `signal()`/`computed()`; sem store global.
- Validadores compartilhados em `shared/` (`cpfValido`, `luhn`) e máscaras (CPF, CEP, celular, cartão, vencimento).
- Dados de cartão existem só no formulário e na chamada de tokenização: nunca vão para a API do Blue-Academy, `console.log`, `localStorage` ou estado compartilhado.
- O `authInterceptor` anexa o token em toda requisição à `apiUrl`, exceto as rotas públicas (`/public/*`) e o `/auth/login`. No backend, toda rota fora do `@Public()` exige token.
- Textos da interface em pt-BR. No código, `Customer` (na tela, "Cliente").

## Pontos de atenção

1. **Sessão:** hoje o token fica em `localStorage` (chave `session`). Revisar se esse modelo atende antes de ir para produção.
2. **Voucher:** o botão "Aplicar" depende do endpoint `POST /public/vouchers/validate`, que recalcula o total antes de finalizar.
3. **Endpoints públicos:** `GET /public/plans`, `POST /public/checkout`, `POST /public/vouchers/validate` e `GET /public/company` precisam estar marcados com `@Public()` no backend; sem isso, o guard global responde `401`.
4. **Biblioteca de UI, tema e identidade visual** (header/footer com a logo da unidade) ainda não definidos.
5. **Em construção:** telas do admin, área do cliente, testes, build e deploy.
