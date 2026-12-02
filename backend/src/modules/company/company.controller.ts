// src/modules/company/company.controller.ts
import { Body, Controller, Get, HttpStatus, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CompanyService } from './company.service';
import { CompanyResponseDto } from './dto/company-response.dto';
import { PublicCompanyResponseDto } from './dto/public-company-response.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { Role } from '../../../generated/prisma/client';
import { Roles } from '../../core/decorators/roles.decorator';
import { Public } from '../../core/decorators/public.decorator';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import type { JwtPayload } from '../../core/decorators/current-user.decorator';

// Sem prefixo na classe: a rota pública fica em /public/company (padrão dos
// endpoints públicos) e as rotas do painel em /company.
@ApiTags('company')
@Controller()
export class CompanyController {
  constructor(private readonly companyService: CompanyService) {}

  // Quem executou a ação, para os logs do service
  private actorOf(user: JwtPayload): string {
    return `${user.name} (#${user.sub})`;
  }

  @Public()
  @Get('public/company')
  @ApiOperation({ summary: 'Dados públicos da empresa (header e footer da venda)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Dados públicos da empresa', type: PublicCompanyResponseDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Empresa não encontrada' })
  getPublicCompany() {
    return this.companyService.getPublicCompany();
  }

  @Get('company')
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Buscar dados da empresa' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Dados da empresa retornados', type: CompanyResponseDto })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Empresa não encontrada' })
  getCompany(@CurrentUser() user: JwtPayload) {
    return this.companyService.getCompany(this.actorOf(user));
  }

  @Patch('company')
  @ApiBearerAuth()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Atualizar dados da empresa' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Empresa atualizada com sucesso', type: CompanyResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dados inválidos' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Empresa não encontrada' })
  update(@Body() dto: UpdateCompanyDto, @CurrentUser() user: JwtPayload) {
    return this.companyService.update(dto, this.actorOf(user));
  }
}
