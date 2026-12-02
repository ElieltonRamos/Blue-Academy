// src/modules/plans/dto/update-plan.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min, ValidateIf } from 'class-validator';
import { Recurrence } from '../../../../generated/prisma/client';
import { ValidationMessages, notUndefined, trim } from '../../../core/utils/validation';

// Decimal(10, 2): maior valor que a coluna comporta
const MAX_PRICE = 99999999.99;

// Todos os campos são opcionais. Colunas obrigatórias: @ValidateIf(notUndefined)
// (null é rejeitado). promoPrice aceita null: enviar null remove a promoção.
export class UpdatePlanDto {
  @ApiPropertyOptional({ example: 'Plano Mensal', description: 'Nome do plano' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsString({ message: ValidationMessages.IS_STRING('O nome') })
  @IsNotEmpty({ message: ValidationMessages.IS_NOT_BLANK('O nome') })
  name?: string;

  @ApiPropertyOptional({ enum: Recurrence, example: Recurrence.MONTHLY, description: 'Recorrência da cobrança' })
  @ValidateIf(notUndefined)
  @IsEnum(Recurrence, { message: ValidationMessages.IS_ENUM('A recorrência') })
  recurrence?: Recurrence;

  @ApiPropertyOptional({ example: 99.9, minimum: 0.01, maximum: MAX_PRICE, description: 'Preço do plano' })
  @ValidateIf(notUndefined)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: ValidationMessages.IS_DECIMAL('O preço', 2) })
  @Min(0.01, { message: ValidationMessages.MIN('O preço', 0.01) })
  @Max(MAX_PRICE, { message: ValidationMessages.MAX('O preço', MAX_PRICE) })
  price?: number;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    example: 79.9,
    minimum: 0.01,
    maximum: MAX_PRICE,
    description: 'Preço promocional. Enviar null remove a promoção',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: ValidationMessages.IS_DECIMAL('O preço promocional', 2) })
  @Min(0.01, { message: ValidationMessages.MIN('O preço promocional', 0.01) })
  @Max(MAX_PRICE, { message: ValidationMessages.MAX('O preço promocional', MAX_PRICE) })
  promoPrice?: number | null;

  @ApiPropertyOptional({ example: 12, minimum: 0, description: 'Meses de fidelidade' })
  @ValidateIf(notUndefined)
  @IsInt({ message: ValidationMessages.IS_INT('Os meses de fidelidade') })
  @Min(0, { message: ValidationMessages.MIN('Os meses de fidelidade', 0) })
  loyaltyMonths?: number;

  @ApiPropertyOptional({ example: false, description: 'Plano em destaque na página de vendas' })
  @ValidateIf(notUndefined)
  @IsBoolean({ message: ValidationMessages.IS_BOOLEAN('O destaque') })
  highlight?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Plano disponível para venda' })
  @ValidateIf(notUndefined)
  @IsBoolean({ message: ValidationMessages.IS_BOOLEAN('O status ativo') })
  active?: boolean;

  @ApiPropertyOptional({ example: 0, description: 'Ordem de exibição (menor aparece primeiro)' })
  @ValidateIf(notUndefined)
  @IsInt({ message: ValidationMessages.IS_INT('A ordem de exibição') })
  sortOrder?: number;
}
