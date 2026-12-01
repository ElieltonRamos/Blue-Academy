# Blue-Academy: Frontend

App Angular único do Blue-Academy, com três áreas: **venda** (pública), **admin** (painel) e **customer** (área do cliente). Visão geral do projeto no [`README.md`](../README.md) da raiz; a API está documentada em [`backend/README.md`](../backend/README.md).

> Status: em construção. Este README descreve a estrutura planejada.

## Stack

| Item        | Tecnologia                                                       |
| ----------- | ---------------------------------------------------------------- |
| Framework   | Angular (standalone components, signals)                         |
| Formulários | Reactive Forms                                                   |
| Rotas       | `loadComponent` (lazy) com `authGuard` e `roleGuard`            |
| Pagamento   | Tokenização de cartão direto na API do Pagar.me (chave pública)  |
| CEP         | ViaCEP                                                           |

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
│  ├─ public.layout.ts     header/footer com os dados da Company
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

| Rota                     | Área     | Acesso                |
| ------------------------ | -------- | --------------------- |
| `/planos`                | public   | aberto                |
| `/cadastro`              | public   | aberto                |
| `/checkout`              | public   | aberto                |
| `/login`                 | core     | aberto                |
| `/admin/dashboard`       | admin    | `ADMIN`, `OPERATOR`   |
| `/admin/plans`           | admin    | `ADMIN`, `OPERATOR`   |
| `/admin/vouchers`        | admin    | `ADMIN`, `OPERATOR`   |
| `/admin/customers`       | admin    | `ADMIN`, `OPERATOR`   |
| `/admin/subscriptions`   | admin    | `ADMIN`, `OPERATOR`   |
| `/admin/charges`         | admin    | `ADMIN`, `OPERATOR`   |
| `/admin/company`         | admin    | `ADMIN`               |
| `/admin/users`           | admin    | `ADMIN`               |
| `/conta/assinatura`      | customer | `CUSTOMER`            |
| `/conta/cobrancas`       | customer | `CUSTOMER`            |

Rota desconhecida redireciona para `/planos`.

## Login único

Uma única tela `/login` atende todas as roles. Após autenticar, o redirecionamento depende da role: `ADMIN` e `OPERATOR` vão para `/admin`, `CUSTOMER` vai para `/conta`. Se o usuário foi enviado ao login por uma rota protegida, volta para ela (`returnUrl`).

O `authGuard` exige sessão; o `roleGuard('ADMIN', ...)` restringe por role e, sem permissão, devolve o usuário à sua área inicial.

## Fluxo de venda

1. **Planos** (`/planos`): lista os planos de `GET /public/plans`; o plano escolhido fica no estado do `CheckoutService`.
2. **Cadastro** (`/cadastro`): e-mail, CPF, data de nascimento, nome, sobrenome, DDI, celular e aceite de comunicações. Validação de CPF e máscara.
3. **Checkout** (`/checkout`): cartão, endereço (preenchimento automático por CEP via ViaCEP), voucher e resumo. Ao finalizar:
   - o front tokeniza o cartão em `POST https://api.pagar.me/core/v5/tokens` com a chave pública;
   - envia ao backend (`POST /public/checkout`) **só o `cardToken`**, com plano, cliente, endereço e voucher.

O valor cobrado é sempre calculado pelo backend; o total exibido no resumo é apenas informativo.

## Convenções

- Standalone components, sem NgModules. Páginas e layouts carregados com `loadComponent`.
- Dependências com `inject()`. Estado com `signal()`/`computed()`; sem store global.
- Validadores compartilhados em `shared/` (`cpfValido`, `luhn`) e máscaras (CPF, CEP, celular, cartão, vencimento).
- Dados de cartão existem só no formulário e na chamada de tokenização: nunca vão para a API do Blue-Academy, `console.log`, `localStorage` ou estado compartilhado.
- O `authInterceptor` anexa o token apenas em rotas autenticadas (`/admin` e `/me`).
- Textos da interface em pt-BR. No código, `Customer` (na tela, "Cliente").

## Pontos de atenção

1. **Cadastro sem senha** nos prints de referência: o método de login do cliente (senha ou link/código por e-mail) está em definição, e o formulário de cadastro muda conforme a decisão.
2. **Sessão:** hoje o token fica em `localStorage` (chave `session`). Revisar se esse modelo atende antes de ir para produção.
3. **Voucher:** o botão "Aplicar" depende do endpoint `POST /public/vouchers/validate`, que recalcula o total antes de finalizar.
4. **Biblioteca de UI, tema e identidade visual** (header/footer com a logo da unidade) ainda não definidos.
5. **Em construção:** telas do admin, área do cliente, testes, build e deploy.
