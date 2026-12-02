# Blue Academy: backend

API do Blue Academy (NestJS 11, Prisma 7, MySQL). Visão geral do projeto em [`../README.md`](../README.md) e convenções de código em [`instrucoes.txt`](instrucoes.txt).

## Setup

```bash
npm install
# criar o .env (variáveis abaixo)
npm run prisma:generate && npm run prisma:migrate
npm run prisma:seed
npm run start:dev
```

### Variáveis de ambiente

| Variável             | Uso                                                        |
| -------------------- | ---------------------------------------------------------- |
| `DATABASE_URL`       | Conexão MySQL (definida no `prisma.config.ts`)             |
| `JWT_SECRET`         | Secret de assinatura e validação do JWT                    |
| `LICENSE_KEY`        | Chave de licença gravada em `Company.licenseKey` pelo seed |
| `PAGARME_SECRET_KEY` | Chave secreta do Pagar.me (só no backend)                  |
| `PORT`               | Porta da API (padrão 3000)                                 |
| `NODE_ENV`           | Com `production`, o Swagger não é exposto                  |

## Banco de dados

- **snake_case no banco, camelCase no código.** Todas as colunas têm `@map` e todas as tabelas têm `@@map`. Os nomes dos models e campos do Prisma Client continuam em camelCase, então o código da aplicação não muda.
- Tabelas: `companies`, `users`, `plans`, `vouchers`, `customers`, `addresses`, `payment_cards`, `subscriptions`, `charges`, `webhook_events`, `audit_logs`.
- Tipos do Prisma (`PrismaClient`, `Role`, `Company`) são importados de `generated/prisma/client`, caminho definido em `output` no generator.
- Em desenvolvimento, mudanças de mapeamento são aplicadas com `npm run prisma:reset` (`migrate reset --force`: recria o banco a partir do schema).

### Seed

`npm run prisma:seed` executa `prisma/seeds/seed.ts`. O `seedCompany` (`prisma/seeds/company-seed.ts`) cria a `Company` de id 1 com `upsert`.

- `licenseKey` é obrigatória no schema e vem de `LICENSE_KEY` no `.env`.
- Se a variável não estiver definida, o seed lança erro em vez de gravar uma chave vazia.
- O seed roda fora do Nest (via `tsx`), então precisa carregar o `.env` (`dotenv` está nas dependências).

## Autenticação

- **Login único.** `POST /auth/login` (`AuthController` → `AuthService.login`) recebe `email` e `password` e devolve `{ accessToken }`.
- **Payload do JWT:** `sub`, `name`, `role`, `customerId`. O `name` vai no token para que os logs identifiquem quem executou a ação, sem consulta extra ao banco. Se o usuário trocar de nome, o log mostra o nome antigo até o token expirar.
- **Hash de senha:** `bcryptjs` (`compare` no `AuthService.login`).
- **Falha de login:** sempre a mesma mensagem (`Email ou senha inválidos`), seja usuário inexistente, inativo ou senha errada. O log registra o motivo, sem email, senha nem token.
- **`JwtModule.registerAsync`** lê `JWT_SECRET` pelo `ConfigService`, com expiração fixa em `1d`.
- **`ConfigModule.forRoot({ isGlobal: true })`** no `AppModule`, para o `ConfigService` estar disponível no `JwtModule` e na `JwtStrategy`.
- **`JwtStrategy`** (`passport-jwt`, Bearer) valida o token e devolve `{ sub, name, role, customerId }` em `request.user`, lido pelo `@CurrentUser()`.

### Guards

- `JwtAuthGuard` e `RolesGuard` são globais (`APP_GUARD`), nessa ordem, para o `request.user` existir quando o `RolesGuard` rodar.
- Toda rota exige token, exceto as marcadas com `@Public()`.
- Controllers **não** usam `@UseGuards`.
- Permissão por `@Roles(...)`. Empresa e usuários: `@Roles(Role.ADMIN)`.

### Tipos em assinaturas decorados

Com `isolatedModules` e `emitDecoratorMetadata`, tipos usados em parâmetros decorados (como `JwtPayload`) são importados com `import type`:

```ts
import type { JwtPayload } from '../../core/decorators/current-user.decorator';
```

DTOs são classes e continuam com import normal, porque o `ValidationPipe` precisa delas em runtime.

## Swagger

- Disponível em `/docs`, só fora de `production`.
- `addBearerAuth()` no `DocumentBuilder`, **sem** requisito de segurança global.
- O cadeado aparece onde há `@ApiBearerAuth()`: no nível da classe em controllers 100% protegidos; só nas rotas protegidas quando o controller mistura rotas públicas e protegidas.
- Rotas `@Public()` ficam sem `@ApiBearerAuth()` e, portanto, sem cadeado.
- O `@Public()` não influencia o Swagger, só o guard. Controller novo protegido sem `@ApiBearerAuth()` exige token, mas não mostra cadeado nem envia o token no "Try it out".

## Módulo Company

- `Company` é um registro único (id 1), criado pelo seed. Não há rota de criação nem de remoção.
- Rotas (somente `ADMIN`): `GET /company` e `PATCH /company`.
- `CompanyService.update` grava só os campos enviados que mudaram em relação ao registro atual, e loga só os nomes dos campos. Sem alterações: `warn` e retorno sem gravar. Alterar o CNPJ gera um `warn`, sem o valor.
- Campos editáveis: `name`, `cnpj`, `email`, `phone`, `zipCode`, `street`, `number`, `district`, `city`, `state`.
- `UpdateCompanyDto`: todas as colunas são obrigatórias, então todos os campos usam `@ValidateIf(notUndefined)` (`null` é rejeitado). `cnpj` e `zipCode` chegam com `@Transform(digits)`; os demais, com `trim`. `state` usa `MIN_LENGTH` e `MAX_LENGTH` com 2.
- `CompanyResponseDto`: o construtor atribui campo a campo. `licenseKey` e `licenseToken` nunca entram no DTO.
- `CompanyModule` exporta o `CompanyService`.
