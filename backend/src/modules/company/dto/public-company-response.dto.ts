// src/modules/company/dto/public-company-response.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import type { Company } from '../../../../generated/prisma/client';

// Só o que o header/footer da venda precisa. Qualquer campo novo no model
// Company fica de fora até ser adicionado aqui de propósito.
export class PublicCompanyResponseDto {
  @ApiProperty({ example: 'Academia Blue Ltda', description: 'Razão social ou nome da empresa' })
  name: string;

  @ApiProperty({ example: '12345678000190', description: 'Somente dígitos' })
  cnpj: string;

  @ApiProperty({ type: String, nullable: true, example: 'https://exemplo.com/logo.png', description: 'URL da logo' })
  logoUrl: string | null;

  @ApiProperty({ example: 'contato@academiablue.com.br' })
  email: string;

  @ApiProperty({ example: '(31) 3333-4444' })
  phone: string;

  @ApiProperty({ example: '30130000', description: 'Somente dígitos' })
  zipCode: string;

  @ApiProperty({ example: 'Rua das Flores' })
  street: string;

  @ApiProperty({ example: '123' })
  number: string;

  @ApiProperty({ example: 'Centro' })
  district: string;

  @ApiProperty({ example: 'Belo Horizonte' })
  city: string;

  @ApiProperty({ example: 'MG', description: 'UF' })
  state: string;

  constructor(company: Company) {
    this.name = company.name;
    this.cnpj = company.cnpj;
    this.logoUrl = company.logoUrl;
    this.email = company.email;
    this.phone = company.phone;
    this.zipCode = company.zipCode;
    this.street = company.street;
    this.number = company.number;
    this.district = company.district;
    this.city = company.city;
    this.state = company.state;
  }
}
