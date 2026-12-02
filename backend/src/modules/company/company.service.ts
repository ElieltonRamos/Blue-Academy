// src/modules/company/company.service.ts
import { HttpException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { PrismaService } from '../../core/database/prisma.service';
import { CompanyResponseDto } from './dto/company-response.dto';
import { PublicCompanyResponseDto } from './dto/public-company-response.dto';

export const COMPANY_ID = 1;

const SYSTEM_ACTOR = 'sistema';
const COMPANY_NOT_FOUND = 'Empresa não encontrada';

const EDITABLE_FIELDS = ['name', 'cnpj', 'email', 'phone', 'zipCode', 'street', 'number', 'district', 'city', 'state'] as const;

@Injectable()
export class CompanyService {
  private readonly logger = new Logger(CompanyService.name);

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

  // Chamadas internas (sem usuário autenticado) usam o actor padrão
  private async findCompanyOrFail(actor = SYSTEM_ACTOR) {
    const company = await this.prisma.client.company.findUnique({ where: { id: COMPANY_ID } });

    if (!company) {
      this.logger.warn(`${COMPANY_NOT_FOUND} (actor=${actor})`);
      throw new NotFoundException(COMPANY_NOT_FOUND);
    }

    return company;
  }

  async getCompany(actor: string): Promise<CompanyResponseDto> {
    const company = await this.findCompanyOrFail(actor);
    return new CompanyResponseDto(company);
  }

  async update(dto: UpdateCompanyDto, actor: string): Promise<CompanyResponseDto> {
    try {
      const existing = await this.findCompanyOrFail(actor);

      // Diff: só os campos enviados que realmente mudaram
      const data: Partial<UpdateCompanyDto> = {};
      for (const field of EDITABLE_FIELDS) {
        const value = dto[field];
        if (value !== undefined && value !== existing[field]) {
          data[field] = value;
        }
      }

      const fields = Object.keys(data);

      if (fields.length === 0) {
        this.logger.warn(`Edição da empresa sem alterações (actor=${actor}, id=${existing.id})`);
        return new CompanyResponseDto(existing);
      }

      const company = await this.prisma.client.company.update({ where: { id: existing.id }, data });

      // Só nomes dos campos, nunca valores
      this.logger.log(`Empresa editada (actor=${actor}, id=${company.id}, campos=${fields.join(',')})`);

      if (data.cnpj !== undefined) {
        this.logger.warn(`CNPJ da empresa alterado (actor=${actor}, id=${company.id})`);
      }

      return new CompanyResponseDto(company);
    } catch (error) {
      this.rethrow(error, `Falha ao editar empresa (actor=${actor})`);
    }
  }

  async getPublicCompany(): Promise<PublicCompanyResponseDto> {
    const company = await this.findCompanyOrFail();
    return new PublicCompanyResponseDto(company);
  }
}
