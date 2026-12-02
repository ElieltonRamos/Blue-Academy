# CONTEXTO DO PROJETO: BLUE ACADEMY

> **Instrução para o assistente:** este arquivo é o contexto vivo do projeto. Leia-o inteiro antes de responder e siga o `backend/instrucoes.txt` (anexado junto) para o código.
>
> Atualize-o sempre que um módulo ficar pronto ou uma decisão mudar:
>
> 1. Mova o que foi concluído para **PRONTO E FUNCIONANDO** e remova o item de **PRÓXIMOS PASSOS**.
> 2. Registre decisões novas em **DECISÕES**. Não apague decisões vigentes; se uma decisão nova contradizer uma existente, aponte o conflito e peça confirmação antes de alterar.
> 3. Resolva ou acrescente itens em **EM ABERTO**.
> 4. Devolva o arquivo **completo** e diga em uma frase o que mudou.
> 5. Nunca escreva neste arquivo chaves, tokens, senhas ou valores do `.env`.
>
> Última atualização: 2026-12-01

## Visão geral

Plataforma de planos recorrentes para academias (Grupo Sae). Backend NestJS 11, Prisma 7 (`^7.10.0`, `@prisma/adapter-mariadb`), MySQL, `prisma.config.ts`, `bcryptjs`, JWT. Frontend Angular. Convenções completas em `backend/instrucoes.txt`.

## Estrutura

`src/modules/<modulo>` (module, controller, service, dto/) e `src/core` (`database/prisma.module` e `prisma.service`, `decorators`, `guards`, `utils/validation`). Tipos do Prisma vêm de `generated/prisma/client`. Imports sem `.js`. `JwtPayload` usa `import type` em parâmetros decorados.

## Decisões

- Banco em snake_case (`@map` nas colunas, `@@map` nas tabelas); código em camelCase.
- `JwtAuthGuard` e `RolesGuard` globais (`APP_GUARD`). Rotas abertas: `@Public()`. Controllers sem `@UseGuards`. `@Roles` por método (nunca na classe, para não pegar a rota pública).
- JWT: payload `{ sub, name, role, customerId }`, expira em 1 dia. `actorOf` = `` `${user.name} (#${user.sub})` ``.
- Swagger: `addBearerAuth()` sem requisito global; `@ApiBearerAuth()` só nas rotas protegidas (login e rotas públicas ficam sem cadeado).
- Um controller único por módulo, com `@Controller()` sem prefixo e caminhos completos por rota (ex.: `GET public/plans` e `GET plans`).
- Padrão de service: diff do que mudou, log só dos nomes dos campos, `warn` antes de todo `throw`, `rethrow(error, contexto)` nos métodos que escrevem, mudanças sensíveis em `warn`, `SYSTEM_ACTOR` sem usuário autenticado.
- DTO: colunas obrigatórias com `@ValidateIf(notUndefined)`; colunas nullable com `@IsOptional`; DTO de resposta atribui campo a campo e nunca expõe segredos.
- `Company`: registro único (id 1); o seed exige `LICENSE_KEY` no `.env`. Edita 10 campos (`name`, `cnpj`, `email`, `phone`, `zipCode`, `street`, `number`, `district`, `city`, `state`). `licenseKey` e `licenseToken` nunca saem em resposta. `GET /public/company` devolve só campos de exibição.
- Cadastro do cliente com senha (`User.passwordHash` é obrigatório).
- `Plans`: sem `DELETE`; desativa com `PATCH` e `active: false`. `pagarmePlanId` fica fora dos DTOs até decidir se o plano também é criado no Pagar.me.

## Pronto e funcionando

- `auth` (`POST /auth/login`)
- `company` (`GET` e `PATCH /company`, `GET /public/company`)
- `plans` (`GET /public/plans`, `GET`, `POST` e `PATCH /plans`)
- README da raiz, do backend e do frontend, e `instrucoes.txt`, atualizados

## Próximos passos (ordem)

1. `vouchers` (service, DTOs, controller; desativa por `PATCH`, `warn` ao desativar)
2. Spike do Pagar.me no sandbox (`PaymentGateway` + webhook gravando `WebhookEvent`)
3. `checkout`, `subscriptions` e `charges`
4. `users` e `customers` quando o checkout precisar

## Em aberto

- Confirmar se o seed cria o primeiro usuário `ADMIN`.
- Decidir se o plano é criado também no Pagar.me (`pagarmePlanId`).
- Remover `.addSecurityRequirements('bearer')` do `main.ts`, se ainda estiver lá.
- Conferir se o DTO do checkout já recebe `password`.
- Garantir `@Public()` em `/public/vouchers/validate` e `/public/checkout`.
