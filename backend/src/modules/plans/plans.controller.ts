// src/modules/plans/plans.controller.ts
import { BadRequestException, Body, Controller, Get, HttpStatus, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PlansService } from './plans.service';
import { CreatePlanDto } from './dto/create-plan.dto';
import { PlanResponseDto } from './dto/plan-response.dto';
import { UpdatePlanDto } from './dto/update-plan.dto';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../../core/decorators/current-user.decorator';
import type { JwtPayload } from '../../core/decorators/current-user.decorator';
import { Public } from '../../core/decorators/public.decorator';
import { Roles } from '../../core/decorators/roles.decorator';
import { ApiPaginatedResponse } from '../../core/utils/paginated-response';
import { PaginationQueryDto } from '../../core/utils/pagination-query.dto';

const idPipe = new ParseIntPipe({ exceptionFactory: () => new BadRequestException('ID inválido') });

// Sem prefixo na classe: a rota pública fica em /public/plans (padrão dos
// endpoints públicos) e as rotas do painel em /plans.
@ApiTags('plans')
@Controller()
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  // Quem executou a ação, para os logs do service
  private actorOf(user: JwtPayload): string {
    return `${user.name} (#${user.sub})`;
  }

  @Public()
  @Get('public/plans')
  @ApiOperation({ summary: 'Listar planos ativos (página de vendas)' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Planos ativos', type: [PlanResponseDto] })
  findActive() {
    return this.plansService.findActive();
  }

  @Get('plans')
  @ApiBearerAuth()
  @Roles(Role.ADMIN, Role.OPERATOR)
  @ApiOperation({ summary: 'Listar planos (ativos e inativos)' })
  @ApiPaginatedResponse(PlanResponseDto, 'Lista paginada de planos')
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Parâmetros de paginação inválidos' })
  findAll(@Query() query: PaginationQueryDto, @CurrentUser() user: JwtPayload) {
    return this.plansService.findAll(query, this.actorOf(user));
  }

  @Get('plans/:id')
  @ApiBearerAuth()
  @Roles(Role.ADMIN, Role.OPERATOR)
  @ApiOperation({ summary: 'Buscar plano pelo ID' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Plano encontrado', type: PlanResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'ID inválido' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Plano não encontrado' })
  findOne(@Param('id', idPipe) id: number, @CurrentUser() user: JwtPayload) {
    return this.plansService.findOne(id, this.actorOf(user));
  }

  @Post('plans')
  @ApiBearerAuth()
  @Roles(Role.ADMIN, Role.OPERATOR)
  @ApiOperation({ summary: 'Criar plano' })
  @ApiResponse({ status: HttpStatus.CREATED, description: 'Plano criado', type: PlanResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'Dados inválidos' })
  create(@Body() dto: CreatePlanDto, @CurrentUser() user: JwtPayload) {
    return this.plansService.create(dto, this.actorOf(user));
  }

  @Patch('plans/:id')
  @ApiBearerAuth()
  @Roles(Role.ADMIN, Role.OPERATOR)
  @ApiOperation({
    summary: 'Atualizar plano',
    description:
      'Todos os campos são opcionais. Para desativar o plano, envie `active: false`. Enviar `promoPrice: null` remove a promoção.',
  })
  @ApiResponse({ status: HttpStatus.OK, description: 'Plano atualizado', type: PlanResponseDto })
  @ApiResponse({ status: HttpStatus.BAD_REQUEST, description: 'ID ou dados inválidos' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Plano não encontrado' })
  update(@Param('id', idPipe) id: number, @Body() dto: UpdatePlanDto, @CurrentUser() user: JwtPayload) {
    return this.plansService.update(id, dto, this.actorOf(user));
  }
}
