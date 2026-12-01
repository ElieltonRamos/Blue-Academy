import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../../../generated/prisma/client';

export interface JwtPayload {
  sub: number;
  role: Role;
  customerId: number | null;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => ctx.switchToHttp().getRequest().user,
);
