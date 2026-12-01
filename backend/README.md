COMO TRABALHAR NO BACKEND (BLUE ACADEMY)
========================================

1. ESTRUTURA DE PASTAS

---

backend/
prisma/ schema.prisma e migrations
src/
modules/ módulos de domínio (ex.: modules/plans)
auth, users, company, plans, vouchers, customers, subscriptions,
charges, checkout, payments/pagarme
core/ código compartilhado
decorators/
guards/
utils/
validation.ts ValidationMessages, transformações e validadores
paginated-response.ts
pagination-query.dto.ts
PrismaService

- Módulos novos ficam em src/modules/<modulo>.
- Dentro de cada módulo: module, controller, service, dto/ (e entities/ quando
  existir). Sem Repository: o service usa o PrismaService direto
  (this.prisma, que estende o PrismaClient).
- Um módulo não acessa as tabelas de outro diretamente quando houver service
  responsável: chama o service do módulo dono.
- O Pagar.me fica isolado em modules/payments/pagarme, atrás da interface
  PaymentGateway. Nenhum outro módulo conhece a API do Pagar.me.

2. LOGS E ATORES

---

Todo log de ação informa QUEM fez. Esse "quem" é o actor.

2.1 De onde vem o actor

- O controller recebe o usuário autenticado com @CurrentUser() e converte em
  texto (método privado actorOf devolve String(user.sub), pois o JwtPayload
  tem sub, role e customerId).
- O controller passa o actor ao service como parâmetro. Em métodos com
  parâmetros opcionais, o actor vem antes deles.
- Todo método do service disparado por um usuário recebe o actor, inclusive
  as leituras.
- Chamadas sem usuário autenticado (checkout público, webhooks, jobs,
  eventos internos) não recebem actor. Quando precisam logar, usam o actor
  padrão 'sistema' (constante SYSTEM_ACTOR).

2.2 Formato da mensagem
Mensagem (actor=X, id=Y, campos=a,b)

Pares chave=valor entre parênteses, sempre com o actor. Exemplos:
Plano editado (actor=3, id=2, campos=price,active)
Voucher desativado (actor=3, id=5)
Plano não encontrado (actor=3, id=9)

2.3 Níveis

- log : ação concluída com sucesso (mutações).
- warn : decisão do próprio service. Exemplos: registro não encontrado,
  conflito, validação negada, edição sem alterações, mudança
  sensível (alteração de preço de plano, desativar plano, cancelar
  assinatura, estorno). O warn vem ANTES do throw.
- error : somente falha inesperada (banco, bug, gateway), via rethrow.

2.4 Estrutura do service

private readonly logger = new Logger(MeuService.name);

// Loga como error só o que não foi decisão do próprio service.
// HttpException já foi logada como warn onde foi lançada.
private rethrow(error: unknown, context: string): never {
if (!(error instanceof HttpException)) {
const reason = error instanceof Error ? error.message : String(error);
this.logger.error(`${context}: ${reason}`);
}
throw error;
}

// Busca de registro: loga warn antes do NotFoundException
private async findPlan(id: number, actor: string) {
const plan = await this.prisma.plan.findUnique({ where: { id } });
if (!plan) {
this.logger.warn(`Plano não encontrado (actor=${actor}, id=${id})`);
throw new NotFoundException('Plano não encontrado');
}
return plan;
}

// Todo método que escreve
async update(id: number, dto: UpdatePlanDto, actor: string) {
try {
const current = await this.findPlan(id, actor);
...
this.logger.log(`Plano editado (actor=${actor}, id=${current.id}, campos=${fields.join(',')})`);
return result;
} catch (error) {
this.rethrow(error, `Falha ao editar plano (actor=${actor}, id=${id})`);
}
}

Regras:

- Métodos que escrevem têm try/catch e terminam em rethrow(error, contexto).
- Leituras não precisam de try/catch. O find* já registra o warn.
- Validações do service que lançam exceção registram warn antes
  (ex.: this.logger.warn(...); throw new BadRequestException(...)).

2.5 O que logar numa edição

- Calcular o diff: gravar e logar só os campos enviados que realmente
  mudaram em relação ao registro atual.
- Sem alterações: logar warn ("... sem alterações") e retornar sem gravar.
- Logar só os NOMES dos campos, nunca os valores. Exceção: valor de
  identificação de negócio, como o código do voucher.

2.6 O que nunca logar

- Senhas, passwordHash, tokens JWT.
- Dados de cartão: número, CVV, validade, cardToken.
- Chaves do Pagar.me (secreta e pública).
- Payload completo de webhook (somente id do evento, tipo e ids do
  Pagar.me).
- Dados pessoais de clientes (CPF, telefone, endereço, e-mail).

2.7 Resposta

- Regras do DTO de resposta (segredos, máscara, flags): seção 3.6.

3. MODELO DE DTO

---

Princípios:

