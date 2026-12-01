import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import type { JwtPayload } from '../../core/decorators/current-user.decorator';
import { PrismaService } from '../../core/database/prisma.service';

const INVALID_CREDENTIALS = 'Email ou senha inválidos';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  // Login é público: não recebe actor. Nunca logar email, senha nem token.
  async login(email: string, password: string): Promise<{ accessToken: string }> {
    const user = await this.prisma.client.user.findUnique({ where: { email }, include: { customer: { select: { id: true } } } });

    if (!user) {
      this.logger.warn('Login negado: usuário não encontrado');
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    if (!user.active) {
      this.logger.warn(`Login negado: usuário inativo (id=${user.id})`);
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      this.logger.warn(`Login negado: senha inválida (id=${user.id})`);
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const payload: JwtPayload = { sub: user.id, name: user.name, role: user.role, customerId: user.customer?.id ?? null };

    const accessToken = await this.jwtService.signAsync(payload);

    this.logger.log(`Login realizado (id=${user.id})`);

    return { accessToken };
  }
}
