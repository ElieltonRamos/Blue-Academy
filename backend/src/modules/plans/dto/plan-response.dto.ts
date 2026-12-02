// src/modules/plans/dto/plan-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { Recurrence } from '../../../../generated/prisma/client';
import type { Plan } from '../../../../generated/prisma/client';

export class PlanResponseDto {
  @ApiProperty({ example: 1, description: 'Identificador do plano' })
  id: number;

  @ApiProperty({ example: 'Plano Mensal', description: 'Nome do plano' })
  name: string;

  @ApiProperty({ enum: Recurrence, example: Recurrence.MONTHLY, description: 'Recorrência da cobrança' })
  recurrence: Recurrence;

  @ApiProperty({ example: 99.9, description: 'Preço do plano' })
  price: number;

  @ApiProperty({ type: Number, nullable: true, example: 79.9, description: 'Preço promocional' })
  promoPrice: number | null;

  @ApiProperty({ example: 12, description: 'Meses de fidelidade' })
  loyaltyMonths: number;

  @ApiProperty({ example: false, description: 'Plano em destaque na página de vendas' })
  highlight: boolean;

  @ApiProperty({ example: true, description: 'Plano disponível para venda' })
  active: boolean;

  @ApiProperty({ example: 0, description: 'Ordem de exibição (menor aparece primeiro)' })
  sortOrder: number;

  @ApiProperty({ example: '2026-12-01T12:00:00.000Z', description: 'Data de criação' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-01T12:00:00.000Z', description: 'Data da última atualização' })
  updatedAt: Date;

  // pagarmePlanId não entra no DTO de resposta
  constructor(plan: Plan) {
    this.id = plan.id;
    this.name = plan.name;
    this.recurrence = plan.recurrence;
    this.price = plan.price.toNumber();
    this.promoPrice = plan.promoPrice?.toNumber() ?? null;
    this.loyaltyMonths = plan.loyaltyMonths;
    this.highlight = plan.highlight;
    this.active = plan.active;
    this.sortOrder = plan.sortOrder;
    this.createdAt = plan.createdAt;
    this.updatedAt = plan.updatedAt;
  }
}