- DTOs base globais quando fizer sentido: o que se repete em vários módulos
  (paginação, resposta paginada) vive em um DTO único e compartilhado.
- Validações repetitivas centralizadas: mensagens e transformações de
  entrada não são escritas à mão em cada DTO.

3.1 Mensagens de validação (ValidationMessages)
Funções que recebem o nome do campo e devolvem a mensagem em pt-br. O nome
do campo vai com artigo ("A página", "O limite", "O telefone").

IS_NOT_EMPTY(campo) IS_NOT_BLANK(campo)
IS_STRING(campo) IS_EMAIL(campo = 'Email')
IS_NUMBER(campo) IS_INT(campo)
MIN(campo, min) MAX(campo, max)
MIN_LENGTH(campo, min) MAX_LENGTH(campo, max)
IS_ENUM(campo) IS_BOOLEAN(campo)
EXACT_DIGITS(campo, dígitos) DATE_ONLY(campo)
IS_ARRAY(campo) ARRAY_NOT_EMPTY(campo)
IS_DECIMAL(campo, casas) TIME_ONLY(campo)
ARRAY_MAX_SIZE(campo, max) ARRAY_UNIQUE(campo)

Uso:
@IsInt({ message: ValidationMessages.IS_INT('A página') })
@Min(1, { message: ValidationMessages.MIN('A página', 1) })

Regra: não escrever texto de mensagem direto no DTO. Se a mesma mensagem
aparecer em mais de um lugar, criar a função em ValidationMessages.

3.2 Transformações de entrada (@Transform)
Funções reutilizáveis, usadas com @Transform do class-transformer:

trim remove espaços das pontas
trimOrNull igual ao trim; texto vazio vira null (limpa campo opcional)
digitsOrNull mantém só os dígitos; vazio vira null
upperOrNull maiúsculas e trim; vazio vira null
digits mantém só os dígitos

Decorators de validação reutilizáveis:
IsDateOnly(campo) data no formato AAAA-MM-DD, e precisa ser data real
IsTimeOnly(campo) horário no formato HH:mm

Função de apoio para @ValidateIf (ver seção 3.5):
notUndefined só valida o campo se ele foi enviado (null é validado)

Exemplo:
@ApiPropertyOptional({ example: '31999999999' })
@IsOptional()
@Transform(digitsOrNull)
@IsString({ message: ValidationMessages.IS_STRING('O telefone') })
phone?: string | null;

CPF e CEP chegam ao DTO com @Transform(digits) e são gravados só com dígitos.

3.3 DTO base de paginação (PaginationQueryDto)
Query de toda listagem paginada:

- page: padrão 1, mínimo 1.
- limit: padrão 10, mínimo 1, máximo 100.
- Os dois usam @Type(() => Number), @IsOptional e valores padrão na própria
  propriedade (page: number = 1).

3.4 Resposta paginada

- PaginatedResponseDto<T>: data, total, page, limit e totalPages.
- ApiPaginatedResponse(Modelo, descrição): decorator do controller que
  documenta no Swagger o tipo de data (generics não geram schema).

  @Get()
  @ApiPaginatedResponse(CustomerResponseDto)
  findAll(@Query() query: PaginationQueryDto) { ... }

3.5 Regras de todo DTO

- Todo campo com Swagger: @ApiProperty ou @ApiPropertyOptional, com
  description, example e, quando existir, default, minimum e maximum.
- Toda mensagem vem de ValidationMessages, em pt-br.
- Toda limpeza de entrada (trim, dígitos, maiúsculas) vem das funções da
  seção 3.2, nunca de lógica repetida no DTO ou no service.
- Campo opcional que pode ser limpo pelo usuário: @IsOptional + função
  *OrNull, para que texto vazio chegue como null.
- Antes de criar uma validação ou DTO novo, verificar se já existe um
  equivalente compartilhado. Se o padrão se repetir em mais de um módulo,
  extrair para o DTO base ou para ValidationMessages.
- DTO de edição (campos opcionais), conforme a coluna do banco:
  coluna obrigatória (não nula): @ValidateIf(notUndefined). Só undefined é
  ignorado; null é rejeitado na validação.
  coluna que aceita null: @IsOptional + função *OrNull.
  Motivo: @IsOptional também deixa passar null, e o Prisma recusa null em
  coluna obrigatória (erro 500).
- Coluna Int: @IsInt (não @IsNumber). Coluna Decimal: @IsNumber com
  maxDecimalPlaces (preços, descontos e valores de cobrança).
- Coluna DateTime: o DTO recebe a data como texto ISO, e o service converte
  para Date antes de gravar (o Prisma não aceita só a data, sem hora).
  Coluna @db.Date (ex.: birthDate): o DTO recebe AAAA-MM-DD (IsDateOnly).
