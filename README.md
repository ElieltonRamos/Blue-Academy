# 🎓 Blue-Academy

Venda e gestão de planos recorrentes para academias. Este README é a visão geral do projeto; os detalhes do backend estão em [`backend/README.md`](backend/README.md) e as convenções de código em [`backend/instrucoes.txt`](backend/instrucoes.txt).

![Version](https://img.shields.io/badge/version-0.1-blue)
![Backend](https://img.shields.io/badge/backend-NestJS-red)
![Frontend](https://img.shields.io/badge/frontend-Angular-green)
![Payments](https://img.shields.io/badge/payments-Pagar.me-brightgreen)

💼 **Plataforma de venda e gestão de planos recorrentes para academias**: página de vendas, checkout com Pagar.me, painel administrativo e área do cliente. Desenvolvida pelo **Grupo Sae**.

## Escopo

| Fase                             | O que entra                                                                                                                                                                        |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1 (atual)**                    | Página de vendas (planos → cadastro → checkout), planos, vouchers, clientes, assinaturas, cobranças, empresa, usuários, dashboard simples, login único (admin, operador e cliente) |
| **2 (futuro, não especificada)** | Evolução para gestão de academia (por exemplo: acesso/catraca, turmas, treinos, caixa, venda avulsa)                                                                               |

Fora da fase 1: venda avulsa, diária/freepass, controle de acesso, turmas, treinos, CRM, inventário, BI.

## Apps

| App         | Stack                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| `backend/`  | NestJS 11, Prisma 7, MySQL                                                                              |
| `frontend/` | Angular (standalone, signals), app único com as áreas `public/`, `admin/` e `customer/` (em construção) |

Gateway de pagamento: **Pagar.me** (API v5, assinaturas).

## Fluxo de venda

1. Cliente escolhe o plano (`/planos`).
2. Cliente faz o cadastro (`/cadastro`): cria `User` (role `CUSTOMER`) e `Customer` na mesma transação.
3. No checkout (`/checkout`), o front **tokeniza o cartão direto no Pagar.me** (chave pública) e envia ao backend só o `cardToken`, junto com plano, endereço e voucher.
4. O backend calcula o valor a partir do plano e do voucher, cria a assinatura no Pagar.me e registra `Subscription` e `Charge`.
5. Webhooks do Pagar.me atualizam o status de `Subscription` e `Charge`.

## Setup

```bash
# Banco (MySQL local com Docker)
docker run -d --name blue-academy-db \
  -e MYSQL_ROOT_PASSWORD=root -e MYSQL_DATABASE=blue_academy \
  -p 3306:3306 mysql:8

# Backend
cd backend && npm install
# criar o .env (variáveis em backend/README.md), incluindo LICENSE_KEY
npm run prisma:generate && npm run prisma:migrate
npm run prisma:seed
npm run start:dev
```

Frontend: em construção. A URL da API fica em `environment.ts` (`apiUrl`) e a chave pública do Pagar.me em `pagarmePublicKey`.

## Decisões de arquitetura

- **Uma `Company` por instalação.** Não há multi-unidade: `Company` é um registro único (id 1) e nenhuma tabela tem `companyId`.
- **Login único.** `User` é a única entidade de credencial, com `role` `ADMIN`, `OPERATOR` ou `CUSTOMER`. `Customer` é o perfil 1:1 do usuário com role `CUSTOMER`.
- **`Customer` no código, "Cliente" na interface.** Mesmo vocabulário do gateway (`customer`). Uma futura entidade `Member` (aluno) ficaria ligada a `Customer`.
- **Monólito modular.** Cada domínio é um módulo em `src/modules`; código compartilhado fica em `src/core`.
- **Gateway atrás de interface.** O Pagar.me é isolado em `PaymentGateway`; o restante do sistema não conhece a API dele.
- **Eventos internos** (`@nestjs/event-emitter`): o checkout emite eventos (ex.: `subscription.activated`) e módulos futuros apenas escutam.
- **Cartão nunca passa em claro pelo backend.** Tokenização no front; o backend guarda só bandeira, últimos 4 dígitos, titular e validade.
- **Banco em snake_case.** Toda coluna tem `@map` e toda tabela tem `@@map`; o código (models e campos do Prisma Client) continua em camelCase.
- **Guards globais.** `JwtAuthGuard` e `RolesGuard` valem para todas as rotas; rotas abertas usam `@Public()`.
- **Front único** para venda, admin e área do cliente, com rotas lazy-loaded e guards por role.

## Pontos de atenção

1. **Prisma 7** (`prisma` e `@prisma/client` `^7.10.0`), com o driver adapter `@prisma/adapter-mariadb`. Gerador `prisma-client` com `output` em `generated/prisma`; tipos importados de `generated/prisma/client`. A conexão com o banco é definida no `prisma.config.ts` (o `datasource` do schema não tem `url`). Rodar sempre os comandos dentro de `backend/` (ou via `npm run`), para usar o binário local.
2. **Login do cliente:** os prints de referência não têm campo de senha no cadastro. O método (senha ou link/código por e-mail) está em definição.
3. **Webhooks e ciclo de vida da assinatura** (falha, retentativa, inadimplência, cancelamento, estorno) concentram a maior complexidade e precisam de teste no sandbox do Pagar.me antes das telas do admin.
4. **Regra de promoção:** o plano promocional vale para quem não teve contrato promocional nos últimos 12 meses, verificado por CPF em `Subscription.promotional`.
5. **Em construção / não definido:** permissões do `OPERATOR`, eventos de webhook tratados, deploy.

# 📄 Licença

🔒 Software proprietário do **Grupo Sae**.

---

# 👨‍💻 Autor

**Grupo Sae**  
💻 Soluções em software para empresas
