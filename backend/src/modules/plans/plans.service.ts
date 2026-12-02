// src/modules/plans/plans.service.ts
import { HttpException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { CreatePlanDto } from './dto/create-plan.dto';
import { PlanResponseDto } from './dto/plan-response.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { PrismaService } from '../../core/database/prisma.service';
import { PaginationQueryDto } from '../../core/utils/pagination-query.dto';
import { PaginatedResponseDto } from '../../core/utils/paginated-response';

const PLAN_NOT_FOUND = 'Plano não encontrado';

const EDITABLE_FIELDS = [
  'name',
  'recurrence',
  'price',
  'promoPrice',
  'loyaltyMonths',
  'highlight',
  'active',
  'sortOrder',
] as const;

@Injectable()
export class PlansService {
  private readonly logger = new Logger(PlansService.name);

  constructor(private readonly prisma: PrismaService) {}

  // Loga como error só o que não foi decisão do próprio service (falha de banco,
  // bug, etc). HttpException já foi logada como warn onde foi lançada.
  private rethrow(error: unknown, context: string): never {
    if (!(error instanceof HttpException)) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.error(`${context}: ${reason}`);
    }
    throw error;
  }

  private async findPlan(id: number, actor: string) {
    const plan = await this.prisma.client.plan.findUnique({ where: { id } });

    if (!plan) {
      this.logger.warn(`${PLAN_NOT_FOUND} (actor=${actor}, id=${id})`);
      throw new NotFoundException(PLAN_NOT_FOUND);
    }

    return plan;
  }

  // Listagem do painel (ativos e inativos)
  async findAll(query: PaginationQueryDto, actor: string): Promise<PaginatedResponseDto<PlanResponseDto>> {
    const { page, limit } = query;

    const [plans, total] = await this.prisma.client.$transaction([
      this.prisma.client.plan.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.client.plan.count(),
    ]);

    return { data: plans.map((plan) => new PlanResponseDto(plan)), total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // Página de vendas (GET /public/plans): sem usuário autenticado, sem actor
  async findActive(): Promise<PlanResponseDto[]> {
    const plans = await this.prisma.client.plan.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });

    return plans.map((plan) => new PlanResponseDto(plan));
  }

  async findOne(id: number, actor: string): Promise<PlanResponseDto> {
    const plan = await this.findPlan(id, actor);
    return new PlanResponseDto(plan);
  }

  async create(dto: CreatePlanDto, actor: string): Promise<PlanResponseDto> {
    try {
      const plan = await this.prisma.client.plan.create({ data: dto });

      this.logger.log(`Plano criado (actor=${actor}, id=${plan.id})`);

      return new PlanResponseDto(plan);
    } catch (error) {
      this.rethrow(error, `Falha ao criar plano (actor=${actor})`);
    }
  }

  async update(id: number, dto: UpdatePlanDto, actor: string): Promise<PlanResponseDto> {
    try {
      const existing = await this.findPlan(id, actor);

      // Valores atuais no mesmo formato do DTO (Decimal vira number)
      const current = {
        name: existing.name,
        recurrence: existing.recurrence,
        price: existing.price.toNumber(),
        promoPrice: existing.promoPrice?.toNumber() ?? null,
        loyaltyMonths: existing.loyaltyMonths,
        highlight: existing.highlight,
        active: existing.active,
        sortOrder: existing.sortOrder,
      };

      // Diff: só os campos enviados que realmente mudaram
      const data: Partial<UpdatePlanDto> = {};
      for (const field of EDITABLE_FIELDS) {
        const value = dto[field];
        if (value !== undefined && value !== current[field]) {
          Object.assign(data, { [field]: value });
        }
      }

      const fields = Object.keys(data);

      if (fields.length === 0) {
        this.logger.warn(`Edição do plano sem alterações (actor=${actor}, id=${existing.id})`);
        return new PlanResponseDto(existing);
      }

      const plan = await this.prisma.client.plan.update({ where: { id: existing.id }, data });

      // Só nomes dos campos, nunca valores
      this.logger.log(`Plano editado (actor=${actor}, id=${plan.id}, campos=${fields.join(',')})`);

      // Mudanças sensíveis
      if (data.price !== undefined || data.promoPrice !== undefined) {
        this.logger.warn(`Preço do plano alterado (actor=${actor}, id=${plan.id})`);
      }
      if (data.active === false) {
        this.logger.warn(`Plano desativado (actor=${actor}, id=${plan.id})`);
      }

      return new PlanResponseDto(plan);
    } catch (error) {
      this.rethrow(error, `Falha ao editar plano (actor=${actor}, id=${id})`);
    }
  }
}