- Campo que aceita null: informar o tipo no Swagger, por exemplo
  @ApiPropertyOptional({ type: String, nullable: true }). Sem o type, o
  Swagger documenta o campo como object.

3.6 DTO de resposta

- O construtor recebe o model do Prisma e atribui campo a campo. Não usar
  Object.assign(this, model): ele copia tudo, inclusive campos que o DTO não
  declara (e que ficam sem documentação no Swagger).
- Segredos nunca entram no DTO: passwordHash, chaves do Pagar.me, cardToken.
- Cartão salvo expõe só brand, last4, expMonth e expYear.
- Decimal do Prisma vira number (toNumber()).
- Código interno que precisa de segredo usa método próprio do service,
  nunca o DTO de resposta.
- Campo | null com type explícito no @ApiProperty, como na seção 3.5.

4. MENSAGENS DE ERRO EM PT-BR

---

Toda mensagem de erro que chega ao usuário é escrita em português do Brasil:
validações de DTO, exceptions do Nest e erros de regra de negócio.

- Validação de DTO: sempre via ValidationMessages (seção 3.1).
- Exceptions no service (NotFoundException, BadRequestException,
  ConflictException etc.): texto em pt-br direto no throw, dizendo o que
  aconteceu.
  throw new ConflictException('CPF já está cadastrado');
  throw new NotFoundException('Plano não encontrado');
- Mensagem usada em mais de um ponto do mesmo service vira constante no topo
  do arquivo:
  const PLAN_NOT_FOUND = 'Plano não encontrado';
- Não repassar erro técnico (do Prisma, do banco, do Pagar.me) como mensagem
  para o usuário. Erro do gateway é logado como error (seção 2.3) e o
  usuário recebe mensagem própria (ex.: 'Não foi possível processar o
  pagamento. Verifique os dados do cartão e tente novamente').
- O texto do log também é em pt-br, no formato da seção 2.2.
- Em toda exception lançada pelo service, registrar o warn antes do throw
  (seção 2.3), com a mesma mensagem.

5. CONVENÇÕES GERAIS

---

- DTOs: class-validator + class-transformer + Swagger, seguindo a seção 3.
- ValidationPipe global: whitelist, forbidNonWhitelisted e transform.
  Campo extra no body = 400.
- Auth: @UseGuards(JwtAuthGuard, RolesGuard), @Roles(...), @Public() para
  rotas abertas.
  Painel: @Roles(Role.ADMIN, Role.OPERATOR)
  Área do cliente (/me): @Roles(Role.CUSTOMER), usando o customerId do
  token, nunca um id vindo do corpo ou da URL.
  Empresa e usuários: @Roles(Role.ADMIN)
- Login único: User é a credencial; Customer é o perfil 1:1 (role CUSTOMER).
  O cadastro cria User + Customer na mesma transação.
- Transações com $transaction; serviços auxiliares recebem o tx.
- Decimal do Prisma deve ser serializado como número nas respostas.
- Company é uma linha única (id 1), criada pelo seed. Não existe rota de
  criação; a edição trata só os campos enviados. Nenhuma tabela tem
  companyId (uma Company por instalação).
- Prisma fixo na versão 6.19.3 (prisma e @prisma/client, sem ^). Gerador
  prisma-client-js, url = env("DATABASE_URL") no schema, sem
  prisma.config.ts. Rodar comandos do Prisma dentro de backend/ ou via
  npm run, para usar o binário local.
- Imports que começam em src/ ou são relativos não levam .js no final. Com
  .js o build passa, mas a aplicação quebra ao subir (MODULE_NOT_FOUND)
  quando o import é de valor, como uma função.

6. PAGAMENTOS (PAGAR.ME)

---

- O Pagar.me é acessado só pelo módulo payments/pagarme, atrás da interface
  PaymentGateway (createSubscription, cancelSubscription). Os demais módulos
  dependem da interface.
- O backend recebe só o cardToken (tokenizado no front com a chave pública).
  Nunca receber, logar nem gravar número de cartão ou CVV.
- A chave secreta fica só no .env do backend (PAGARME_SECRET_KEY).
- Preço, desconto e total são calculados no backend a partir de Plan e
  Voucher. Nunca aceitar valor vindo do cliente.
- Elegibilidade promocional: o plano promocional vale para quem não teve
  contrato promocional nos últimos 12 meses, consultando Subscription
  (promotional = true) do cliente por CPF.
- Webhooks: gravar o WebhookEvent (externalId único) antes de processar; se
  o externalId já existir, ignorar. Marcar processedAt ao concluir. O
  processamento é idempotente.
- Status de Subscription e Charge só mudam por regra do service ou por
  webhook, nunca por update livre vindo do painel.
- Eventos internos (@nestjs/event-emitter) são emitidos depois do commit da
  transação (ex.: 'subscription.activated').
- Erro do gateway: logar como error, sem payload de cartão, e responder ao
  usuário com mensagem em pt-br (seção 4).
