// src/modules/company/dto/update-company.dto.ts
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Length, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { ValidationMessages, digits, notUndefined, trim } from '../../../core/utils/validation';

export class UpdateCompanyDto {
  @ApiPropertyOptional({ example: 'Academia Blue Ltda', description: 'Razão social ou nome da empresa' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsString({ message: ValidationMessages.IS_STRING('O nome') })
  @IsNotEmpty({ message: ValidationMessages.IS_NOT_BLANK('O nome') })
  name?: string;

  @ApiPropertyOptional({ example: '12345678000190', description: 'Somente dígitos' })
  @ValidateIf(notUndefined)
  @Transform(digits)
  @IsString({ message: ValidationMessages.IS_STRING('O CNPJ') })
  @Length(14, 14, { message: ValidationMessages.EXACT_DIGITS('O CNPJ', 14) })
  cnpj?: string;

  @ApiPropertyOptional({ example: 'contato@academiablue.com.br' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsEmail({}, { message: ValidationMessages.IS_EMAIL() })
  email?: string;

  @ApiPropertyOptional({ example: '(31) 3333-4444' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsString({ message: ValidationMessages.IS_STRING('O telefone') })
  @IsNotEmpty({ message: ValidationMessages.IS_NOT_BLANK('O telefone') })
  phone?: string;

  @ApiPropertyOptional({ example: '30130000', description: 'Somente dígitos' })
  @ValidateIf(notUndefined)
  @Transform(digits)
  @IsString({ message: ValidationMessages.IS_STRING('O CEP') })
  @Length(8, 8, { message: ValidationMessages.EXACT_DIGITS('O CEP', 8) })
  zipCode?: string;

  @ApiPropertyOptional({ example: 'Rua das Flores' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsString({ message: ValidationMessages.IS_STRING('O logradouro') })
  @IsNotEmpty({ message: ValidationMessages.IS_NOT_BLANK('O logradouro') })
  street?: string;

  @ApiPropertyOptional({ example: '123' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsString({ message: ValidationMessages.IS_STRING('O número') })
  @IsNotEmpty({ message: ValidationMessages.IS_NOT_BLANK('O número') })
  number?: string;

  @ApiPropertyOptional({ example: 'Centro' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsString({ message: ValidationMessages.IS_STRING('O bairro') })
  @IsNotEmpty({ message: ValidationMessages.IS_NOT_BLANK('O bairro') })
  district?: string;

  @ApiPropertyOptional({ example: 'Belo Horizonte' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsString({ message: ValidationMessages.IS_STRING('A cidade') })
  @IsNotEmpty({ message: ValidationMessages.IS_NOT_BLANK('A cidade') })
  city?: string;

  @ApiPropertyOptional({ example: 'MG', description: 'UF' })
  @ValidateIf(notUndefined)
  @Transform(trim)
  @IsString({ message: ValidationMessages.IS_STRING('O estado') })
  @MinLength(2, { message: ValidationMessages.MIN_LENGTH('O estado', 2) })
  @MaxLength(2, { message: ValidationMessages.MAX_LENGTH('O estado', 2) })
  state?: string;
}
